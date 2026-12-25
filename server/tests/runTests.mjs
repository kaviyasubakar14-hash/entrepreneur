import assert from 'node:assert/strict';
import { getPublicStatus, sanitizeErrorMessage, setActiveProviders } from '../config/settings.js';
import {
  buildLakshmiSystemPrompt,
  callQwenChat,
  checkQwenHealth,
} from '../services/qwenService.js';
import { callSarvamChat } from '../services/sarvamLlmService.js';
import {
  detectMessageLanguage,
  runWithLlmFallback,
  selectProviderOrder,
} from '../services/llmRouter.js';
import { transcribeSpeech } from '../services/speechToText.js';
import { synthesizeSpeech } from '../services/textToSpeech.js';
import { retrieveRelevantSchemes } from '../services/ragService.js';
import {
  validateChecklistJson,
  validateIdeaAnalysisJson,
  validateSchemeRecommendationsJson,
} from '../services/schemas.js';
import { analyzeBusinessIdea, generateActionChecklist } from '../services/businessAnalysis.js';
import { recommendSchemesWithRag } from '../services/schemeRecommendation.js';

function saveEnv() {
  return { ...process.env };
}
function restoreEnv(snapshot) {
  for (const key of Object.keys(process.env)) {
    if (!(key in snapshot)) delete process.env[key];
  }
  Object.assign(process.env, snapshot);
}

