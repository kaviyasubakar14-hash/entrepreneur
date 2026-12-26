import { runWithLlmFallback } from './llmRouter.js';
import { buildLakshmiSystemPrompt } from './qwenService.js';
import {
  validateBusinessPlanJson,
  validateChecklistJson,
  validateIdeaAnalysisJson,
} from './schemas.js';

const IDEA_SCHEMA = `{
  "business_name": "string",
  "idea_summary": "string",
  "target_customers": ["string"],
  "potential_demand": "string",
  "competitor_research": "string",
  "estimated_investment": number,
  "cost_per_product": number,
  "selling_price": number,
  "profit_per_product": number,
  "profit_margin": number,
  "break_even_estimate": "string",
  "risks": ["Risk 1", "Risk 2", "Risk 3"],
  "recommendations": ["Recommendation 1", "Recommendation 2"],
  "assumptions_note": "Explain estimated figures and assumptions clearly",
  "tomorrow_actions": ["Action 1", "Action 2", "Action 3"]
}`;

const PLAN_SCHEMA = `{
  "title": "string",
  "business_overview": "string",
  "products_and_services": "string",
  "target_market": "string",
  "marketing_approach": "string",
  "investment_plan": "string",
  "estimated_expenses": "string",
  "revenue_assumptions": "string",
  "growth_strategy": "string",
  "loan_application_draft": "Bank-ready loan summary for MUDRA/PMEGP/NEEDS/UYEGP",
  "assumptions_note": "string",
  "tomorrow_actions": ["Action 1", "Action 2", "Action 3"]
}`;

const CHECKLIST_SCHEMA = `{
  "tasks": [
    {
      "task": "string",
      "description": "string",
      "where_to_do": "string",
      "documents_required": ["string"],
      "official_link": "string (verified official URL or empty string)",
      "status": "pending"
    }
  ]
}`;

export async function analyzeBusinessIdea({ payload, language = 'en', fetchImpl = fetch }) {
  const systemPrompt = buildLakshmiSystemPrompt({
    language,
    taskInstruction:
      'Perform a business idea feasibility assessment, market/customer/competitor analysis, startup investment estimate, exact cost/selling-price/profit/margin/break-even calculations in INR (numbers only for numeric fields), top 3 risks, and practical improvements. Show assumptions behind every estimate.',
    schemaDescription: IDEA_SCHEMA,
  });

  const userPrompt = `Analyze this business idea and calculate realistic unit economics:\n${JSON.stringify(payload, null, 2)}`;

  return runWithLlmFallback({
    taskType: 'business_analysis',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    expectJson: true,
    validateJson: validateIdeaAnalysisJson,
    schemaDescription: IDEA_SCHEMA,
    temperature: 0.2,
    fetchImpl,
  });
}

export async function generateBusinessPlanAndLoanDraft({
  payload,
  language = 'en',
  fetchImpl = fetch,
}) {
  const systemPrompt = buildLakshmiSystemPrompt({
    language,
    taskInstruction:
      'Generate a practical one-page business plan, project cost estimate, financial assumptions, and a bank loan application draft suitable for Indian/Tamil Nadu MSME schemes (MUDRA, PMEGP, NEEDS, UYEGP). Clearly label all financial projections as estimates.',
    schemaDescription: PLAN_SCHEMA,
  });

  const userPrompt = `Generate a one-page business plan and loan proposal draft for:\n${JSON.stringify(payload, null, 2)}`;

  return runWithLlmFallback({
    taskType: 'business_plan',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    expectJson: true,
    validateJson: validateBusinessPlanJson,
    schemaDescription: PLAN_SCHEMA,
    temperature: 0.25,
    maxTokens: 2000,
    fetchImpl,
  });
}

export async function generateActionChecklist({ payload, language = 'en', fetchImpl = fetch }) {
  const systemPrompt = buildLakshmiSystemPrompt({
    language,
    taskInstruction:
      'Generate an easy-to-follow 6-to-8 step startup action checklist (business name, investment estimate, Udyam check, FSSAI/local licence check if relevant, suitable loan scheme, document preparation). Only include verified official portal URLs (udyamregistration.gov.in, foscos.fssai.gov.in, gst.gov.in, msmeonline.tn.gov.in, jansamarth.in) or leave official_link as "".',
    schemaDescription: CHECKLIST_SCHEMA,
  });

  const userPrompt = `Create a step-by-step action checklist for:\n${JSON.stringify(payload, null, 2)}`;

  return runWithLlmFallback({
    taskType: 'checklist',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    expectJson: true,
    validateJson: validateChecklistJson,
    schemaDescription: CHECKLIST_SCHEMA,
    temperature: 0.2,
    fetchImpl,
  });
}
