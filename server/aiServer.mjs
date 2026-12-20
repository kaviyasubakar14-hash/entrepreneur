import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

// Load .env if present (without requiring extra dependencies)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex > 0) {
      const key = trimmed.slice(0, eqIndex).trim();
      const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const PORT = Number(process.env.PORT || 3001);

const LANGUAGE_NAMES = {
  en: 'English',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
};

function getProviderConfig() {
  if (process.env.GEMINI_API_KEY) {
    return {
      configured: true,
      mode: 'live',
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      configured: true,
      mode: 'live',
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }
  return { configured: false, mode: 'demo', provider: null };
}

function buildSystemPrompt(task, languageCode) {
  const langName = LANGUAGE_NAMES[languageCode] || 'English';
  const baseRules = `You are Udyora's AI Co-Founder, a practical, encouraging, and grounded business advisor for first-time entrepreneurs in India.
CRITICAL RULES:
1. Respond entirely in ${langName}. Keep business terms clear and accessible for first-time founders.
2. NEVER invent real market statistics, survey percentages, CAGR figures, or fabricated citations. If you provide financial or demand numbers, explicitly label them as "[Estimate]" and state your underlying assumptions clearly.
3. Include verified sources and dates only when citing real official portals or facts you are certain of; otherwise state clearly that the figure is an illustrative estimate or planning assumption.
4. Keep guidance practical, concise, and free of corporate jargon.
5. Every response MUST include a "tomorrowActions" array of exactly 3 practical, concrete actions the founder can take tomorrow.`;

  if (task === 'idea-analysis') {
    return `${baseRules}
Return ONLY valid JSON matching this exact shape (keep JSON keys in English; write all string values in ${langName}):
{
  "verdict": "Go" | "Fix First" | "Rethink",
  "verdictSummary": "1-2 sentence explanation of why this verdict applies",
  "potentialDemand": "Assessment of local/customer demand without invented stats",
  "targetMarket": "Specific customer segments and buying behavior",
  "competitors": "Typical direct and indirect alternatives customers use today",
  "investmentConsiderations": "Upfront vs working capital considerations (label estimates)",
  "revenueAndExpenseAssumptions": "Unit economics & monthly expense assumptions clearly labeled as [Estimate]",
  "possibleRisks": "Top 3 practical execution/market risks",
  "recommendations": "Concrete adjustments to strengthen the idea",
  "assumptionsAndSources": ["Explicit assumption or official source with date/note"],
  "tomorrowActions": ["Action 1", "Action 2", "Action 3"]
}`;
  }

  if (task === 'business-plan') {
    return `${baseRules}
Return ONLY valid JSON matching this exact shape (keep JSON keys in English; write all string values in ${langName}):
{
  "title": "Concise plan title",
  "businessOverview": "Clear summary of the business, problem solved, and value proposition",
  "productsAndServices": "Core offerings, pricing structure, and delivery format",
  "targetMarket": "Ideal customer profile, geography, and customer pain points",
  "marketingApproach": "Low-cost, practical channels to acquire first 50-100 customers",
  "investmentPlan": "Startup capital breakdown clearly labeled as [Estimate] with assumptions",
  "estimatedExpenses": "Monthly fixed and variable cost categories labeled as [Estimate]",
  "revenueAssumptions": "Pricing x volume scenarios (conservative vs steady) labeled as [Estimate]",
  "growthStrategy": "3-month, 6-month, and 12-month practical milestones",
  "assumptionsNote": "Explanation of estimates and reminder to validate locally",
  "tomorrowActions": ["Action 1", "Action 2", "Action 3"]
}`;
  }

  return `${baseRules}
Return ONLY valid JSON matching this exact shape (keep JSON keys in English; write all string values in ${langName}):
{
  "answer": "Clear, structured markdown-friendly guidance answering the user's question directly. Label any numbers as [Estimate] and explain assumptions. For legal/tax/scheme topics, note official portals and advise confirming with authorities or a qualified CA/advisor.",
  "sources": [{ "label": "Official source name", "url": "https://...", "date": "YYYY-MM" }],
  "tomorrowActions": ["Action 1", "Action 2", "Action 3"]
}`;
}

function buildUserPrompt(task, payload, history = []) {
  if (task === 'chat') {
    const recent = Array.isArray(history)
      ? history.slice(-6).map((m) => `${m.role === 'user' ? 'Founder' : 'AI Co-Founder'}: ${m.text}`).join('\n')
      : '';
    return `${recent ? `Recent conversation:\n${recent}\n\n` : ''}Founder question: ${payload?.message || ''}`;
  }
  if (task === 'compliance-guidance') {
    return `Compliance & Funding Guidance request:\nTopic: ${payload?.topic || 'General'}\nBusiness type/stage: ${payload?.context || 'Early-stage small business in India'}\nQuestion: ${payload?.question || ''}`;
  }
  return `Generate a ${task} for the following business inputs:\n${JSON.stringify(payload, null, 2)}`;
}

async function callGemini(config, systemPrompt, userPrompt) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 240)}`);
  }
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error('Empty response from Gemini API.');
  return JSON.parse(rawText);
}

async function callOpenAI(config, systemPrompt, userPrompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 240)}`);
  }
  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) throw new Error('Empty response from OpenAI API.');
  return JSON.parse(rawText);
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Request payload too large.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    });
    return res.end();
  }

  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/api/ai/status') {
    const cfg = getProviderConfig();
    return sendJson(res, 200, {
      configured: cfg.configured,
      mode: cfg.mode,
      provider: cfg.provider,
    });
  }

  if (req.method === 'POST' && urlPath === '/api/ai/generate') {
    try {
      const body = await readJsonBody(req);
      const { task = 'chat', language = 'en', payload = {}, history = [] } = body;

      const cfg = getProviderConfig();
      if (!cfg.configured) {
        return sendJson(res, 200, {
          mode: 'demo',
          configured: false,
          reason: 'No backend LLM API key is configured on the server.',
        });
      }

      const systemPrompt = buildSystemPrompt(task, language);
      const userPrompt = buildUserPrompt(task, payload, history);

      const result =
        cfg.provider === 'gemini'
          ? await callGemini(cfg, systemPrompt, userPrompt)
          : await callOpenAI(cfg, systemPrompt, userPrompt);

      return sendJson(res, 200, {
        mode: 'live',
        configured: true,
        provider: cfg.provider,
        data: result,
      });
    } catch (err) {
      return sendJson(res, 502, {
        mode: 'error',
        error: err?.message || 'Failed to generate AI response.',
      });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  const cfg = getProviderConfig();
  console.log(`[Udyora AI Backend] Listening on http://localhost:${PORT} (mode: ${cfg.mode})`);
});
