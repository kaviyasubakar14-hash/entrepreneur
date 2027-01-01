import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { supabaseAdmin } from '../config/supabase.js';
import { getActiveConfirmedBusiness } from '../routes/businessesRoutes.js';
import { evaluateCompliance, findDomainByIdOrLabel, getDomainMeta } from '../../shared/complianceEngine.js';
import { LOW_STOCK_THRESHOLD } from './stockAlertService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMES_PATH = path.resolve(__dirname, '../../server/data/schemes.json');

let cachedSchemes = null;
let cachedSchemesMtime = 0;

export function loadVerifiedSchemes() {
  try {
    const stat = fs.statSync(SCHEMES_PATH);
    if (cachedSchemes && stat.mtimeMs === cachedSchemesMtime) {
      return cachedSchemes;
    }
    const raw = fs.readFileSync(SCHEMES_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    cachedSchemes = Array.isArray(parsed) ? parsed : [];
    cachedSchemesMtime = stat.mtimeMs;
    return cachedSchemes;
  } catch {
    return [];
  }
}

function isMissingTableOrCol(err) {
  return Boolean(err && ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(err.code));
}

function safeNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function roundCurrency(val) {
  return Math.round(safeNum(val) * 100) / 100;
}

function daysAgoDateISO(days) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Deterministic scoring for verified government schemes based strictly on founder context.
 * Never fabricates schemes or guarantees eligibility.
 */
export function matchVerifiedSchemes({
  domainId = '',
  businessType = '',
  location = '',
  stage = '',
  investment = '',
  category = '',
  limit = 5,
} = {}) {
  const schemes = loadVerifiedSchemes();
  const normDomain = String(domainId || '').toLowerCase();
  const textBag = [businessType, category, normDomain.replace(/_/g, ' ')]
    .join(' ')
    .toLowerCase();
  const locLower = String(location || '').toLowerCase();
  const isTamilNadu = /tamil\s*nadu|\btn\b|chennai|coimbatore|madurai|erode|salem|trichy|tiruppur|vellore|thanjavur|tirunelveli|hosur|karur|dindigul/i.test(locLower);
  const invDigits = Number(String(investment || '').replace(/[^0-9.]/g, '')) || 0;
  const stageLower = String(stage || '').toLowerCase();
  const isNew = /idea|new|pre-launch|not started|early/i.test(stageLower);
  const isWomen = /women|woman|female|shg|mahila/i.test(textBag);

  const scored = schemes
    .map((scheme) => {
      let score = 0;
      const reasons = [];
      const cats = (scheme.category || []).map((c) => String(c).toLowerCase());
      const jurisdiction = String(scheme.jurisdiction || '').toLowerCase();
      const id = String(scheme.id || '').toLowerCase();

      // Jurisdiction check
      const isTnScheme = /tamil\s*nadu|tiic|dic\s*tn|tn\s*msme/i.test(jurisdiction) || ['needs', 'uyegp', 'ab_ad'].includes(id);
      if (isTnScheme) {
        if (isTamilNadu) {
          score += 3;
          reasons.push('Applicable in Tamil Nadu');
        } else if (locLower && !isTamilNadu) {
          // State-specific TN scheme should NOT rank high for founders outside TN
          score -= 6;
        }
      } else {
        score += 1;
      }

      // Universal registration relevance
      if (cats.includes('all_businesses') || id === 'udyam') {
        score += 3;
        reasons.push('Foundational MSME registration for most small businesses');
      }

      // Domain-specific rules (strict, prevents food schemes appearing for SaaS)
      const isFoodBusiness = normDomain === 'food_beverages' || /\b(food|snack|bakery|tiffin|catering|kitchen|sweet|pickle|masala|restaurant|cafe|beverage|dairy|millet)\b/.test(textBag);
      const isFoodScheme = id === 'fssai' || cats.includes('food') || cats.includes('snacks') || cats.includes('bakery');

      if (isFoodScheme) {
        if (isFoodBusiness) {
          score += 6;
          reasons.push('Matches food & beverage business category');
        } else if (id === 'fssai') {
          // Never recommend FSSAI to non-food businesses
          score -= 20;
        }
      }

      if (normDomain === 'manufacturing' && cats.includes('manufacturing')) {
        score += 4;
        reasons.push('Supports manufacturing enterprises');
      }
      if ((normDomain === 'services_consulting' || normDomain === 'it_software' || normDomain === 'education_training') && cats.includes('service')) {
        score += 3;
        reasons.push('Supports service-sector enterprises');
      }
      if ((normDomain === 'retail_ecommerce' || normDomain === 'apparel_textiles') && (cats.includes('trading') || cats.includes('retail'))) {
        score += 3;
        reasons.push('Supports retail & trading enterprises');
      }
      if (normDomain === 'agriculture_produce' && cats.includes('agri_allied')) {
        score += 4;
        reasons.push('Supports agriculture-allied ventures');
      }

      if (isNew && (cats.includes('new_business') || cats.includes('greenfield'))) {
        score += 2;
        reasons.push('Designed for new / greenfield ventures');
      }

      if (isWomen && cats.includes('women')) {
        score += 3;
        reasons.push('Offers priority/subsidy provisions for women entrepreneurs');
      }

      if (invDigits > 0) {
        if (id === 'mudra' && invDigits <= 2000000) {
          score += 3;
          reasons.push(`Fits investment range up to ₹20 lakh`);
        } else if (id === 'standup_india' && invDigits >= 1000000 && invDigits <= 10000000) {
          score += 3;
          reasons.push('Fits ₹10 lakh – ₹1 crore composite loan range');
        } else if (id === 'standup_india' && invDigits > 0 && invDigits < 500000) {
          score -= 3;
        }
      }

      // Direct text overlap
      const keywords = [scheme.scheme_name, scheme.tanglish_keywords, ...(scheme.category || [])]
        .join(' ')
        .toLowerCase();
      const tokens = textBag.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
      let hits = 0;
      for (const tok of tokens) {
        if (keywords.includes(tok)) hits += 1;
      }
      if (hits > 0) {
        score += Math.min(4, hits * 2);
      }

      return {
        scheme,
        score,
        matchReasons: reasons.slice(0, 3),
      };
    })
    .filter((item) => item.score > 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit));

  return scored.map(({ scheme, score, matchReasons }) => ({
    id: scheme.id,
    scheme_name: scheme.scheme_name,
    scheme_name_ta: scheme.scheme_name_ta || '',
    jurisdiction: scheme.jurisdiction,
    description: scheme.description,
    eligibility: scheme.eligibility,
    benefits: scheme.benefits,
    required_documents: scheme.required_documents || [],
    application_steps: scheme.application_steps || [],
    official_source: scheme.official_source,
    verification_note: scheme.verification_note,
    last_verified: scheme.last_verified || '',
    matchScore: score,
    why_suitable: matchReasons.join(' · ') || 'Relevant MSME support scheme — verify final eligibility on the official portal.',
  }));
}