async function run() {
  const originalEnv = saveEnv();
  let passed = 0;

  async function test(name, fn) {
    process.env.QWEN_BASE_URL = 'https://router.huggingface.co/v1';
    process.env.EMBEDDING_BASE_URL = 'https://router.huggingface.co/v1';
    try {
      await fn();
      passed += 1;
      console.log(`PASS: ${name}`);
    } catch (err) {
      console.error(`FAIL: ${name} -> ${err.message}`);
      throw err;
    } finally {
      restoreEnv(originalEnv);
      setActiveProviders({ primaryProvider: 'qwen', secondaryProvider: 'sarvam' });
    }
  }

  // 1. Qwen configuration & Lakshmi specialized system prompt
  await test('1. Qwen primary routing, prompt & health check', async () => {
    delete process.env.QWEN_API_KEY;
    process.env.DISABLE_AUTO_OLLAMA = '1';
    const unconfiguredHealth = await checkQwenHealth();
    assert.equal(unconfiguredHealth.ok, false);
    assert.equal(unconfiguredHealth.status, 'missing_credentials');
    delete process.env.DISABLE_AUTO_OLLAMA;

    process.env.QWEN_API_KEY = 'hf_test_qwen_key';
    process.env.QWEN_BASE_URL = 'https://router.huggingface.co/v1';
    process.env.QWEN_MODEL = 'Qwen/Qwen2.5-7B-Instruct';

    const order = selectProviderOrder();
    assert.deepEqual(order, ['qwen', 'sarvam']);

    const prompt = buildLakshmiSystemPrompt({ language: 'ta' });
    assert.ok(prompt.includes('Lakshmi'));
    assert.ok(prompt.includes('Tamil Nadu'));

    const liveHealth = await checkQwenHealth({
      live: true,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"status":"ok"}' } }] }),
          { status: 200 }
        ),
    });
    assert.equal(liveHealth.ok, true);
    assert.equal(liveHealth.status, 'healthy');
    assert.equal(liveHealth.model, 'Qwen/Qwen2.5-7B-Instruct');
  });

  // 2. Section 9 Query 1 & Query 2 (Erode snacks + Tamil tailoring + Kongu/Tanglish comprehension)
  await test('2. Qwen handles Erode snacks, Tamil tailoring, Kongu Tamil & Tanglish queries', async () => {
    process.env.QWEN_API_KEY = 'hf_test_qwen_key';
    process.env.QWEN_MODEL = 'Qwen/Qwen2.5-7B-Instruct';
    assert.equal(
      detectMessageLanguage('I want to start a homemade snacks business in Erode. How should I begin?'),
      'en'
    );
    assert.equal(
      detectMessageLanguage('எனக்கு வீட்டிலேயே tailoring business ஆரம்பிக்கணும். என்னென்ன தேவை?'),
      'ta'
    );
    assert.equal(
      detectMessageLanguage('நம்ம ஈரோடு பக்கம் வீட்டிலேயே மஞ்சள் பொடி business ஆரம்பிக்கணுங்க'),
      'ta'
    );
    assert.equal(
      detectMessageLanguage('enaku pickle buisness start panlanu idea la iruka'),
      'ta'
    );

    let callCount = 0;
    const mockFetch = async (_url, init) => {
      callCount += 1;
      const req = JSON.parse(init.body);
      assert.equal(req.model, 'Qwen/Qwen2.5-7B-Instruct');
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  business_name: 'Erode Homemade Snacks',
                  idea_summary: 'Start small batch homemade snacks in Erode with FSSAI Basic Registration',
                  target_customers: ['Erode families', 'Local bakeries'],
                  estimated_investment: 35000,
                  cost_per_product: 25,
                  selling_price: 40,
                  profit_per_product: 15,
                  profit_margin: 37.5,
                  break_even_estimate: '2334 packs [Estimate]',
                  risks: ['Shelf life', 'Raw material price fluctuation', 'Credit sales'],
                  recommendations: ['Start with 2 snack items', 'Register FSSAI Basic'],
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );
    };

    const res = await analyzeBusinessIdea({
      payload: {
        idea: 'Homemade snacks business in Erode',
        location: 'Erode, Tamil Nadu',
        budget: '35000',
      },
      language: 'en',
      fetchImpl: mockFetch,
    });
    assert.equal(callCount, 1);
    assert.equal(res.providerUsed, 'qwen');
    assert.equal(res.data.profit_per_product, 15);
    assert.equal(res.data.profit_margin, 37.5);
  });

  // 3. Section 9 Query 3: Mathematical profit & profit percentage accuracy
  await test('3. Profit & profit margin calculation validation (Rs. 25 cost, Rs. 40 price)', async () => {
    const validated = validateIdeaAnalysisJson({
      business_name: 'Snack Packet Unit',
      idea_summary: 'Snack packet unit economics',
      target_customers: ['Retail shops'],
      estimated_investment: 30000,
      cost_per_product: 25,
      selling_price: 40,
      risks: ['Spoilage'],
      recommendations: ['Keep 35% working capital'],
    });
    assert.equal(validated.profit_per_product, 15);
    assert.equal(validated.profit_margin, 37.5);
  });

  // 4. Section 9 Query 4: RAG retrieval + Qwen scheme recommendations for TN women-owned food business
  await test('4. RAG + Qwen for TN women-owned food business schemes', async () => {
    process.env.QWEN_API_KEY = 'hf_test_qwen_key';
    const rag = await retrieveRelevantSchemes(
      'Which government schemes might support a small women-owned food business in Tamil Nadu?'
    );
    assert.equal(rag.hasVerifiedMatch, true);
    const ids = rag.results.map((r) => r.id);
    assert.ok(
      ids.includes('fssai') || ids.includes('tn_women_schemes') || ids.includes('mudra') || ids.includes('standup_india')
    );

    const rec = await recommendSchemesWithRag({
      payload: {
        businessType: 'women-owned homemade food business',
        location: 'Tamil Nadu',
        investment: '100000',
      },
      language: 'en',
      fetchImpl: async (url) => {
        if (url.endsWith('/embeddings')) {
          return new Response('skip', { status: 500 });
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    schemes: [
                      {
                        scheme_name: 'Pradhan Mantri MUDRA Yojana (PMMY)',
                        why_suitable: 'Collateral-free micro-enterprise loan for food units',
                        eligibility: 'Non-farm micro enterprise',
                        benefits: 'Shishu up to ₹50,000; Kishor up to ₹5 lakh',
                        required_documents: ['Aadhaar', 'PAN', 'Udyam Certificate'],
                        application_steps: ['Apply on jansamarth.in or nearest bank branch'],
                        official_source: 'https://www.mudra.org.in/',
                        verification_note: 'Confirm current interest rate at your bank branch.',
                      },
                    ],
                    tomorrow_actions: ['Register Udyam', 'Check FSSAI', 'Visit bank'],
                  }),
                },
              },
            ],
          }),
          { status: 200 }
        );
      },
    });
    assert.equal(rec.providerUsed, 'qwen');
    assert.equal(rec.data.schemes[0].official_source, 'https://www.mudra.org.in/');
  });

  // 5. Section 9 Query 5: Step-by-step Action Checklist JSON + Controlled JSON repair
  await test('5. Action Checklist JSON generation & controlled JSON repair on invalid output', async () => {
    process.env.QWEN_API_KEY = 'hf_test_qwen_key';
    let attempt = 0;

    const mockFetch = async () => {
      attempt += 1;
      if (attempt === 1) {
        // Malformed JSON on first attempt
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: 'Here is checklist: {bad_json: true' } }],
          }),
          { status: 200 }
        );
      }
      // Valid JSON after controlled repair pass
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  tasks: [
                    {
                      task: 'Decide business name',
                      description: 'Pick a simple local name',
                      where_to_do: 'Local check',
                      documents_required: [],
                      official_link: '',
                      status: 'pending',
                    },
                    {
                      task: 'Complete Udyam registration',
                      description: 'Zero-fee MSME registration',
                      where_to_do: 'udyamregistration.gov.in',
                      documents_required: ['Aadhaar', 'PAN'],
                      official_link: 'https://udyamregistration.gov.in/',
                      status: 'pending',
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );
    };

    const res = await generateActionChecklist({
      payload: { idea: 'Small snacks business', location: 'Erode' },
      language: 'en',
      fetchImpl: mockFetch,
    });

    assert.equal(attempt, 2);
    assert.equal(res.repairedJson, true);
    assert.equal(res.data.tasks.length, 2);
    assert.equal(res.data.tasks[1].official_link, 'https://udyamregistration.gov.in/');
  });

  // 6. Retry handling on transient 503 + timeout handling
  await test('6. Qwen retry on transient 503 and timeout handling', async () => {
    process.env.QWEN_API_KEY = 'hf_test_qwen_key';
    let calls = 0;
    const retryFetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('Rate limited', { status: 503 });
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }),
        { status: 200 }
      );
    };

    const res = await callQwenChat({
      messages: [{ role: 'user', content: 'Hi' }],
      expectJson: true,
      maxRetries: 1,
      fetchImpl: retryFetch,
    });
    assert.equal(calls, 2);
    assert.equal(res.json.ok, true);

    await assert.rejects(
      () =>
        callQwenChat({
          messages: [{ role: 'user', content: 'Timeout test' }],
          timeoutMs: 25,
          maxRetries: 0,
          fetchImpl: (_u, init) =>
            new Promise((_resolve, reject) => {
              init.signal.addEventListener('abort', () => {
                const err = new Error('Aborted');
                err.name = 'AbortError';
                reject(err);
              });
            }),
        }),
      (err) => err.code === 'TIMEOUT'
    );
  });

  // 7. Sarvam secondary fallback & secret redaction
  await test('7. Qwen failure falls back to Sarvam AI & redacts secrets', async () => {
    process.env.QWEN_API_KEY = 'hf_secret_do_not_log';
    process.env.SARVAM_API_KEY = 'sarvam_secret_do_not_log';

    const mockFetch = async (url) => {
      if (url.includes('huggingface.co')) {
        return new Response('Upstream error Bearer hf_secret_do_not_log', { status: 500 });
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  business_name: 'Fallback Venture',
                  idea_summary: 'Recovered via Sarvam',
                  target_customers: ['Local buyers'],
                  estimated_investment: 40000,
                  cost_per_product: 20,
                  selling_price: 45,
                  risks: ['Competition'],
                  recommendations: ['Start lean'],
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );
    };

    const res = await analyzeBusinessIdea({
      payload: { idea: 'Millet snacks', location: 'Madurai' },
      language: 'ta',
      fetchImpl: mockFetch,
    });

    assert.equal(res.providerUsed, 'sarvam');
    assert.equal(res.fallbackUsed, true);
    assert.ok(!String(res.fallbackReason).includes('hf_secret_do_not_log'));

    const redacted = sanitizeErrorMessage('Failed with Bearer hf_ABC123456789');
    assert.ok(!redacted.includes('hf_ABC123456789'));
  });

  // 8. Missing API keys validation
  await test('8. Missing API keys return MISSING_CREDENTIALS cleanly', async () => {
    process.env.DISABLE_AUTO_OLLAMA = '1';
    delete process.env.QWEN_API_KEY;
    delete process.env.QWEN_BASE_URL;
    delete process.env.GROQ_API_KEY;
    delete process.env.SARVAM_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.EMBEDDING_API_KEY;

    const status = getPublicStatus();
    assert.equal(status.anyLlmConfigured, false);
    assert.ok(status.missingCredentials.some((m) => m.includes('QWEN_API_KEY')));

    await assert.rejects(
      () =>
        runWithLlmFallback({
          taskType: 'chat',
          messages: [{ role: 'user', content: 'Hello' }],
        }),
      (err) => err.code === 'MISSING_CREDENTIALS'
    );
  });

  // 9. Independent Tamil Voice STT (Saaras v4) + TTS (Bulbul v4 Flash) + BGE-M3 embeddings
  await test('9. Modular Saaras v4 STT, Bulbul v4 Flash TTS & BGE-M3 embeddings', async () => {
    process.env.SARVAM_API_KEY = 'sarvam_key';
    process.env.EMBEDDING_API_KEY = 'hf_embed_key';

    const stt = await transcribeSpeech({
      audioBuffer: Buffer.from('audio-bytes'),
      language: 'ta-IN',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            transcript: 'எனக்கு வீட்டிலேயே tailoring business ஆரம்பிக்கணும்',
            language_code: 'ta-IN',
          }),
          { status: 200 }
        ),
    });
    assert.ok(stt.transcript.includes('tailoring'));

    const tts = await synthesizeSpeech({
      text: 'முதலில் Udyam பதிவு செய்யுங்கள்.',
      language: 'ta-IN',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            request_id: 'tts-1',
            audios: [Buffer.from('WAV_BYTES').toString('base64')],
          }),
          { status: 200 }
        ),
    });
    assert.ok(tts.audioBase64.length > 0);

    const bge = await retrieveRelevantSchemes('MUDRA loan', {
      fetchImpl: async (url, init) => {
        const body = JSON.parse(init.body);
        assert.ok(url.includes('BAAI/bge-m3'));
        const count = Array.isArray(body.inputs) ? body.inputs.length : body.input.length;
        return new Response(
          JSON.stringify(
            Array.isArray(body.inputs)
              ? body.inputs.map(() => [0.5, 0.5, 0.5])
              : {
                  data: body.input.map((_, index) => ({ index, embedding: [0.5, 0.5, 0.5] })),
                }
          ),
          { status: 200 }
        );
      },
    });
    assert.ok(bge.retrievalMethod.includes('bge-m3'));
  });

  // 10. Sarvam chat v2 & strict schema rejection
  await test('10. Sarvam v2 client & strict schema validation errors', async () => {
    process.env.SARVAM_API_KEY = 'sarvam_key';
    const sarvamRes = await callSarvamChat({
      messages: [{ role: 'user', content: 'Vanakkam' }],
      expectJson: true,
      fetchImpl: async (url, init) => {
        assert.equal(url, 'https://api.sarvam.ai/v2/chat/completions');
        assert.equal(init.headers['api-subscription-key'], 'sarvam_key');
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"answer":"வணக்கம்!"}' } }],
          }),
          { status: 200 }
        );
      },
    });
    assert.equal(sarvamRes.json.answer, 'வணக்கம்!');

    assert.throws(() => validateIdeaAnalysisJson({ business_name: 'Missing summary' }));
    assert.throws(() => validateSchemeRecommendationsJson({ wrong: [] }));
    assert.throws(() => validateChecklistJson({ tasks: [] }));
  });

  // 11. Local Ollama native /api/chat integration (think: false, format: json)
  await test('11. Local Ollama native /api/chat integration', async () => {
    process.env.QWEN_API_KEY = 'ollama';
    process.env.QWEN_BASE_URL = 'http://127.0.0.1:11434';
    process.env.QWEN_MODEL = 'qwen3.5:4b';

    const res = await callQwenChat({
      messages: [{ role: 'user', content: 'Vanakkam' }],
      expectJson: true,
      fetchImpl: async (url, init) => {
        assert.equal(url, 'http://127.0.0.1:11434/api/chat');
        const body = JSON.parse(init.body);
        assert.equal(body.think, false);
        assert.equal(body.format, 'json');
        return new Response(
          JSON.stringify({ message: { content: '{"answer":"வணக்கம்!"}' } }),
          { status: 200 }
        );
      },
    });
    assert.equal(res.json.answer, 'வணக்கம்!');
  });

  console.log(`\nAll ${passed}/11 Qwen + Ollama + RAG + Voice tests PASSED.`);
}

run().catch((err) => {
  console.error('\nTest suite failed:', err);
  process.exit(1);
});
