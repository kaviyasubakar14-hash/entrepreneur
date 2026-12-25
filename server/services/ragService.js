import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSettings, sanitizeErrorMessage } from '../config/settings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMES_PATH = path.resolve(__dirname, '../data/schemes.json');
const EMBEDDINGS_CACHE_PATH = path.resolve(__dirname, '../data/scheme_embeddings.json');

// Cross-lingual Tamil + Tanglish + English term expansion for accurate retrieval even offline
const CROSS_LINGUAL_SYNONYMS = {
  'உணவு': ['fssai', 'food', 'snacks', 'bakery', 'tiffin'],
  'ஸ்நாக்ஸ்': ['fssai', 'snacks', 'food', 'home_business', 'mudra', 'uyegp'],
  'பேக்கரி': ['fssai', 'bakery', 'food', 'mudra', 'pmegp'],
  'கடன்': ['loan', 'mudra', 'pmegp', 'standup_india', 'needs', 'uyegp', 'cgtmse'],
  'மானியம்': ['subsidy', 'pmegp', 'needs', 'uyegp'],
  'பெண்கள்': ['women', 'standup_india', 'tn_women_schemes', 'mahalir', 'mudra'],
  'மகளிர்': ['women', 'mahalir', 'tn_women_schemes', 'shg'],
  'பதிவு': ['registration', 'udyam', 'fssai', 'gst'],
  'உத்யம்': ['udyam', 'msme', 'registration'],
  'ஜிஎஸ்டி': ['gst', 'tax', 'registration'],
  'தமிழ்நாடு': ['tamil_nadu', 'needs', 'uyegp', 'dic', 'tn'],
  'நீட்ஸ்': ['needs', 'tamil_nadu', 'dic'],
  'முத்ரா': ['mudra', 'pmmy', 'loan'],
  'snacks': ['fssai', 'food', 'mudra', 'uyegp'],
  'bakery': ['fssai', 'food', 'pmegp', 'mudra'],
  'pickle': ['fssai', 'food', 'women', 'uyegp', 'mudra'],
  'oorugai': ['fssai', 'food', 'women', 'uyegp', 'mudra'],
  'tiffin': ['fssai', 'food', 'mudra', 'home_business'],
  'tailoring': ['mudra', 'uyegp', 'women', 'pmegp'],
  'women': ['women', 'standup_india', 'tn_women_schemes', 'pmegp', 'mudra'],
  'loan': ['mudra', 'pmegp', 'standup_india', 'needs', 'uyegp', 'cgtmse'],
  'subsidy': ['pmegp', 'needs', 'uyegp'],
  'tamil': ['tamil_nadu', 'needs', 'uyegp', 'tn_women_schemes'],
  'tn': ['tamil_nadu', 'needs', 'uyegp', 'tn_women_schemes'],
};

let cachedSchemes = null;
let cachedEmbeddingsData = null;

export function loadSchemesKnowledgeBase() {
  if (cachedSchemes) return cachedSchemes;
  const raw = fs.readFileSync(SCHEMES_PATH, 'utf8');
  cachedSchemes = JSON.parse(raw);
  return cachedSchemes;
}

function buildSchemeEmbeddingText(s) {
  return [
    s.scheme_name,
    s.jurisdiction,
    (s.category || []).join(' '),
    s.tamil_keywords,
    s.tanglish_keywords,
    s.description,
    s.eligibility,
    s.benefits,
    (s.required_documents || []).join('; '),
  ]
    .filter(Boolean)
    .join('\n');
}