/**
 * Deterministic mentor matching using approved mentors only.
 * Never exposes mentor personal email, phone, or internal user_id.
 */
async function computeMentorMatches({ domainId = '', secondaryDomains = [], preferredLanguage = 'en', limit = 4 }) {
  const { data: rows, error } = await supabaseAdmin
    .from('mentors')
    .select('id, display_name, verification_status, business_domain, secondary_domains, role_title, expertise, experience, location, languages, session_price, rating, review_count, areas_of_guidance, available_slots')
    .order('rating', { ascending: false });

  if (error || !Array.isArray(rows)) return [];

  const langMap = { en: 'English', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', hi: 'Hindi' };
  const targetLang = langMap[preferredLanguage] || 'English';
  const secSet = new Set((secondaryDomains || []).map((d) => String(d).toLowerCase()));

  const approved = rows.filter((m) =>
    ['approved', 'verified'].includes(String(m.verification_status || '').toLowerCase())
  );

  return approved
    .map((m) => {
      let score = 0;
      const reasons = [];
      const mPrimary = String(m.business_domain || '').toLowerCase();
      const mSecondary = Array.isArray(m.secondary_domains)
        ? m.secondary_domains.map((d) => String(d).toLowerCase())
        : [];
      const mAll = new Set([mPrimary, ...mSecondary].filter(Boolean));

      if (domainId && mPrimary === domainId) {
        score += 10;
        reasons.push(`Primary domain match: ${getDomainMeta(domainId).label}`);
      } else if (domainId && mAll.has(domainId)) {
        score += 7;
        reasons.push(`Secondary expertise in ${getDomainMeta(domainId).label}`);
      } else if ([...secSet].some((sd) => mAll.has(sd))) {
        score += 4;
        reasons.push('Matches a secondary business domain');
      }

      const langs = Array.isArray(m.languages) ? m.languages : [];
      if (langs.some((l) => String(l).toLowerCase().includes(targetLang.toLowerCase()))) {
        score += 3;
        reasons.push(`Speaks ${targetLang}`);
      }

      const openSlots = Array.isArray(m.available_slots)
        ? m.available_slots.filter((s) => !s?.isBooked).length
        : 0;
      if (openSlots > 0) {
        score += 2;
        reasons.push(`${openSlots} open slot${openSlots > 1 ? 's' : ''}`);
      }

      const rating = safeNum(m.rating, 0);
      if (rating >= 4.5) score += 1;
      const hasDomainMatch = Boolean(
        !domainId ||
          domainId === 'other' ||
          mPrimary === domainId ||
          mAll.has(domainId) ||
          [...secSet].some((sd) => mAll.has(sd))
      );

      return {
        id: m.id,
        name: m.display_name || 'Mentor',
        roleTitle: m.role_title || m.expertise || 'Business Mentor',
        expertise: m.expertise || 'Business Advisory',
        experience: safeNum(m.experience, 0),
        businessDomain: m.business_domain || 'other',
        businessDomainLabel: getDomainMeta(m.business_domain || 'other').label,
        location: m.location || 'India',
        languages: langs,
        sessionPrice: safeNum(m.session_price, 0),
        rating,
        reviewCount: safeNum(m.review_count, 0),
        openSlots,
        hasDomainMatch,
        matchScore: score,
        matchReasons: reasons,
      };
    })
    .filter((m) => m.hasDomainMatch)
    .sort((a, b) => b.matchScore - a.matchScore || b.rating - a.rating)
    .slice(0, limit)
    .map(({ hasDomainMatch: _ignored, ...rest }) => rest);
}

/**
 * Deterministic distributor matching using non-rejected profiles.
 * Omits personal contact email/phone from discovery summary.
 */
async function computeDistributorMatches({ domainId = '', location = '', limit = 4 }) {
  const { data: rows, error } = await supabaseAdmin
    .from('distributors')
    .select('id, business_name, verification_status, business_domain, secondary_domains, product_category, categories, location, service_locations, network_size, capacity, products_distributed')
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(rows)) return [];

  const locTokens = String(location || '')
    .toLowerCase()
    .split(/[,/\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const visible = rows.filter(
    (d) => String(d.verification_status || '').toLowerCase() !== 'rejected'
  );

  return visible
    .map((d) => {
      let score = 0;
      const reasons = [];
      const isApproved = ['approved', 'verified'].includes(String(d.verification_status || '').toLowerCase());
      if (isApproved) {
        score += 2;
        reasons.push('Verified distributor');
      }

      const dPrimary = String(d.business_domain || '').toLowerCase();
      const dSec = Array.isArray(d.secondary_domains)
        ? d.secondary_domains.map((x) => String(x).toLowerCase())
        : [];
      if (domainId && (dPrimary === domainId || dSec.includes(domainId))) {
        score += 8;
        reasons.push(`Category match: ${getDomainMeta(domainId).label}`);
      }

      const serviceLocs = Array.isArray(d.service_locations)
        ? d.service_locations.join(' ')
        : String(d.location || '');
      const serviceLower = serviceLocs.toLowerCase();
      const matchedLoc = locTokens.find((tok) => serviceLower.includes(tok));
      if (matchedLoc) {
        score += 4;
        reasons.push(`Covers your region (${d.location || matchedLoc})`);
      }

      const hasDomainMatch = Boolean(
        !domainId || domainId === 'other' || dPrimary === domainId || dSec.includes(domainId)
      );

      return {
        id: d.id,
        companyName: d.business_name || 'Distributor Partner',
        businessDomain: d.business_domain || 'other',
        businessDomainLabel: getDomainMeta(d.business_domain || 'other').label,
        categories: Array.isArray(d.categories) ? d.categories : d.product_category ? [d.product_category] : [],
        location: d.location || 'Regional',
        serviceLocations: Array.isArray(d.service_locations) ? d.service_locations : [],
        capacity: d.capacity || d.network_size || 'Regional network',
        verificationStatus: isApproved ? 'approved' : 'pending',
        hasDomainMatch,
        matchScore: score,
        matchReasons: reasons,
      };
    })
    .filter((d) => d.hasDomainMatch)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit)
    .map(({ hasDomainMatch: _ignored, ...rest }) => rest);
}

/**
 * Loads the authenticated founder's dismissed/completed insight states.
 */
async function loadInsightStates(userId) {
  const { data, error } = await supabaseAdmin
    .from('ai_insight_states')
    .select('insight_key, status, updated_at')
    .eq('user_id', userId);

  if (error) {
    if (isMissingTableOrCol(error)) return { statesByKey: {}, tableReady: false };
    return { statesByKey: {}, tableReady: true };
  }

  const statesByKey = {};
  for (const row of data || []) {
    statesByKey[row.insight_key] = row.status;
  }
  return { statesByKey, tableReady: true };
}

/**
 * Builds deterministic, proactive, deduplicated insights strictly from real DB records.
 */
function generateProactiveInsights({
  activeBusiness,
  founderProfile,
  financials,
  inventoryInsights,
  complianceSummary,
  mentorMatches,
  distributorMatches,
  schemeMatches,
  businessPlansCount,
  mentorRequestsCount,
  distributorRequestsCount,
  missingData,
}) {
  const insights = [];
  const bizTag = activeBusiness?.business_id ? String(activeBusiness.business_id).slice(0, 8) : 'global';

  if (!activeBusiness) {
    insights.push({
      key: 'setup_confirm_business',
      module: 'ai',
      severity: 'high',
      title: 'Confirm your business to unlock tailored intelligence',
      message: 'Run an Idea Pressure Test in AI Co-Founder and click "Confirm My Business" so inventory, expenses, compliance, and insights link to your active venture.',
      actionLabel: 'Validate Idea',
      actionRoute: '/ai/idea-analysis',
      aiPrompt: 'Help me explore and evaluate a realistic business idea for my budget and location.',
      dataSource: 'businesses',
    });
  }

  if (missingData.includes('business_domain')) {
    insights.push({
      key: `setup_domain_${bizTag}`,
      module: 'compliance',
      severity: 'medium',
      title: 'Set your business domain for accurate licences & mentors',
      message: 'Your business domain is not configured yet. Selecting your exact sector ensures domain-specific licences, verified schemes, and eligible mentors.',
      actionLabel: 'Update Profile',
      actionRoute: '/founder-hub/business',
      aiPrompt: 'Which business domain and registration steps fit my venture?',
      dataSource: 'founder_profiles',
    });
  }

  // Inventory insights
  if (inventoryInsights.lowStockItems.length > 0) {
    const names = inventoryInsights.lowStockItems
      .slice(0, 3)
      .map((i) => `${i.product_name} (${i.quantity} left)`)
      .join(', ');
    insights.push({
      key: `inv_low_stock_${bizTag}_${inventoryInsights.lowStockItems.map((i) => i.id).sort().join('_').slice(0, 40)}`,
      module: 'inventory',
      severity: 'high',
      title: `${inventoryInsights.lowStockItems.length} product${inventoryInsights.lowStockItems.length > 1 ? 's are' : ' is'} running low on stock`,
      message: `Affected items: ${names}. Review stock movement and plan restocking before orders are delayed.`,
      actionLabel: 'Open Inventory',
      actionRoute: '/founder-hub/inventory',
      aiPrompt: `My low stock items are ${names}. How much should I plan to restock and what cash do I need?`,
      dataSource: 'inventory',
    });
  }

  if (inventoryInsights.slowMovingItems.length > 0) {
    const names = inventoryInsights.slowMovingItems.slice(0, 3).map((i) => i.product_name).join(', ');
    insights.push({
      key: `inv_slow_moving_${bizTag}_${inventoryInsights.slowMovingItems.length}`,
      module: 'inventory',
      severity: 'low',
      title: `${inventoryInsights.slowMovingItems.length} slow-moving item${inventoryInsights.slowMovingItems.length > 1 ? 's' : ''} detected`,
      message: `No recorded sales in the last 30 days for: ${names}. Consider promotional bundling or reducing reorder quantities.`,
      actionLabel: 'Review Stock',
      actionRoute: '/founder-hub/inventory',
      aiPrompt: `These products have had no sales in 30 days: ${names}. Suggest practical ways to move this inventory.`,
      dataSource: 'inventory + sales',
    });
  }

  // Financial & expense insights
  if (financials.expenseSpikePercent !== null && financials.expenseSpikePercent >= 25) {
    const topCat = financials.topExpenseCategory;
    insights.push({
      key: `exp_spike_${bizTag}_${new Date().toISOString().slice(0, 7)}`,
      module: 'expenses',
      severity: 'high',
      title: `Expenses rose ${financials.expenseSpikePercent}% compared to the prior 30 days`,
      message: `Last 30 days: ₹${financials.last30DaysExpenses.toLocaleString('en-IN')} vs previous 30 days: ₹${financials.prev30DaysExpenses.toLocaleString('en-IN')}.${topCat ? ` Highest category: ${topCat.category} (₹${topCat.amount.toLocaleString('en-IN')}).` : ''}`,
      actionLabel: 'Inspect Expenses',
      actionRoute: '/founder-hub/expenses',
      aiPrompt: `My expenses rose ${financials.expenseSpikePercent}% over the last 30 days${topCat ? `, led by ${topCat.category}` : ''}. Help me investigate and reduce costs safely.`,
      dataSource: 'expenses',
    });
  }

  if (financials.hasData && financials.netProfit < 0) {
    insights.push({
      key: `profit_negative_${bizTag}_${new Date().toISOString().slice(0, 7)}`,
      module: 'profit',
      severity: 'high',
      title: 'Operating loss detected in your recorded ledger',
      message: `Total sales (₹${financials.totalSales.toLocaleString('en-IN')}) are lower than recorded expenses (₹${financials.totalExpenses.toLocaleString('en-IN')}), leaving a net loss of ₹${Math.abs(financials.netProfit).toLocaleString('en-IN')}. Review unit pricing and high-cost categories.`,
      actionLabel: 'Profit Analytics',
      actionRoute: '/founder-hub/analytics',
      aiPrompt: 'My recorded sales are below my expenses. Help me compare pricing, expenses, and break-even actions.',
      dataSource: 'sales + expenses',
    });
  } else if (financials.last30DaysSales > 0 && financials.prev30DaysSales > 0 && financials.profitTrendPercent !== null && financials.profitTrendPercent <= -20) {
    insights.push({
      key: `profit_drop_${bizTag}_${new Date().toISOString().slice(0, 7)}`,
      module: 'profit',
      severity: 'medium',
      title: `Net profit declined ${Math.abs(financials.profitTrendPercent)}% vs previous 30 days`,
      message: `Compare recent sales (₹${financials.last30DaysSales.toLocaleString('en-IN')}) and expenses (₹${financials.last30DaysExpenses.toLocaleString('en-IN')}) to identify margin pressure.`,
      actionLabel: 'Analyze Profit',
      actionRoute: '/founder-hub/analytics',
      aiPrompt: 'My profit dropped compared to last month. Explain what I should check across sales and expenses.',
      dataSource: 'sales + expenses',
    });
  }

  // Compliance insights
  if (complianceSummary.expiringSoonCount > 0 || complianceSummary.expiredCount > 0) {
    const affected = complianceSummary.renewalItems.slice(0, 2).map((r) => r.title).join(', ');
    insights.push({
      key: `comp_renewal_${bizTag}_${complianceSummary.expiredCount}_${complianceSummary.expiringSoonCount}`,
      module: 'compliance',
      severity: 'high',
      title: `${complianceSummary.expiredCount + complianceSummary.expiringSoonCount} compliance renewal${complianceSummary.expiredCount + complianceSummary.expiringSoonCount > 1 ? 's' : ''} need attention`,
      message: `Check renewal status and documents for: ${affected || 'your active licences'}. Confirm deadlines on official government portals.`,
      actionLabel: 'Compliance Centre',
      actionRoute: '/founder-hub/compliance',
      aiPrompt: 'Which compliance renewals need attention right now and what documents should I prepare?',
      dataSource: 'compliance_records',
    });
  } else if (complianceSummary.pendingMandatoryCount > 0) {
    const nextItem = complianceSummary.pendingMandatoryTitles[0] || 'mandatory registrations';
    insights.push({
      key: `comp_pending_${bizTag}_${complianceSummary.pendingMandatoryCount}`,
      module: 'compliance',
      severity: 'medium',
      title: `${complianceSummary.pendingMandatoryCount} mandatory compliance item${complianceSummary.pendingMandatoryCount > 1 ? 's' : ''} pending`,
      message: `Based on your ${founderProfile?.business_category || 'business'} profile, review next steps starting with: ${nextItem}. Always verify final requirements with official portals.`,
      actionLabel: 'View Checklist',
      actionRoute: '/founder-hub/compliance',
      aiPrompt: `Explain the mandatory compliance items for my ${founderProfile?.business_category || 'business'}, starting with ${nextItem}.`,
      dataSource: 'complianceEngine',
    });
  }

  // Business plan insight
  if (activeBusiness && businessPlansCount === 0) {
    insights.push({
      key: `plan_missing_${bizTag}`,
      module: 'ai',
      severity: 'low',
      title: 'Create and save a structured business plan',
      message: `You haven't saved a business plan yet for "${activeBusiness.business_name}". Generating a plan helps with loan readiness, pricing clarity, and growth milestones.`,
      actionLabel: 'Generate Plan',
      actionRoute: '/ai/business-plan',
      aiPrompt: 'Help me outline a practical 6-month business plan for my active business.',
      dataSource: 'business_plans',
    });
  }

  // Funding opportunity insight
  if (schemeMatches.length > 0 && activeBusiness) {
    const topScheme = schemeMatches[0];
    insights.push({
      key: `funding_match_${bizTag}_${topScheme.id}`,
      module: 'funding',
      severity: 'low',
      title: `Relevant verified scheme: ${topScheme.scheme_name}`,
      message: `${topScheme.why_suitable}. Review eligibility rules and required documents before applying (approval is never guaranteed).`,
      actionLabel: 'Explore Funding',
      actionRoute: '/ai/funding',
      aiPrompt: `Am I potentially eligible for ${topScheme.scheme_name} and what documents should I check?`,
      dataSource: 'schemes.json',
    });
  }

  // Mentor / distributor connection insights
  if (activeBusiness && mentorRequestsCount === 0 && mentorMatches.length > 0) {
    insights.push({
      key: `mentor_connect_${bizTag}_${mentorMatches[0].id}`,
      module: 'mentors',
      severity: 'low',
      title: `${mentorMatches.length} verified domain mentor${mentorMatches.length > 1 ? 's' : ''} match your business`,
      message: `Top match: ${mentorMatches[0].name} (${mentorMatches[0].expertise}). Book a session when you want experienced guidance.`,
      actionLabel: 'Find Mentors',
      actionRoute: '/mentor/discover',
      aiPrompt: 'Recommend which type of mentor I should speak with first for my current stage.',
      dataSource: 'mentors',
    });
  }

  if (activeBusiness && distributorRequestsCount === 0 && distributorMatches.length > 0) {
    insights.push({
      key: `dist_connect_${bizTag}_${distributorMatches[0].id}`,
      module: 'distributors',
      severity: 'low',
      title: `${distributorMatches.length} distributor partner${distributorMatches.length > 1 ? 's' : ''} match your category`,
      message: `Top match: ${distributorMatches[0].companyName} (${distributorMatches[0].location}). Explore distribution channels to expand reach.`,
      actionLabel: 'Discover Distributors',
      actionRoute: '/distributor/discover',
      aiPrompt: 'Should I start approaching distributors now or build direct sales first?',
      dataSource: 'distributors',
    });
  }

  return insights;
}

/**
 * Single reusable entry point retrieving a founder's complete, isolated, deterministic business context.
 */
export async function buildFounderBusinessContext(userId, userProfile = null) {
  const activeBusiness = await getActiveConfirmedBusiness(userId).catch(() => null);
  const bizId = activeBusiness?.business_id || null;

  const [
    profileRes,
    founderProfileRes,
    invRes,
    salesRes,
    expRes,
    plansRes,
    compRecRes,
    compDocRes,
    mentorReqRes,
    distReqRes,
    insightStateRes,
  ] = await Promise.all([
    userProfile
      ? Promise.resolve({ data: userProfile })
      : supabaseAdmin.from('profiles').select('id, full_name, role, city, district, state, preferred_language').eq('id', userId).maybeSingle(),
    supabaseAdmin.from('founder_profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('inventory').select('*').eq('user_id', userId),
    bizId
      ? supabaseAdmin.from('sales').select('*').eq('user_id', userId).eq('business_id', bizId)
      : Promise.resolve({ data: [] }),
    bizId
      ? supabaseAdmin.from('expenses').select('*').eq('user_id', userId).eq('business_id', bizId)
      : supabaseAdmin.from('expenses').select('*').eq('user_id', userId),
    supabaseAdmin.from('business_plans').select('id, business_idea, business_model, estimated_cost, status, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
    supabaseAdmin.from('compliance_records').select('*').eq('user_id', userId),
    supabaseAdmin.from('compliance_documents').select('*').eq('user_id', userId),
    supabaseAdmin.from('mentor_requests').select('id, request_status, session_date, topic').eq('founder_id', userId),
    supabaseAdmin.from('distributor_requests').select('id, request_type, order_status, total_amount').eq('founder_id', userId),
    loadInsightStates(userId),
  ]);

  const profile = profileRes.data || {};
  const founderProfile = founderProfileRes.data || {};
  const inventory = invRes.data || [];
  const sales = salesRes.data || [];
  const expenses = expRes.data || [];
  const businessPlans = plansRes.data || [];
  const compRecords = compRecRes.data || [];
  const compDocs = compDocRes.data || [];
  const mentorRequests = mentorReqRes.data || [];
  const distributorRequests = distReqRes.data || [];

  const resolvedDomainMeta = findDomainByIdOrLabel(
    founderProfile.business_domain || activeBusiness?.category || founderProfile.business_category || ''
  );
  const domainId = resolvedDomainMeta?.id || '';
  const secondaryDomains = Array.isArray(founderProfile.secondary_domains)
    ? founderProfile.secondary_domains
    : [];
  const location =
    founderProfile.business_location ||
    [profile.city, profile.district, profile.state].filter(Boolean).join(', ') ||
    '';

  // Deterministic financial calculations (last 30 days vs prior 30 days)
  const cutoff30 = daysAgoDateISO(30);
  const cutoff60 = daysAgoDateISO(60);

  let totalSales = 0;
  let last30DaysSales = 0;
  let prev30DaysSales = 0;
  const soldProductIds30 = new Set();
  const soldProductNames30 = new Set();

  for (const s of sales) {
    const amt = safeNum(s.amount, 0);
    const d = String(s.sale_date || '').slice(0, 10);
    totalSales += amt;
    if (d >= cutoff30) {
      last30DaysSales += amt;
      if (s.product_id) soldProductIds30.add(String(s.product_id));
      if (s.product_name) soldProductNames30.add(String(s.product_name).trim().toLowerCase());
    } else if (d >= cutoff60) {
      prev30DaysSales += amt;
    }
  }

  let totalExpenses = 0;
  let last30DaysExpenses = 0;
  let prev30DaysExpenses = 0;
  const categoryTotals = {};

  for (const e of expenses) {
    const amt = safeNum(e.amount, 0);
    const d = String(e.expense_date || '').slice(0, 10);
    const cat = String(e.category || 'Other').trim();
    totalExpenses += amt;
    categoryTotals[cat] = roundCurrency((categoryTotals[cat] || 0) + amt);
    if (d >= cutoff30) {
      last30DaysExpenses += amt;
    } else if (d >= cutoff60) {
      prev30DaysExpenses += amt;
    }
  }

  const netProfit = roundCurrency(totalSales - totalExpenses);
  const profitMarginPercent = totalSales > 0 ? Math.round((netProfit / totalSales) * 100) : null;
  const expenseBreakdown = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category,
      amount,
      sharePercent: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const expenseSpikePercent =
    prev30DaysExpenses > 0 && last30DaysExpenses > prev30DaysExpenses
      ? Math.round(((last30DaysExpenses - prev30DaysExpenses) / prev30DaysExpenses) * 100)
      : null;

  const last30Profit = roundCurrency(last30DaysSales - last30DaysExpenses);
  const prev30Profit = roundCurrency(prev30DaysSales - prev30DaysExpenses);
  const profitTrendPercent =
    prev30Profit > 0 ? Math.round(((last30Profit - prev30Profit) / prev30Profit) * 100) : null;

  const financials = {
    hasData: sales.length > 0 || expenses.length > 0,
    salesCount: sales.length,
    expensesCount: expenses.length,
    totalSales: roundCurrency(totalSales),
    totalExpenses: roundCurrency(totalExpenses),
    netProfit,
    profitMarginPercent,
    last30DaysSales: roundCurrency(last30DaysSales),
    prev30DaysSales: roundCurrency(prev30DaysSales),
    last30DaysExpenses: roundCurrency(last30DaysExpenses),
    prev30DaysExpenses: roundCurrency(prev30DaysExpenses),
    last30Profit,
    prev30Profit,
    expenseSpikePercent,
    profitTrendPercent,
    expenseBreakdown: expenseBreakdown.slice(0, 6),
    topExpenseCategory: expenseBreakdown[0] || null,
  };

  // Inventory insights (deterministic)
  const lowStockItems = inventory
    .filter((i) => safeNum(i.quantity, 0) <= safeNum(i.low_stock_threshold, LOW_STOCK_THRESHOLD))
    .map((i) => ({
      id: i.id,
      product_name: i.product_name,
      quantity: safeNum(i.quantity, 0),
      threshold: safeNum(i.low_stock_threshold, LOW_STOCK_THRESHOLD),
      price: safeNum(i.price, 0),
    }));

  const slowMovingItems =
    sales.length > 0
      ? inventory
          .filter(
            (i) =>
              safeNum(i.quantity, 0) > 0 &&
              !soldProductIds30.has(String(i.id)) &&
              !soldProductNames30.has(String(i.product_name || '').trim().toLowerCase())
          )
          .slice(0, 5)
          .map((i) => ({
            id: i.id,
            product_name: i.product_name,
            quantity: safeNum(i.quantity, 0),
            stockValue: roundCurrency(safeNum(i.quantity, 0) * safeNum(i.price, 0)),
          }))
      : [];

  const stockValue = roundCurrency(
    inventory.reduce((sum, i) => sum + safeNum(i.quantity, 0) * safeNum(i.price, 0), 0)
  );

  const inventoryInsights = {
    totalProducts: inventory.length,
    stockValue,
    lowStockCount: lowStockItems.length,
    lowStockItems,
    slowMovingItems,
  };

  // Compliance evaluation (reusing shared/complianceEngine.js)
  const recordsByReqId = {};
  for (const r of compRecords) recordsByReqId[r.requirement_id] = r;

  const complianceEval = evaluateCompliance({
    profile: {
      ...founderProfile,
      business_name: activeBusiness?.business_name || founderProfile.business_name || '',
      business_domain: domainId || founderProfile.business_domain || '',
      business_category: activeBusiness?.category || founderProfile.business_category || '',
      state: profile.state || '',
      city: profile.city || '',
    },
    recordsByReqId,
    documents: compDocs,
  });

  const requirements = complianceEval.requirements || [];
  const pendingMandatory = requirements.filter(
    (r) => r.category === 'mandatory' && !r.isCompleted && r.applicationStatus !== 'approved'
  );
  const renewalItems = requirements.filter(
    (r) => r.renewalStatus === 'expiring_soon' || r.renewalStatus === 'expired'
  );

  const complianceSummary = {
    primaryDomainId: complianceEval.context?.primaryDomainId || domainId || '',
    primaryDomainLabel: complianceEval.context?.primaryDomainLabel || resolvedDomainMeta?.label || '',
    totalApplicable: requirements.length,
    mandatoryCount: requirements.filter((r) => r.category === 'mandatory').length,
    completedCount: complianceEval.summary?.completedCount ?? 0,
    readinessPercent: complianceEval.summary?.completionPercent ?? 0,
    pendingMandatoryCount: pendingMandatory.length,
    pendingMandatoryTitles: pendingMandatory.slice(0, 5).map((r) => r.title),
    expiringSoonCount: requirements.filter((r) => r.renewalStatus === 'expiring_soon').length,
    expiredCount: requirements.filter((r) => r.renewalStatus === 'expired').length,
    renewalItems: renewalItems.map((r) => ({ id: r.id, title: r.title, renewalStatus: r.renewalStatus, expiryDate: r.expiryDate || null })),
  };

  // Matches (approved mentors, non-rejected distributors, verified schemes)
  const [mentorMatches, distributorMatches] = await Promise.all([
    computeMentorMatches({
      domainId,
      secondaryDomains,
      preferredLanguage: profile.preferred_language || 'en',
      limit: 4,
    }),
    computeDistributorMatches({
      domainId,
      location,
      limit: 4,
    }),
  ]);

  const schemeMatches = matchVerifiedSchemes({
    domainId,
    businessType: [activeBusiness?.business_name, activeBusiness?.category, founderProfile.products_and_services].filter(Boolean).join(' '),
    category: activeBusiness?.category || founderProfile.business_category || '',
    location,
    stage: founderProfile.business_stage || '',
    investment: String(activeBusiness?.estimated_investment || founderProfile.funding_range || ''),
    limit: 5,
  });

  // Missing data indicators
  const missingData = [];
  if (!activeBusiness) missingData.push('active_business');
  if (!domainId || domainId === 'other') missingData.push('business_domain');
  if (!location) missingData.push('location');
  if (sales.length === 0) missingData.push('sales_records');
  if (expenses.length === 0) missingData.push('expense_records');
  if (inventory.length === 0) missingData.push('inventory_items');

  const allInsights = generateProactiveInsights({
    activeBusiness,
    founderProfile,
    financials,
    inventoryInsights,
    complianceSummary,
    mentorMatches,
    distributorMatches,
    schemeMatches,
    businessPlansCount: businessPlans.length,
    mentorRequestsCount: mentorRequests.length,
    distributorRequestsCount: distributorRequests.length,
    missingData,
  });

  const activeInsights = allInsights.filter((ins) => {
    const st = insightStateRes.statesByKey[ins.key];
    return st !== 'dismissed' && st !== 'completed';
  });

  return {
    generatedAt: new Date().toISOString(),
    business: activeBusiness
      ? {
          id: activeBusiness.business_id,
          name: activeBusiness.business_name,
          category: activeBusiness.category || '',
          domainId,
          domainLabel: resolvedDomainMeta?.label || activeBusiness.category || '',
          description: activeBusiness.description || '',
          targetMarket: activeBusiness.target_market || '',
          businessModel: activeBusiness.business_model || '',
          estimatedInvestment: safeNum(activeBusiness.estimated_investment, 0),
          stage: founderProfile.business_stage || 'Early',
          location,
          legalStructure: founderProfile.legal_structure || '',
          turnoverBand: founderProfile.annual_turnover_band || '',
          productsAndServices: founderProfile.products_and_services || '',
        }
      : null,
    founderProfile: {
      businessName: founderProfile.business_name || '',
      businessCategory: founderProfile.business_category || '',
      domainId,
      stage: founderProfile.business_stage || '',
      location,
      fundingRange: founderProfile.funding_range || '',
      productsAndServices: founderProfile.products_and_services || '',
      preferredLanguage: profile.preferred_language || 'en',
    },
    financials,
    inventory: inventoryInsights,
    compliance: complianceSummary,
    activity: {
      savedBusinessPlans: businessPlans.length,
      recentPlans: businessPlans.slice(0, 3).map((p) => ({
        id: p.id,
        idea: String(p.business_idea || '').slice(0, 80),
        status: p.status,
      })),
      mentorRequests: mentorRequests.length,
      activeMentorSessions: mentorRequests.filter((r) =>
        ['pending', 'accepted', 'accepted_awaiting_payment', 'confirmed'].includes(String(r.request_status || '').toLowerCase())
      ).length,
      distributorRequests: distributorRequests.length,
    },
    matches: {
      mentors: mentorMatches,
      distributors: distributorMatches,
      schemes: schemeMatches,
    },
    missingData,
    insights: activeInsights,
    dismissedOrCompletedCount: allInsights.length - activeInsights.length,
    insightStateStorageReady: insightStateRes.tableReady,
  };
}

/**
 * Formats ONLY the authenticated founder's own business context into a concise, privacy-safe
 * grounding block for Gemini AI Co-Founder prompts.
 */
export function formatContextForAiPrompt(ctx) {
  if (!ctx) return '';
  const lines = [];

  if (ctx.business) {
    lines.push(
      `Active Business: ${ctx.business.name} | Domain: ${ctx.business.domainLabel || ctx.business.category || 'Unspecified'} | Stage: ${ctx.business.stage || 'Unspecified'} | Location: ${ctx.business.location || 'Unspecified'}`
    );
    if (ctx.business.description) lines.push(`Business Description: ${ctx.business.description.slice(0, 260)}`);
    if (ctx.business.targetMarket) lines.push(`Target Market: ${ctx.business.targetMarket.slice(0, 160)}`);
    if (ctx.business.businessModel) lines.push(`Business Model: ${ctx.business.businessModel.slice(0, 160)}`);
    if (ctx.business.estimatedInvestment > 0) {
      lines.push(`Recorded Est. Investment: ₹${ctx.business.estimatedInvestment.toLocaleString('en-IN')}`);
    }
    if (ctx.business.turnoverBand) lines.push(`Turnover Band: ${ctx.business.turnoverBand}`);
  } else if (ctx.founderProfile?.businessName || ctx.founderProfile?.businessCategory) {
    lines.push(
      `Founder Profile (No confirmed active business yet): ${ctx.founderProfile.businessName || 'Unnamed'} | Category: ${ctx.founderProfile.businessCategory || 'Unspecified'} | Location: ${ctx.founderProfile.location || 'Unspecified'} | Stage: ${ctx.founderProfile.stage || 'Idea'}`
    );
  } else {
    lines.push('Founder Profile: New founder (no confirmed active business yet).');
  }

  // Deterministic financial facts
  const f = ctx.financials;
  if (f?.hasData) {
    lines.push(
      `Verified DB Financials (active business): Total Sales=₹${f.totalSales.toLocaleString('en-IN')} (${f.salesCount} records), Total Expenses=₹${f.totalExpenses.toLocaleString('en-IN')} (${f.expensesCount} records), Net Profit=₹${f.netProfit.toLocaleString('en-IN')}${f.profitMarginPercent !== null ? ` (${f.profitMarginPercent}% margin)` : ''}.`
    );
    lines.push(
      `Last 30d vs Prior 30d: Sales ₹${f.last30DaysSales.toLocaleString('en-IN')} vs ₹${f.prev30DaysSales.toLocaleString('en-IN')}; Expenses ₹${f.last30DaysExpenses.toLocaleString('en-IN')} vs ₹${f.prev30DaysExpenses.toLocaleString('en-IN')}.`
    );
    if (f.expenseBreakdown?.length > 0) {
      lines.push(
        `Top Expense Categories: ${f.expenseBreakdown.slice(0, 4).map((c) => `${c.category}: ₹${c.amount.toLocaleString('en-IN')} (${c.sharePercent}%)`).join(', ')}.`
      );
    }
  } else {
    lines.push('Verified DB Financials: No sales or expense records logged yet.');
  }

  // Inventory facts
  const inv = ctx.inventory;
  if (inv?.totalProducts > 0) {
    lines.push(
      `Inventory: ${inv.totalProducts} products, Stock Value=₹${inv.stockValue.toLocaleString('en-IN')}, Low Stock=${inv.lowStockCount}${inv.lowStockItems.length ? ` [${inv.lowStockItems.slice(0, 4).map((i) => `${i.product_name}: ${i.quantity} left`).join(', ')}]` : ''}.`
    );
    if (inv.slowMovingItems?.length > 0) {
      lines.push(`Slow-Moving (0 sales in 30d): ${inv.slowMovingItems.slice(0, 3).map((i) => i.product_name).join(', ')}.`);
    }
  }

  // Compliance facts
  const comp = ctx.compliance;
  if (comp?.totalApplicable > 0) {
    lines.push(
      `Compliance (${comp.primaryDomainLabel || 'General'}): ${comp.completedCount}/${comp.totalApplicable} done (${comp.readinessPercent}%). Pending mandatory=${comp.pendingMandatoryCount}${comp.pendingMandatoryTitles.length ? ` [${comp.pendingMandatoryTitles.slice(0, 3).join(', ')}]` : ''}. Renewals due/expired=${comp.expiringSoonCount + comp.expiredCount}.`
    );
  }

  // Relevant verified matches
  if (ctx.matches?.schemes?.length > 0) {
    lines.push(
      `Matched Verified Schemes: ${ctx.matches.schemes.slice(0, 3).map((s) => `${s.scheme_name} (${s.official_source})`).join('; ')}.`
    );
  }
  if (ctx.matches?.mentors?.length > 0) {
    lines.push(
      `Matched Verified Mentors: ${ctx.matches.mentors.slice(0, 3).map((m) => `${m.name} — ${m.expertise}`).join('; ')}.`
    );
  }
  if (ctx.matches?.distributors?.length > 0) {
    lines.push(
      `Matched Distributors: ${ctx.matches.distributors.slice(0, 3).map((d) => `${d.companyName} (${d.location})`).join('; ')}.`
    );
  }

  // Ongoing activity
  lines.push(
    `Platform Activity: ${ctx.activity.savedBusinessPlans} saved plan(s), ${ctx.activity.activeMentorSessions} active mentor session(s), ${ctx.activity.distributorRequests} distributor request(s).`
  );

  if (ctx.missingData?.length > 0) {
    lines.push(`Missing/Unlogged Data: ${ctx.missingData.join(', ')}.`);
  }

  return lines.join('\n');
}
