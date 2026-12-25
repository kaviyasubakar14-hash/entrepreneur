import { runWithLlmFallback } from './llmRouter.js';
import { buildLakshmiSystemPrompt } from './qwenService.js';
import { formatRagContextForPrompt, retrieveRelevantSchemes } from './ragService.js';
import { validateSchemeRecommendationsJson } from './schemas.js';

const SCHEME_SCHEMA = `{
  "schemes": [
    {
      "scheme_name": "string",
      "why_suitable": "string",
      "eligibility": "string",
      "benefits": "string",
      "required_documents": ["string"],
      "application_steps": ["string"],
      "official_source": "string",
      "verification_note": "string"
    }
  ],
  "tomorrow_actions": ["Action 1", "Action 2", "Action 3"]
}`;

export async function recommendSchemesWithRag({ payload, language = 'en', fetchImpl = fetch }) {
  const queryParts = [
    payload?.businessType,
    payload?.location,
    payload?.investment,
    payload?.stage,
    payload?.registrationStatus,
    payload?.genderOrCategory,
    payload?.question,
  ]
    .filter(Boolean)
    .join(' ');

  const rag = await retrieveRelevantSchemes(queryParts || 'tamil nadu small business loan subsidy', {
    topK: 4,
    fetchImpl,
  });

  if (!rag.hasVerifiedMatch) {
    return {
      ok: true,
      providerUsed: 'rag-guard',
      modelUsed: rag.retrievalMethod,
      fallbackUsed: false,
      retrievalMethod: rag.retrievalMethod,
      retrievedSchemes: [],
      data: {
        schemes: [],
        missingVerificationMessage:
          'Verified scheme information matching your query was not found in the knowledge base. Confirm directly on udyamregistration.gov.in, jansamarth.in, or msmeonline.tn.gov.in.',
        tomorrow_actions: [
          'Check your eligibility directly on https://www.jansamarth.in/ or https://www.msmeonline.tn.gov.in/.',
          'Keep your Aadhaar, PAN, and simple project cost estimate ready.',
          'Visit your local District Industries Centre (DIC) or bank branch to verify current rules.',
        ],
      },
    };
  }

  const ragContext = formatRagContextForPrompt(rag.results, language);
  const systemPrompt = buildLakshmiSystemPrompt({
    language,
    taskInstruction:
      'Recommend ONLY suitable schemes present in the Retrieved Official Government Scheme Context below. Never invent eligibility rules, subsidy percentages, deadlines, or links not present in the retrieved context.',
    schemaDescription: SCHEME_SCHEMA,
    ragContext,
  });

  const userPrompt = `Recommend suitable schemes from the retrieved context for this entrepreneur profile:\n${JSON.stringify(payload, null, 2)}`;

  const llmResult = await runWithLlmFallback({
    taskType: 'scheme_rag',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    expectJson: true,
    validateJson: validateSchemeRecommendationsJson,
    schemaDescription: SCHEME_SCHEMA,
    temperature: 0.2,
    fetchImpl,
  });

  return {
    ...llmResult,
    retrievalMethod: rag.retrievalMethod,
    retrievedSchemes: rag.results.map((s) => ({
      id: s.id,
      scheme_name: s.scheme_name,
      official_source: s.official_source,
      last_verified: s.last_verified,
      relevanceScore: s.relevanceScore,
    })),
  };
}