function computeSchemesHash(schemes, model) {
  const hash = crypto.createHash('sha256');
  hash.update(model);
  hash.update(JSON.stringify(schemes.map((s) => ({ id: s.id, text: buildSchemeEmbeddingText(s) }))));
  return hash.digest('hex');
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Generates embeddings via BAAI/bge-m3 (OpenAI-compatible embeddings endpoint).
 */
export async function fetchEmbeddings(inputs, fetchImpl = fetch) {
  const cfg = getSettings();
  if (!cfg.embeddings.configured) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(cfg.timeoutMs, 15000));

  try {
    const isHfRouter = cfg.embeddings.baseUrl.includes('router.huggingface.co');
    const endpoint = isHfRouter
      ? `https://router.huggingface.co/hf-inference/models/${cfg.embeddings.model}/pipeline/feature-extraction`
      : `${cfg.embeddings.baseUrl}/embeddings`;

    const requestBody = isHfRouter
      ? { inputs }
      : { model: cfg.embeddings.model, input: inputs };

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.embeddings.apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Embeddings API HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }

    const payload = await res.json();
    // HF feature-extraction returns [[...], [...]] directly; OpenAI returns { data: [{ index, embedding }] }
    const vectors = Array.isArray(payload)
      ? payload
      : (payload?.data || [])
          .sort((a, b) => a.index - b.index)
          .map((item) => item.embedding);

    return vectors.length === inputs.length ? vectors : null;
  } catch (err) {
    console.warn(`[Udyora RAG] BGE-M3 embedding unavailable, using hybrid fallback: ${sanitizeErrorMessage(err)}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getSchemeVectors(schemes, fetchImpl = fetch) {
  const cfg = getSettings();
  if (!cfg.embeddings.configured) return null;

  const expectedHash = computeSchemesHash(schemes, cfg.embeddings.model);
  if (cachedEmbeddingsData?.hash === expectedHash) {
    return cachedEmbeddingsData.vectors;
  }

  if (fs.existsSync(EMBEDDINGS_CACHE_PATH)) {
    try {
      const disk = JSON.parse(fs.readFileSync(EMBEDDINGS_CACHE_PATH, 'utf8'));
      if (disk?.hash === expectedHash && Array.isArray(disk.vectors)) {
        cachedEmbeddingsData = disk;
        return disk.vectors;
      }
    } catch {
      // Rebuild cache if corrupted
    }
  }

  const texts = schemes.map(buildSchemeEmbeddingText);
  const vectors = await fetchEmbeddings(texts, fetchImpl);
  if (!vectors) return null;

  const toSave = {
    model: cfg.embeddings.model,
    hash: expectedHash,
    createdAt: new Date().toISOString(),
    vectors,
  };
  cachedEmbeddingsData = toSave;
  try {
    fs.writeFileSync(EMBEDDINGS_CACHE_PATH, JSON.stringify(toSave), 'utf8');
  } catch {
    // Non-fatal if disk cache cannot be written
  }
  return vectors;
}

function tokenizeQuery(query) {
  const rawTokens = String(query || '')
    .toLowerCase()
    .split(/[\s,.;:!?()/"'’]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const expanded = new Set(rawTokens);
  for (const token of rawTokens) {
    for (const [key, synonyms] of Object.entries(CROSS_LINGUAL_SYNONYMS)) {
      if (token.includes(key) || key.includes(token)) {
        synonyms.forEach((syn) => expanded.add(syn));
      }
    }
  }
  return Array.from(expanded);
}

function computeLexicalScore(scheme, expandedTokens) {
  if (expandedTokens.length === 0) return 0;
  const searchable = buildSchemeEmbeddingText(scheme).toLowerCase();
  const titleAndKeywords = `${scheme.scheme_name} ${scheme.tamil_keywords} ${scheme.tanglish_keywords} ${(scheme.category || []).join(' ')}`.toLowerCase();

  let score = 0;
  for (const token of expandedTokens) {
    if (titleAndKeywords.includes(token)) {
      score += 2.2;
    } else if (searchable.includes(token)) {
      score += 1.0;
    }
  }
  return Math.min(1, score / Math.max(4, expandedTokens.length * 1.5));
}

/**
 * Retrieves top-K grounded Indian & Tamil Nadu government schemes using BGE-M3 dense vectors + bilingual lexical matching.
 */
export async function retrieveRelevantSchemes(query, { topK = 4, fetchImpl = fetch } = {}) {
  const schemes = loadSchemesKnowledgeBase();
  const tokens = tokenizeQuery(query);

  let queryVector = null;
  let schemeVectors = null;
  let retrievalMethod = 'hybrid-bilingual-lexical';

  const cfg = getSettings();
  if (cfg.embeddings.configured && String(query || '').trim()) {
    const [qVecs, sVecs] = await Promise.all([
      fetchEmbeddings([String(query).trim()], fetchImpl),
      getSchemeVectors(schemes, fetchImpl),
    ]);
    if (qVecs?.[0] && sVecs?.length === schemes.length) {
      queryVector = qVecs[0];
      schemeVectors = sVecs;
      retrievalMethod = `bge-m3+hybrid (${cfg.embeddings.model})`;
    }
  }

  const scored = schemes.map((scheme, idx) => {
    const lexical = computeLexicalScore(scheme, tokens);
    const dense =
      queryVector && schemeVectors ? Math.max(0, cosineSimilarity(queryVector, schemeVectors[idx])) : 0;
    const combinedScore = queryVector ? dense * 0.65 + lexical * 0.35 : lexical;
    return {
      scheme,
      score: Math.round(combinedScore * 1000) / 1000,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const positive = scored.filter((item) => item.score > 0.05);
  const selected = (positive.length > 0 ? positive : []).slice(0, topK);

  return {
    retrievalMethod,
    hasVerifiedMatch: selected.length > 0,
    results: selected.map((item) => ({
      ...item.scheme,
      relevanceScore: item.score,
    })),
  };
}

export function formatRagContextForPrompt(schemes, language = 'en', { compact = false } = {}) {
  if (!Array.isArray(schemes) || schemes.length === 0) {
    return 'NO VERIFIED SCHEME DOCUMENTS MATCHED THIS QUERY. Do NOT invent scheme eligibility, subsidy amounts, deadlines, or benefits. Explicitly explain in simple words that verified scheme details for that specific query are not in the database and advise confirming with the local District Industries Centre (DIC) or bank branch.';
  }

  return schemes
    .map((s, i) => {
      const name = language === 'ta' && s.scheme_name_ta ? s.scheme_name_ta : s.scheme_name;
      const benefits = language === 'ta' && s.benefits_ta ? s.benefits_ta : s.benefits;
      if (compact) {
        return `[${i + 1}] ${name}: ${benefits} | Eligibility: ${s.eligibility} | Docs: ${(s.required_documents || []).slice(0, 4).join(', ')} | Verify: ${s.verification_note}`;
      }
      return `[Scheme ${i + 1}] ${name} (${s.jurisdiction})
Description: ${s.description}
Eligibility: ${s.eligibility}
Benefits: ${benefits}
Required Documents: ${(s.required_documents || []).join(', ')}
Application Steps: ${(s.application_steps || []).join(' -> ')}
Verification Note: ${s.verification_note}
Last Verified: ${s.last_verified}`;
    })
    .join('\n\n');
}
