function toNumber(val, fallback = 0) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number(val.replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toStringArray(val) {
  if (Array.isArray(val)) {
    return val.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(/\r?\n|•|- /)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function toStr(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  return String(val).trim() || fallback;
}

/**
 * Validates and normalizes Business Idea Pressure Test JSON against the required schema.
 */
export function validateIdeaAnalysisJson(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Idea analysis response must be a JSON object.');
  }

  const costPerProduct = toNumber(raw.cost_per_product, 0);
  const sellingPrice = toNumber(raw.selling_price, 0);
  const profitPerProduct =
    raw.profit_per_product !== undefined
      ? toNumber(raw.profit_per_product, sellingPrice - costPerProduct)
      : Math.max(0, sellingPrice - costPerProduct);
  const computedMargin =
    sellingPrice > 0 ? Math.round((profitPerProduct / sellingPrice) * 1000) / 10 : 0;
  const profitMargin =
    raw.profit_margin !== undefined ? toNumber(raw.profit_margin, computedMargin) : computedMargin;

  const validated = {
    business_name: toStr(raw.business_name, 'New Business Venture'),
    idea_summary: toStr(raw.idea_summary),
    target_customers: toStringArray(raw.target_customers),
    potential_demand: toStr(raw.potential_demand, 'Validate demand locally with 10-15 pre-orders.'),
    competitor_research: toStr(raw.competitor_research, 'Identify 3 local competitors and online options.'),
    estimated_investment: toNumber(raw.estimated_investment, 0),
    cost_per_product: costPerProduct,
    selling_price: sellingPrice,
    profit_per_product: profitPerProduct,
    profit_margin: profitMargin,
    break_even_estimate: toStr(raw.break_even_estimate, 'Estimate pending local fixed-cost verification.'),
    risks: toStringArray(raw.risks).slice(0, 5),
    recommendations: toStringArray(raw.recommendations),
    assumptions_note: toStr(
      raw.assumptions_note,
      'Financial figures are planning estimates based on stated assumptions, not verified market statistics.'
    ),
    tomorrow_actions: toStringArray(raw.tomorrow_actions).slice(0, 3),
  };

  if (!validated.idea_summary) {
    throw new Error('Idea analysis JSON missing required field: idea_summary.');
  }
  return validated;
}

/**
 * Validates and normalizes Government Scheme Recommendations JSON.
 */
export function validateSchemeRecommendationsJson(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.schemes)) {
    throw new Error('Scheme recommendations response must contain a "schemes" array.');
  }

  const schemes = raw.schemes
    .filter((s) => s && typeof s === 'object')
    .map((s) => ({
      scheme_name: toStr(s.scheme_name),
      why_suitable: toStr(s.why_suitable),
      eligibility: toStr(s.eligibility),
      benefits: toStr(s.benefits),
      required_documents: toStringArray(s.required_documents),
      application_steps: toStringArray(s.application_steps),
      official_source: toStr(s.official_source),
      verification_note: toStr(
        s.verification_note,
        'Confirm latest eligibility, subsidy limits, and deadlines on the official portal or local DIC.'
      ),
    }))
    .filter((s) => Boolean(s.scheme_name));

  return {
    schemes,
    tomorrow_actions: toStringArray(raw.tomorrow_actions).slice(0, 3),
  };
}

/**
 * Validates and normalizes Action Checklist JSON.
 */
export function validateChecklistJson(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tasks)) {
    throw new Error('Action checklist response must contain a "tasks" array.');
  }

  const tasks = raw.tasks
    .filter((t) => t && typeof t === 'object')
    .map((t) => ({
      task: toStr(t.task),
      description: toStr(t.description),
      where_to_do: toStr(t.where_to_do),
      documents_required: toStringArray(t.documents_required),
      official_link: toStr(t.official_link),
      status: t.status === 'completed' ? 'completed' : 'pending',
    }))
    .filter((t) => Boolean(t.task));

  if (tasks.length === 0) {
    throw new Error('Action checklist JSON contained zero valid tasks.');
  }

  return { tasks };
}

/**
 * Validates and normalizes Business Plan & Loan Draft JSON.
 */
export function validateBusinessPlanJson(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Business plan response must be a JSON object.');
  }

  const validated = {
    title: toStr(raw.title, 'One-Page Business Plan & Loan Draft'),
    business_overview: toStr(raw.business_overview),
    products_and_services: toStr(raw.products_and_services),
    target_market: toStr(raw.target_market),
    marketing_approach: toStr(raw.marketing_approach),
    investment_plan: toStr(raw.investment_plan),
    estimated_expenses: toStr(raw.estimated_expenses),
    revenue_assumptions: toStr(raw.revenue_assumptions),
    growth_strategy: toStr(raw.growth_strategy),
    loan_application_draft: toStr(raw.loan_application_draft),
    assumptions_note: toStr(
      raw.assumptions_note,
      'Projections are illustrative estimates; replace with actual local vendor quotes before submitting to a bank.'
    ),
    tomorrow_actions: toStringArray(raw.tomorrow_actions).slice(0, 3),
  };

  if (!validated.business_overview) {
    throw new Error('Business plan JSON missing required field: business_overview.');
  }
  return validated;
}

/**
 * Validates and normalizes Lakshmi Chat JSON.
 */
export function validateChatJson(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Chat response must be a JSON object.');
  }
  const answer = toStr(raw.answer);
  if (!answer) {
    throw new Error('Chat JSON missing required field: answer.');
  }
  return {
    answer,
    tomorrow_actions: toStringArray(raw.tomorrow_actions).slice(0, 3),
    verification_note: toStr(raw.verification_note),
  };
}
