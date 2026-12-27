// Shared Domain-Specific Compliance Rules Engine for Founders Edge / Udyora.
// Pure ES module with zero runtime dependencies so both Node backend and Vite React frontend share identical rules.
// NOTE: Only verified Indian statutory frameworks and official government portals are included.

export const LEGAL_STRUCTURES = [
  'Sole Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
  'One Person Company (OPC)',
];

export const TURNOVER_BANDS = [
  'Under ₹12L',
  '₹12L – ₹20L',
  '₹20L – ₹40L',
  '₹40L – ₹1.5Cr',
  'Above ₹1.5Cr',
];

export const BUSINESS_ACTIVITY_OPTIONS = [
  { id: 'physical_premises', label: 'Physical shop, office, kitchen, or workshop' },
  { id: 'sells_online', label: 'Online / D2C / e-commerce marketplace sales' },
  { id: 'interstate_sales', label: 'Inter-state supply of goods or services' },
  { id: 'exports', label: 'Exporting goods or IT/software services outside India' },
  { id: 'prepackaged_goods', label: 'Selling pre-packaged retail goods (MRP / weight)' },
  { id: 'handles_user_data', label: 'Collecting customer personal data via website/app' },
];

export const BUSINESS_DOMAINS = [
  {
    id: 'food_beverages',
    label: 'Food & Beverages',
    legacyAliases: ['food & agribusiness', 'food processing', 'food', 'bakery', 'snacks', 'catering', 'restaurant', 'dairy'],
    subdomains: [
      'Packaged Foods & Snacks',
      'Home Kitchen / Catering',
      'Cloud Kitchen / Restaurant',
      'Bakery & Confectionery',
      'Dairy & Beverages',
      'Spices, Oils & Condiments',
      'Grocery & Food Trading',
    ],
  },
  {
    id: 'it_software',
    label: 'Digital Products & Software',
    legacyAliases: ['it', 'it & software', 'software', 'saas', 'tech', 'technology', 'it services', 'app development', 'digital'],
    subdomains: [
      'SaaS & Cloud Software',
      'IT Consulting & Custom Development',
      'Mobile Apps & Consumer Platforms',
      'AI / Data Analytics Services',
      'Digital Content & Media',
      'Web Design & Digital Agency',
    ],
  },
  {
    id: 'manufacturing',
    label: 'Manufacturing & Wholesale',
    legacyAliases: ['sustainable manufacturing', 'manufacturing', 'factory', 'industrial', 'packaging', 'wholesale'],
    subdomains: [
      'Packaging & Paper Products',
      'Food Processing Unit',
      'Metal, Machinery & Components',
      'Plastic & Polymer Goods',
      'Chemical & Industrial Supplies',
      'Wholesale & B2B Supply',
      'Sustainable / Eco Manufacturing',
    ],
  },
  {
    id: 'retail_ecommerce',
    label: 'Retail & E-Commerce',
    legacyAliases: ['retail', 'e-commerce', 'ecommerce', 'shop', 'kirana', 'store', 'd2c'],
    subdomains: [
      'Online D2C Store',
      'Marketplace Seller (Amazon/Flipkart/ONDC)',
      'Physical Retail Store / Kirana',
      'Wholesale Trading',
      'Omnichannel Retail',
    ],
  },
  {
    id: 'apparel_textiles',
    label: 'Apparel & Textiles',
    legacyAliases: ['apparel', 'textiles', 'fashion', 'clothing', 'garments', 'tailoring'],
    subdomains: [
      'Boutique & Tailoring',
      'D2C Fashion Brand',
      'Garment Manufacturing / Stitching Unit',
      'Handloom & Silk Textiles',
      'Textile Dyeing / Printing',
    ],
  },
  {
    id: 'beauty_wellness',
    label: 'Beauty & Wellness',
    legacyAliases: ['beauty', 'cosmetics', 'skincare', 'salon', 'personal care', 'wellness'],
    subdomains: [
      'Skincare & Cosmetics Manufacturing',
      'Herbal / Ayurvedic Personal Care',
      'Salon, Spa & Grooming Studio',
      'Cosmetics Retail / D2C',
    ],
  },
  {
    id: 'handmade_crafts',
    label: 'Handmade & Crafts',
    legacyAliases: ['handmade', 'crafts', 'artisan', 'handicrafts', 'pottery'],
    subdomains: [
      'Artisan Handicrafts & Pottery',
      'Handcrafted Jewellery & Accessories',
      'Eco-friendly & Upcycled Crafts',
      'Gift Hampers & Custom Crafts',
    ],
  },
  {
    id: 'home_living',
    label: 'Home & Living',
    legacyAliases: ['home & living', 'home decor', 'furniture', 'home care'],
    subdomains: [
      'Home Decor & Furnishings',
      'Furniture & Carpentry',
      'Cleaning & Home Care Products',
      'Kitchenware & Lifestyle',
    ],
  },
  {
    id: 'electronics_gadgets',
    label: 'Electronics & Gadgets',
    legacyAliases: ['electronics', 'gadgets', 'electrical', 'hardware', 'iot'],
    subdomains: [
      'Consumer Electronics & Accessories',
      'LED Lighting & Electricals',
      'IoT & Hardware Assembly',
      'Electronics Repair & Retail',
    ],
  },
  {
    id: 'agriculture_produce',
    label: 'Agriculture & Produce',
    legacyAliases: ['agriculture', 'agribusiness', 'farming', 'agri', 'produce', 'millet'],
    subdomains: [
      'Fresh Produce & Farming',
      'Millet, Grain & Pulses Processing',
      'Organic Inputs & Bio-fertilizers',
      'Dairy, Poultry & Agri-allied',
    ],
  },
  {
    id: 'health_fitness',
    label: 'Health & Fitness',
    legacyAliases: ['health', 'fitness', 'gym', 'clinic', 'healthcare', 'nutraceuticals'],
    subdomains: [
      'Fitness Studio / Yoga / Gym',
      'Nutraceuticals & Health Supplements',
      'Clinic / Diagnostic / Physiotherapy',
      'Telehealth / Wellness App',
    ],
  },
  {
    id: 'education_training',
    label: 'Education & Training',
    legacyAliases: ['education', 'edtech', 'training', 'coaching', 'tuition'],
    subdomains: [
      'Skill Training & Coaching Centre',
      'EdTech Platform / Online Courses',
      'Tutoring & Test Prep',
      'Corporate / Vocational Training',
    ],
  },
  {
    id: 'services_consulting',
    label: 'Services & Consulting',
    legacyAliases: ['services', 'consulting', 'agency', 'professional services'],
    subdomains: [
      'Business / Management Consulting',
      'Accounting, Tax & Legal Services',
      'Marketing, PR & Creative Services',
      'Home, Repair & Facility Services',
      'Event Management',
    ],
  },
  {
    id: 'other',
    label: 'Other',
    legacyAliases: ['other', 'general'],
    subdomains: [
      'Local Micro Enterprise',
      'Multi-category Trading',
      'General Commercial Services',
    ],
  },
];

const SPECIAL_CATEGORY_GST_STATES = new Set([
  'arunachal pradesh',
  'manipur',
  'meghalaya',
  'mizoram',
  'nagaland',
  'sikkim',
  'tripura',
  'uttarakhand',
  'puducherry',
  'telangana',
]);

const PT_LEVYING_STATES = new Set([
  'andhra pradesh',
  'assam',
  'bihar',
  'gujarat',
  'jharkhand',
  'karnataka',
  'kerala',
  'madhya pradesh',
  'maharashtra',
  'meghalaya',
  'odisha',
  'puducherry',
  'sikkim',
  'tamil nadu',
  'telangana',
  'tripura',
  'west bengal',
]);

export function findDomainByIdOrLabel(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  const exact = BUSINESS_DOMAINS.find(
    (d) => d.id === lower || d.label.toLowerCase() === lower
  );
  if (exact) return exact;

  // Check exact subdomain match
  const bySubdomain = BUSINESS_DOMAINS.find((d) =>
    d.subdomains.some((s) => s.toLowerCase() === lower)
  );
  if (bySubdomain) return bySubdomain;

  // Alias / keyword matching for legacy free-text industries (e.g., "Food & Agribusiness", "Sustainable Manufacturing")
  for (const d of BUSINESS_DOMAINS) {
    if (d.legacyAliases.some((alias) => lower.includes(alias))) {
      return d;
    }
  }
  return BUSINESS_DOMAINS.find((d) => d.id === 'other');
}

export function getDomainMeta(domainId) {
  return (
    BUSINESS_DOMAINS.find((d) => d.id === domainId) ||
    findDomainByIdOrLabel(domainId) ||
    BUSINESS_DOMAINS[BUSINESS_DOMAINS.length - 1]
  );
}

export function extractStateFromLocation(locationStr = '', fallbackState = '') {
  if (fallbackState && String(fallbackState).trim()) {
    return String(fallbackState).trim();
  }
  const parts = String(locationStr || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] || '';
}

export function resolveBusinessContext(profile = {}) {
  const rawDomain =
    profile.businessDomain ||
    profile.business_domain ||
    profile.category ||
    profile.industry ||
    profile.business_category ||
    '';
  const primaryDomain = findDomainByIdOrLabel(rawDomain) || getDomainMeta('other');

  const rawSubdomain =
    profile.businessSubdomain ||
    profile.business_subdomain ||
    profile.subdomain ||
    '';
  const primarySubdomain = rawSubdomain
    ? String(rawSubdomain).trim()
    : primaryDomain.subdomains[0] || '';

  const rawSecondary = Array.isArray(profile.secondaryDomains)
    ? profile.secondaryDomains
    : Array.isArray(profile.secondary_domains)
    ? profile.secondary_domains
    : [];

  const secondaryDomainIds = Array.from(
    new Set(
      rawSecondary
        .map((item) => findDomainByIdOrLabel(item)?.id)
        .filter((id) => id && id !== primaryDomain.id)
    )
  );

  // If legacy text like "Food & Agribusiness" was used, also include agriculture_produce if explicit
  const lowerRaw = String(rawDomain).toLowerCase();
  if (
    lowerRaw.includes('agri') &&
    primaryDomain.id === 'food_beverages' &&
    !secondaryDomainIds.includes('agriculture_produce') &&
    rawSecondary.length === 0
  ) {
    // Keep primary focused, unless user explicitly adds secondary domains
  }

  const allDomainIds = [primaryDomain.id, ...secondaryDomainIds];
  const legalStructure =
    profile.legalStructure ||
    profile.legal_structure ||
    'Sole Proprietorship';
  const turnoverBand =
    profile.annualTurnoverBand ||
    profile.annual_turnover_band ||
    'Under ₹12L';
  const employeeCount = Math.max(
    0,
    Number(profile.employeeCount ?? profile.employee_count ?? 0) || 0
  );

  const activitiesArr = Array.isArray(profile.businessActivities)
    ? profile.businessActivities
    : Array.isArray(profile.business_activities)
    ? profile.business_activities
    : [];
  const activitySet = new Set(activitiesArr);

  // Infer baseline physical/online flags safely from domain if not explicitly set
  const hasPhysicalPremises = Boolean(
    profile.hasPhysicalPremises ??
      profile.has_physical_premises ??
      (activitySet.has('physical_premises') ||
        ['manufacturing', 'food_beverages', 'health_fitness'].includes(primaryDomain.id))
  );
  const sellsOnline = Boolean(
    profile.sellsOnline ??
      profile.sells_online ??
      (activitySet.has('sells_online') ||
        primaryDomain.id === 'retail_ecommerce' ||
        primarySubdomain.toLowerCase().includes('online') ||
        primarySubdomain.toLowerCase().includes('d2c') ||
        primarySubdomain.toLowerCase().includes('saas') ||
        primarySubdomain.toLowerCase().includes('edtech'))
  );
  const interstateSales = Boolean(
    profile.interstateSales ??
      profile.interstate_sales ??
      activitySet.has('interstate_sales')
  );
  const exportsGoodsOrServices = Boolean(
    profile.exportsGoodsOrServices ??
      profile.exports_goods_or_services ??
      activitySet.has('exports')
  );
  const prepackagedGoods = Boolean(
    profile.prepackagedGoods ??
      (activitySet.has('prepackaged_goods') ||
        primarySubdomain.toLowerCase().includes('packaged') ||
        primarySubdomain.toLowerCase().includes('snacks') ||
        primarySubdomain.toLowerCase().includes('cosmetics') ||
        primarySubdomain.toLowerCase().includes('supplements'))
  );
  const handlesUserData = Boolean(
    profile.handlesUserData ??
      (activitySet.has('handles_user_data') ||
        ['it_software', 'retail_ecommerce', 'education_training', 'health_fitness'].includes(
          primaryDomain.id
        ) ||
        sellsOnline)
  );

  const location =
    profile.businessLocation ||
    profile.business_location ||
    profile.location ||
    [profile.city, profile.state].filter(Boolean).join(', ');
  const state = extractStateFromLocation(location, profile.state);

  return {
    businessName: profile.businessName || profile.business_name || profile.name || '',
    primaryDomainId: primaryDomain.id,
    primaryDomainLabel: primaryDomain.label,
    primarySubdomain,
    secondaryDomainIds,
    secondaryDomainLabels: secondaryDomainIds.map((id) => getDomainMeta(id).label),
    allDomainIds,
    legalStructure,
    turnoverBand,
    employeeCount,
    hasPhysicalPremises,
    sellsOnline,
    interstateSales,
    exportsGoodsOrServices,
    prepackagedGoods,
    handlesUserData,
    location,
    state,
    stateLower: state.toLowerCase(),
  };
}

function isTurnoverAbove(band, minBand) {
  const order = TURNOVER_BANDS;
  const idx = order.indexOf(band);
  const target = order.indexOf(minBand);
  if (idx === -1 || target === -1) return false;
  return idx >= target;
}

function hasAnyDomain(ctx, ids) {
  return ids.some((id) => ctx.allDomainIds.includes(id));
}

function subdomainMatches(ctx, keywords = []) {
  const sub = String(ctx.primarySubdomain || '').toLowerCase();
  return keywords.some((kw) => sub.includes(kw));
}

/**
 * Verified Indian Statutory Compliance Catalogue.
 * Each item declares `evaluate(ctx)` returning null (excluded) or `{ category, reason, matchedDomainIds }`.
 */
export const COMPLIANCE_CATALOG = [
  // --- 1. LEGAL STRUCTURE & CORE TAXATION ---
  {
    id: 'pan-tan-business',
    title: 'Business / Entity PAN & Income Tax Registration',
    type: 'tax',
    authority: 'Income Tax Department (Govt. of India)',
    officialUrl: 'https://www.incometax.gov.in/',
    officialPortalLabel: 'Income Tax e-Filing Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory for all businesses. Sole proprietors use individual PAN; Partnerships, LLPs, and Pvt Ltd companies must obtain a separate entity PAN.',
    applicationSteps: [
      'Apply for entity PAN via NSDL / Protean or UTIITSL (or via SPICe+ during company incorporation).',
      'Link PAN with Aadhaar (for proprietors) and open a dedicated business bank account.',
      'Obtain TAN if required to deduct TDS on contractor/professional/rent payments.',
    ],
    requiredDocuments: [
      { id: 'pan_card', name: 'PAN Card Copy (Proprietor / Entity)', required: true },
      { id: 'aadhaar_kyc', name: 'Aadhaar / Authorised Signatory KYC', required: true },
      { id: 'address_proof', name: 'Business Premises Address Proof', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => ({
      category: 'mandatory',
      matchedDomainIds: ['baseline'],
      reason:
        ctx.legalStructure === 'Sole Proprietorship'
          ? 'Mandatory PAN & tax compliance for Sole Proprietorship business banking and filings.'
          : `Mandatory separate entity PAN & income tax registration for ${ctx.legalStructure}.`,
    }),
  },
  {
    id: 'mca-entity-incorporation',
    title: 'MCA Entity Incorporation (Private Limited / LLP / OPC)',
    type: 'registration',
    authority: 'Ministry of Corporate Affairs (MCA)',
    officialUrl: 'https://www.mca.gov.in/',
    officialPortalLabel: 'MCA V3 Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Required only for Private Limited, OPC (SPICe+), and LLP (FiLLiP) legal structures. Includes DIN, Certificate of Incorporation, MOA/AOA or LLP Agreement, and annual MCA filings.',
    applicationSteps: [
      'Obtain Digital Signature Certificates (DSC) for directors/designated partners.',
      'Reserve unique company/LLP name via RUN / SPICe+ Part A on mca.gov.in.',
      'File SPICe+ (Company/OPC) or FiLLiP (LLP) with MOA/AOA and address proofs.',
      'Receive Certificate of Incorporation (COI) with integrated PAN & TAN.',
    ],
    requiredDocuments: [
      { id: 'coi_cert', name: 'Certificate of Incorporation (COI)', required: true },
      { id: 'moa_aoa', name: 'MOA & AOA / Registered LLP Agreement', required: true },
      { id: 'dir_kyc', name: 'Directors / Partners PAN, Aadhaar & DSC', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!['Private Limited', 'LLP', 'One Person Company (OPC)'].includes(ctx.legalStructure)) {
        return null;
      }
      return {
        category: 'mandatory',
        matchedDomainIds: ['baseline'],
        reason: `Mandatory statutory incorporation & annual MCA filing under ${ctx.legalStructure} legal structure.`,
      };
    },
  },
  {
    id: 'partnership-deed-registration',
    title: 'Partnership Deed & Registrar of Firms Registration',
    type: 'registration',
    authority: 'State Registrar of Firms',
    officialUrl: 'https://www.india.gov.in/',
    officialPortalLabel: 'National Portal of India',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory notarized/stamped Partnership Deed for Partnership firms; registration with State Registrar of Firms is strongly recommended to enforce legal rights.',
    applicationSteps: [
      'Draft a Partnership Deed specifying capital contribution, profit sharing, and roles.',
      'Execute on appropriate state stamp paper and notarize.',
      'Apply to your State Registrar of Firms for Firm Registration Certificate.',
    ],
    requiredDocuments: [
      { id: 'deed_doc', name: 'Executed & Stamped Partnership Deed', required: true },
      { id: 'partner_kyc', name: 'All Partners PAN & Address Proof', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (ctx.legalStructure !== 'Partnership') return null;
      return {
        category: 'mandatory',
        matchedDomainIds: ['baseline'],
        reason: 'Required foundational agreement & firm registration for Partnership structure.',
      };
    },
  },
  {
    id: 'udyam-msme',
    title: 'Udyam MSME Registration',
    type: 'registration',
    authority: 'Ministry of Micro, Small & Medium Enterprises',
    officialUrl: 'https://udyamregistration.gov.in/',
    officialPortalLabel: 'Official Udyam Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      '100% free on official portal (no renewal needed). Optional legally, but essential to unlock MUDRA/CGTMSE collateral-free loans, MSME subsidies, and delayed-payment protection.',
    applicationSteps: [
      'Visit udyamregistration.gov.in and select "For New Entrepreneurs".',
      'Authenticate using Aadhaar OTP of proprietor/managing partner/director.',
      'Verify PAN, select NIC 2-digit/5-digit code matching your business domain, and submit.',
    ],
    requiredDocuments: [
      { id: 'udyam_cert', name: 'Udyam Registration Certificate (PDF)', required: true },
      { id: 'bank_acc', name: 'Business Bank Account Details / IFSC', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: () => ({
      category: 'optional',
      matchedDomainIds: ['baseline'],
      reason: 'Free official MSME recognition recommended for loans, subsidies, and government tenders.',
    }),
  },
  {
    id: 'gst-registration',
    title: 'GST Registration (Goods & Services Tax)',
    type: 'tax',
    authority: 'Goods and Services Tax Network (CBIC)',
    officialUrl: 'https://www.gst.gov.in/',
    officialPortalLabel: 'Official GST Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Free on gst.gov.in. Thresholds: generally ₹40L for exclusive supply of goods (₹20L for services; ₹10L/₹20L in special-category states). Mandatory for inter-state supply of goods, exports (LUT), or specified e-commerce sales.',
    applicationSteps: [
      'Check applicability: turnover threshold for your state/category, inter-state sales, or B2B/export needs.',
      'Submit Part A & Part B of Form GST REG-01 on gst.gov.in with Aadhaar authentication.',
      'Upload business address proof, rent agreement/NOC, and bank proof.',
      'File monthly/quarterly GSTR-1 & GSTR-3B (or CMP-08 under Composition Scheme) once registered.',
    ],
    requiredDocuments: [
      { id: 'gst_cert', name: 'GST Registration Certificate (REG-06)', required: true },
      { id: 'biz_addr', name: 'Electricity Bill + Rent Agreement / NOC', required: true },
      { id: 'bank_proof', name: 'Cancelled Cheque / Bank Statement', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      const isSpecialState = SPECIAL_CATEGORY_GST_STATES.has(ctx.stateLower);
      const serviceHeavy = hasAnyDomain(ctx, [
        'it_software',
        'services_consulting',
        'education_training',
        'health_fitness',
      ]) && !hasAnyDomain(ctx, ['manufacturing', 'retail_ecommerce', 'food_beverages']);

      const thresholdCrossed = serviceHeavy
        ? isTurnoverAbove(ctx.turnoverBand, '₹20L – ₹40L') ||
          (isSpecialState && isTurnoverAbove(ctx.turnoverBand, '₹12L – ₹20L'))
        : isTurnoverAbove(ctx.turnoverBand, '₹40L – ₹1.5Cr') ||
          (isSpecialState && isTurnoverAbove(ctx.turnoverBand, '₹20L – ₹40L'));

      const isMandatory = Boolean(
        thresholdCrossed ||
          ctx.interstateSales ||
          (ctx.sellsOnline && hasAnyDomain(ctx, ['retail_ecommerce', 'manufacturing', 'apparel_textiles', 'electronics_gadgets']))
      );

      let reason = '';
      if (ctx.interstateSales) {
        reason = 'Mandatory because your business supplies goods across state borders (inter-state sales).';
      } else if (thresholdCrossed) {
        reason = `Mandatory based on selected turnover band (${ctx.turnoverBand})${ctx.state ? ` in ${ctx.state}` : ''}.`;
      } else if (ctx.exportsGoodsOrServices && hasAnyDomain(ctx, ['it_software', 'services_consulting'])) {
        reason = 'Conditional: Required if exporting IT/software services under zero-rated LUT or crossing ₹20L service turnover.';
      } else if (serviceHeavy) {
        reason = `Conditional: Applicable for services once annual turnover crosses ₹20L (${isSpecialState ? '₹10L in special-category states' : 'most Indian states'}), or voluntarily for B2B ITC invoicing.`;
      } else {
        reason = 'Conditional: Mandatory if selling inter-state, through marketplaces requiring GSTIN, or above statutory turnover threshold (₹40L goods / ₹20L services).';
      }

      return {
        category: isMandatory ? 'mandatory' : 'conditional',
        matchedDomainIds: ['baseline'],
        reason,
      };
    },
  },
  {
    id: 'shops-establishments',
    title: 'State Shops & Establishments Registration',
    type: 'licence',
    authority: 'State Labour Department',
    officialUrl: 'https://labour.gov.in/',
    officialPortalLabel: 'Ministry of Labour & State Portals',
    validityPeriodMonths: 60,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Required for commercial shops, offices, salons, studios, or workshops (typically within 30 days of commencement; validity & fees vary by state).',
    applicationSteps: [
      'Visit your State Labour Department portal (e.g., TN Labour, Karnataka e-Karmika, Maharashtra Aaple Sarkar).',
      'Submit Form-A/I with commercial premise address, employee count, and owner KYC.',
      'Download registration certificate and display at premises.',
    ],
    requiredDocuments: [
      { id: 'shop_cert', name: 'Shops & Establishments Certificate', required: true },
      { id: 'premise_lease', name: 'Rent Agreement / Ownership Proof', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.hasPhysicalPremises && hasAnyDomain(ctx, ['it_software', 'services_consulting', 'handmade_crafts'])) {
        return {
          category: 'conditional',
          matchedDomainIds: ['baseline'],
          reason: 'Conditional: Required only if you operate a physical office, studio, or commercial shop rather than working solely from home (check state-specific home-office exemptions).',
        };
      }
      if (!ctx.hasPhysicalPremises) return null;
      return {
        category: 'mandatory',
        matchedDomainIds: ['baseline'],
        reason: `Mandatory for physical commercial premises${ctx.state ? ` in ${ctx.state}` : ''}.`,
      };
    },
  },
  {
    id: 'municipal-trade-licence',
    title: 'Municipal / Panchayat Trade Licence',
    type: 'licence',
    authority: 'Local Municipal Corporation / Town Panchayat',
    officialUrl: 'https://www.india.gov.in/',
    officialPortalLabel: 'Local Municipal e-Governance Portal',
    validityPeriodMonths: 12,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Annual renewal usually required before financial year-end (March 31) for commercial retail shops, eateries, workshops, and factories.',
    applicationSteps: [
      'Apply on your city municipal corporation portal at least 30 days before opening commercial premises.',
      'Submit property tax receipt, NOC from landlord, and building occupancy/safety details.',
      'Pay annual licence fee based on square footage & trade category.',
    ],
    requiredDocuments: [
      { id: 'trade_lic', name: 'Municipal Trade Licence Certificate', required: true },
      { id: 'property_noc', name: 'Landlord NOC & Tax Receipt', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.hasPhysicalPremises) return null;
      const category = hasAnyDomain(ctx, ['food_beverages', 'manufacturing', 'retail_ecommerce', 'beauty_wellness', 'health_fitness'])
        ? 'mandatory'
        : 'conditional';
      return {
        category,
        matchedDomainIds: ['baseline'],
        reason: 'Required by local municipal bodies for physical storefronts, kitchens, salons, and manufacturing units (annual renewal).',
      };
    },
  },
  {
    id: 'professional-tax',
    title: 'State Professional Tax (PT) Registration',
    type: 'tax',
    authority: 'State Commercial Taxes Department',
    officialUrl: 'https://www.india.gov.in/',
    officialPortalLabel: 'State Commercial Taxes Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Levied by participating states (e.g., Karnataka, Tamil Nadu, Maharashtra, Telangana, Andhra Pradesh, West Bengal, Gujarat). Includes PTEC (for entity/directors) and PTRC (if paying salaries above state exemption).',
    applicationSteps: [
      'Verify whether your state levies Professional Tax.',
      'Register for PTEC (business entity) and PTRC (employer deduction) on your State Commercial Taxes portal.',
      'Remit monthly/half-yearly PT per state slab.',
    ],
    requiredDocuments: [
      { id: 'pt_cert', name: 'Professional Tax Registration Certificate (PTEC/PTRC)', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (ctx.stateLower && !PT_LEVYING_STATES.has(ctx.stateLower)) {
        return null;
      }
      if (ctx.employeeCount === 0 && ctx.legalStructure === 'Sole Proprietorship' && !ctx.stateLower) {
        return null;
      }
      return {
        category: ctx.employeeCount > 0 ? 'mandatory' : 'conditional',
        matchedDomainIds: ['baseline'],
        reason: `Applicable in ${ctx.state || 'PT-levying states'} for businesses/employers${ctx.employeeCount > 0 ? ` with ${ctx.employeeCount} employee(s)` : ''}.`,
      };
    },
  },
  {
    id: 'epf-esic-labour',
    title: 'EPF & ESIC Employee Social Security Registration',
    type: 'regulation',
    authority: 'EPFO & ESIC (Ministry of Labour & Employment)',
    officialUrl: 'https://www.epfindia.gov.in/',
    officialPortalLabel: 'EPFO / Shram Suvidha Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'ESIC is generally mandatory at 10+ employees (within statutory wage ceiling); EPF is mandatory at 20+ employees (voluntary below threshold).',
    applicationSteps: [
      'Apply online via Ministry of Labour Shram Suvidha unified portal (shramsuvidha.gov.in).',
      'Register employer code for ESIC (10+ staff) and EPF (20+ staff).',
      'File monthly ECR returns by the 15th of each following month.',
    ],
    requiredDocuments: [
      { id: 'epf_code', name: 'EPFO / ESIC Establishment Code Letter', required: true },
      { id: 'emp_muster', name: 'Employee Register / Payroll Sheet', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (ctx.employeeCount < 10) return null;
      return {
        category: 'mandatory',
        matchedDomainIds: ['baseline'],
        reason: `Triggered because employee headcount (${ctx.employeeCount}) meets statutory ESIC (10+) / EPF (20+) thresholds.`,
      };
    },
  },

  // --- 2. FOOD & BEVERAGES / AGRICULTURE FOOD ---
  {
    id: 'fssai-registration',
    title: 'FSSAI Food Safety Registration / Licence (FoSCoS)',
    type: 'licence',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    officialUrl: 'https://foscos.fssai.gov.in/',
    officialPortalLabel: 'FSSAI FoSCoS Official Portal',
    validityPeriodMonths: 12,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Mandatory before selling any food item. Basic Registration (₹100/yr) up to ₹12L turnover; State Licence (₹2,000–₹5,000/yr) for ₹12L–₹20Cr; Central Licence (>₹20Cr or import/export). Valid 1–5 years; renew at least 30 days before expiry.',
    applicationSteps: [
      'Determine tier on foscos.fssai.gov.in: Basic Registration (≤₹12L), State Licence, or Central Licence.',
      'Submit Form A (Basic) or Form B (State/Central) with kitchen/unit address and Kind of Business (KoB).',
      'Upload passport photo, ID proof, premises proof, and Food Safety Management System (FSMS) plan (for State/Central).',
      'Print 14-digit FSSAI Registration/Licence number on all invoices, menus, and product packs.',
    ],
    requiredDocuments: [
      { id: 'fssai_cert', name: 'FSSAI Registration / Licence Certificate', required: true },
      { id: 'fssai_id', name: 'Owner Photo ID & Kitchen Address Proof', required: true },
      { id: 'water_test', name: 'Water Potability Report (State/Central Licence)', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      const foodDomains = ['food_beverages', 'agriculture_produce'];
      const isNutraceutical =
        ctx.allDomainIds.includes('health_fitness') && subdomainMatches(ctx, ['nutraceutical', 'supplement']);
      const isFoodMfg =
        ctx.allDomainIds.includes('manufacturing') && subdomainMatches(ctx, ['food processing']);

      if (!hasAnyDomain(ctx, foodDomains) && !isNutraceutical && !isFoodMfg) return null;

      const isConditionalAgri =
        !ctx.allDomainIds.includes('food_beverages') &&
        ctx.allDomainIds.includes('agriculture_produce') &&
        subdomainMatches(ctx, ['organic inputs', 'bio-fertilizer']);

      return {
        category: isConditionalAgri ? 'conditional' : 'mandatory',
        matchedDomainIds: ctx.allDomainIds.filter((id) =>
          ['food_beverages', 'agriculture_produce', 'health_fitness', 'manufacturing'].includes(id)
        ),
        reason: isConditionalAgri
          ? 'Conditional: Required only if processing/selling edible agri-produce (grains, dairy, honey, oils); not required for non-edible bio-inputs.'
          : `Mandatory under Food Safety & Standards Act for ${ctx.primarySubdomain || 'food & beverage operations'}.`,
      };
    },
  },
  {
    id: 'fssai-packaging-labelling',
    title: 'FSSAI Food Packaging & Labelling Compliance',
    type: 'regulation',
    authority: 'FSSAI (Labelling & Display Regulations, 2020)',
    officialUrl: 'https://www.fssai.gov.in/',
    officialPortalLabel: 'FSSAI Official Regulations',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory on all pre-packaged food labels: product name, ingredient list, nutritional info, veg/non-veg symbol, net quantity, FSSAI logo + 14-digit licence no., batch/lot no., date of manufacture & Best Before / Use By date.',
    applicationSteps: [
      'Design packaging artwork following FSSAI Labelling & Display Regulations, 2020.',
      'Include allergen warnings (nuts, dairy, gluten, soy) and food-grade packaging material declaration.',
      'Maintain batch traceability records for manufactured food lots.',
    ],
    requiredDocuments: [
      { id: 'label_artwork', name: 'Final Product Label Artwork / Mockup', required: true },
      { id: 'food_grade_cert', name: 'Food-Grade Packaging Material Declaration', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (
        !hasAnyDomain(ctx, ['food_beverages']) &&
        !(ctx.allDomainIds.includes('manufacturing') && subdomainMatches(ctx, ['food processing'])) &&
        !(ctx.allDomainIds.includes('agriculture_produce') && subdomainMatches(ctx, ['millet', 'grain', 'dairy']))
      ) {
        return null;
      }
      const isPackaged =
        ctx.prepackagedGoods ||
        subdomainMatches(ctx, ['packaged', 'snacks', 'bakery', 'dairy', 'spices', 'grocery', 'food processing', 'millet']);
      return {
        category: isPackaged ? 'mandatory' : 'conditional',
        matchedDomainIds: ['food_beverages'],
        reason: isPackaged
          ? 'Mandatory statutory food label disclosures for packaged food, snacks, bakery, spices, and dairy products.'
          : 'Conditional: Applies if you sell any pre-packaged or bottled food products in addition to freshly served meals.',
      };
    },
  },
  {
    id: 'legal-metrology-packaged',
    title: 'Legal Metrology (Packaged Commodities) Registration',
    type: 'registration',
    authority: 'Department of Consumer Affairs / State Legal Metrology',
    officialUrl: 'https://consumeraffairs.nic.in/',
    officialPortalLabel: 'Dept. of Consumer Affairs',
    validityPeriodMonths: 60,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Applies to manufacturers, packers, and importers of pre-packaged commodities sold by weight/measure/count. Declarations required: MRP (inclusive of taxes), net weight, consumer care contact, month/year of packing.',
    applicationSteps: [
      'Register as Manufacturer/Packer/Importer under Rule 27 with your State Controller of Legal Metrology (or Central Govt for multi-state/imports).',
      'Ensure every retail pack displays MRP, net quantity, manufacturer/packer name & address, and customer care email/phone.',
    ],
    requiredDocuments: [
      { id: 'lm_cert', name: 'Legal Metrology Registration (Rule 27)', required: true },
      { id: 'pack_spec', name: 'Sample MRP & Net Weight Declaration', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      const relevant = hasAnyDomain(ctx, [
        'food_beverages',
        'retail_ecommerce',
        'beauty_wellness',
        'manufacturing',
        'home_living',
        'apparel_textiles',
      ]);
      if (!relevant) return null;
      return {
        category: ctx.prepackagedGoods ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) =>
          ['food_beverages', 'retail_ecommerce', 'beauty_wellness', 'manufacturing', 'home_living', 'apparel_textiles'].includes(id)
        ),
        reason: ctx.prepackagedGoods
          ? 'Mandatory for pre-packaged retail goods sold by weight, volume, or count with MRP declarations.'
          : 'Conditional: Required if you pack or import pre-packaged retail commodities sold by weight/measure.',
      };
    },
  },
  {
    id: 'agmark-certification',
    title: 'AGMARK Quality Grading Certification',
    type: 'licence',
    authority: 'Directorate of Marketing & Inspection (Ministry of Agriculture)',
    officialUrl: 'https://dmi.gov.in/',
    officialPortalLabel: 'AGMARK / DMI Official Portal',
    validityPeriodMonths: 60,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Voluntary quality certification for agricultural produce, spices, honey, ghee, edible oils, and pulses (mandatory for certain blended edible vegetable oils & fat spreads under FSSAI).',
    applicationSteps: [
      'Apply via nearest DMI Regional Office or online portal with laboratory testing arrangement.',
      'Submit sample batch quality report and packaging label details.',
    ],
    requiredDocuments: [
      { id: 'agmark_cert', name: 'AGMARK Certificate of Authorisation', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['agriculture_produce']) && !subdomainMatches(ctx, ['spices', 'oils', 'dairy', 'millet'])) {
        return null;
      }
      return {
        category: 'optional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['agriculture_produce', 'food_beverages'].includes(id)),
        reason: 'Optional trust mark for spices, honey, grains, millets, and oils (mandatory for blended edible oils).',
      };
    },
  },

  // --- 3. IT, SOFTWARE & DIGITAL SERVICES ---
  {
    id: 'dpdp-privacy-compliance',
    title: 'DPDP Act, 2023 & IT Act Data Privacy Compliance',
    type: 'regulation',
    authority: 'Ministry of Electronics & Information Technology (MeitY)',
    officialUrl: 'https://www.meity.gov.in/',
    officialPortalLabel: 'MeitY Official Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory for websites, SaaS, mobile apps, and e-commerce platforms collecting personal data. Publish clear Privacy Notice, obtain explicit user consent, maintain reasonable security practices (IT Rules 2011), and list Grievance Officer details.',
    applicationSteps: [
      'Publish a plain-language Privacy Policy & Terms of Service on your website/app.',
      'Implement itemized consent notices before collecting customer phone, email, or payment data.',
      'Appoint and publish a Grievance Officer contact for user data deletion/correction requests.',
      'Enforce encryption in transit (HTTPS/TLS) and access controls for stored user data.',
    ],
    requiredDocuments: [
      { id: 'privacy_policy', name: 'Published Privacy Policy & Consent Notice', required: true },
      { id: 'security_checklist', name: 'Data Security & Access Control Record', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.handlesUserData && !hasAnyDomain(ctx, ['it_software', 'retail_ecommerce', 'education_training'])) {
        return null;
      }
      const mandatory = hasAnyDomain(ctx, ['it_software']) || ctx.sellsOnline;
      return {
        category: mandatory ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) =>
          ['it_software', 'retail_ecommerce', 'education_training', 'health_fitness'].includes(id)
        ),
        reason:
          'Mandatory under Digital Personal Data Protection Act, 2023 & IT Act Rules for apps, SaaS, and websites processing user personal data.',
      };
    },
  },
  {
    id: 'ip-trademark-copyright',
    title: 'Intellectual Property: Trademark & Software Copyright',
    type: 'registration',
    authority: 'Office of the Controller General of Patents, Designs & Trade Marks (IP India)',
    officialUrl: 'https://ipindia.gov.in/',
    officialPortalLabel: 'IP India Official Portal',
    validityPeriodMonths: 120,
    defaultReminderDays: 90,
    costAndThresholdNote:
      'Trademark protects brand name & logo for 10 years (50% fee rebate for Udyam MSMEs & DPIIT Startups — ₹4,500 vs ₹9,000 per class). Software source code/UI is registerable under Copyright Office.',
    applicationSteps: [
      'Conduct a free public trademark search on ipindiaonline.gov.in before finalizing brand/app name.',
      'Attach Udyam Certificate to claim the 50% MSME fee concession on Form TM-A.',
      'Register original software code, manuals, or creative assets on copyright.gov.in if needed.',
    ],
    requiredDocuments: [
      { id: 'tm_app', name: 'Trademark Application / Registration Certificate (TM-A)', required: true },
      { id: 'brand_logo', name: 'Brand Logo / Wordmark Artwork', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['it_software', 'retail_ecommerce', 'apparel_textiles', 'beauty_wellness', 'food_beverages', 'education_training', 'services_consulting'])) {
        return null;
      }
      return {
        category: 'optional',
        matchedDomainIds: ctx.allDomainIds,
        reason: 'Recommended IP protection for brand name, software/SaaS product identity, and original code/creative assets (50% MSME fee concession with Udyam).',
      };
    },
  },
  {
    id: 'cert-in-cybersecurity',
    title: 'CERT-In Cybersecurity & Log Retention Directions',
    type: 'regulation',
    authority: 'Indian Computer Emergency Response Team (CERT-In)',
    officialUrl: 'https://www.cert-in.org.in/',
    officialPortalLabel: 'CERT-In Official Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory for SaaS providers, cloud/hosting/VPN providers, data centres, and fintech/digital intermediaries: synchronize ICT system clocks with NTP/NPL, retain system logs securely for 180 days in India, and report cyber incidents within 6 hours.',
    applicationSteps: [
      'Configure server NTP time synchronization and 180-day audit log retention.',
      'Designate a security Point of Contact (PoC) for CERT-In incident communication.',
      'Document an internal 6-hour cyber incident response SOP.',
    ],
    requiredDocuments: [
      { id: 'incident_sop', name: 'Cyber Incident Response & Log Retention SOP', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['it_software']) && !subdomainMatches(ctx, ['telehealth', 'edtech'])) {
        return null;
      }
      const isSaasOrCloud = subdomainMatches(ctx, ['saas', 'cloud', 'platform', 'ai', 'telehealth', 'edtech']);
      return {
        category: isSaasOrCloud ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['it_software', 'health_fitness', 'education_training'].includes(id)),
        reason: isSaasOrCloud
          ? 'Mandatory CERT-In 180-day log retention & 6-hour incident reporting compliance for SaaS/cloud platforms.'
          : 'Conditional: Mandatory if operating cloud servers, user-facing platforms, or handling regulated digital services.',
      };
    },
  },
  {
    id: 'software-export-lut-firc',
    title: 'Software Export Compliance (GST LUT & Bank e-FIRC/FIRA)',
    type: 'tax',
    authority: 'GST Portal / RBI Authorised Dealer Bank / STPI',
    officialUrl: 'https://www.stpi.in/',
    officialPortalLabel: 'STPI & GST Export Guidelines',
    validityPeriodMonths: 12,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Export of IT/software services is zero-rated under GST when filing annual Letter of Undertaking (LUT Form RFD-11) on gst.gov.in; obtain e-FIRC / FIRA from your bank for inward foreign remittances.',
    applicationSteps: [
      'File annual GST LUT (Form RFD-11) on gst.gov.in before exporting services without IGST.',
      'Issue export invoices stating "Supply meant for export under LUT without payment of IGST".',
      'Collect e-FIRA / FIRC from your bank against every international client payment.',
    ],
    requiredDocuments: [
      { id: 'gst_lut', name: 'Annual GST LUT Acknowledgement (RFD-11)', required: true },
      { id: 'fira_docs', name: 'Bank e-FIRA / Foreign Inward Remittance Proofs', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.exportsGoodsOrServices && !hasAnyDomain(ctx, ['it_software'])) return null;
      if (!ctx.exportsGoodsOrServices) {
        return {
          category: 'conditional',
          matchedDomainIds: ['it_software'],
          reason: 'Conditional: Required only if you bill overseas clients in foreign currency (renew GST LUT every financial year).',
        };
      }
      return {
        category: 'mandatory',
        matchedDomainIds: ctx.allDomainIds,
        reason: 'Mandatory annual GST LUT & foreign remittance documentation for international service/goods exports.',
      };
    },
  },

  // --- 4. MANUFACTURING, LABOUR & POLLUTION CONTROL ---
  {
    id: 'factories-act-registration',
    title: 'Factory Licence & Plan Approval (Factories Act, 1948)',
    type: 'licence',
    authority: 'State Directorate of Industrial Safety & Health (DISH)',
    officialUrl: 'https://labour.gov.in/',
    officialPortalLabel: 'Ministry of Labour / State DISH',
    validityPeriodMonths: 12,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Mandatory if manufacturing process employs 10+ workers with power or 20+ workers without power (state thresholds may vary under state amendments). Requires factory layout/building plan approval prior to operation.',
    applicationSteps: [
      'Submit factory site & machinery layout plan to State DISH for prior approval.',
      'Apply for Factory Licence once machinery installation is complete.',
      'Maintain statutory safety registers, first-aid kits, and annual licence renewal.',
    ],
    requiredDocuments: [
      { id: 'factory_lic', name: 'Factory Licence Certificate', required: true },
      { id: 'plan_approval', name: 'Approved Factory Floor & Machinery Plan', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      const mfgDomains = ['manufacturing'];
      const isGarmentUnit = ctx.allDomainIds.includes('apparel_textiles') && subdomainMatches(ctx, ['manufacturing', 'dyeing']);
      if (!hasAnyDomain(ctx, mfgDomains) && !isGarmentUnit) return null;

      const triggered = ctx.employeeCount >= 10;
      return {
        category: triggered ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['manufacturing', 'apparel_textiles'].includes(id)),
        reason: triggered
          ? `Mandatory under Factories Act because your unit employs ${ctx.employeeCount} workers (≥10 with power).`
          : 'Conditional: Mandatory once your manufacturing unit employs 10+ workers (with electric power) or 20+ workers (without power).',
      };
    },
  },
  {
    id: 'pollution-control-cte-cto',
    title: 'Pollution Control Board Consent (CTE & CTO — Water & Air Acts)',
    type: 'licence',
    authority: 'Central / State Pollution Control Board (CPCB / SPCB)',
    officialUrl: 'https://cpcb.nic.in/',
    officialPortalLabel: 'CPCB / State PCB OCMMS Portal',
    validityPeriodMonths: 60,
    defaultReminderDays: 60,
    costAndThresholdNote:
      'Industries are classified as White (exempt from CTE/CTO, simple intimation), Green, Orange, or Red. Green/Orange/Red units must obtain Consent to Establish (CTE) before setup and Consent to Operate (CTO) before production.',
    applicationSteps: [
      'Check your exact activity classification (White/Green/Orange/Red) on CPCB / State PCB portal (e.g., TNPCB / KSPCB OCMMS).',
      'If White category (e.g., dry paper/eco packaging assembly without effluent): submit White Category Intimation.',
      'If Green/Orange/Red (e.g., food processing, dyeing, chemicals, plastics): obtain CTE before setup and CTO before operations.',
    ],
    requiredDocuments: [
      { id: 'pcb_consent', name: 'SPCB Consent to Establish / Operate (or White Category Intimation)', required: true },
      { id: 'site_layout', name: 'Unit Site Map & Waste Disposal Plan', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      const mfgRelevant =
        hasAnyDomain(ctx, ['manufacturing']) ||
        (ctx.allDomainIds.includes('apparel_textiles') && subdomainMatches(ctx, ['dyeing', 'printing', 'manufacturing'])) ||
        (ctx.allDomainIds.includes('food_beverages') && subdomainMatches(ctx, ['processing', 'dairy']));
      if (!mfgRelevant) return null;

      const isHighPolluting = subdomainMatches(ctx, ['chemical', 'plastic', 'dyeing', 'printing', 'metal', 'food processing']);
      return {
        category: isHighPolluting ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['manufacturing', 'apparel_textiles', 'food_beverages'].includes(id)),
        reason: isHighPolluting
          ? `Mandatory State PCB Consent (CTE/CTO) for ${ctx.primarySubdomain || 'manufacturing'} emissions/effluent compliance.`
          : 'Conditional: File White Category intimation if zero-effluent dry unit, or obtain CTE/CTO if Green/Orange/Red classified.',
      };
    },
  },
  {
    id: 'labour-safety-shram-suvidha',
    title: 'Labour Welfare, Minimum Wages & Workplace Safety Compliance',
    type: 'regulation',
    authority: 'Ministry of Labour & Employment (Shram Suvidha)',
    officialUrl: 'https://shramsuvidha.gov.in/',
    officialPortalLabel: 'Shram Suvidha Unified Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory whenever employing workshop/factory workers: comply with State Minimum Wages notifications, working hours/overtime rules, prohibition of child labour, and PPE/safety gear.',
    applicationSteps: [
      'Register establishment on shramsuvidha.gov.in to obtain Labour Identification Number (LIN).',
      'Maintain attendance/muster roll, wage register, and pay slips per State Minimum Wages.',
      'Provide basic PPE, fire extinguishers, and first-aid box at workshop floor.',
    ],
    requiredDocuments: [
      { id: 'lin_reg', name: 'Shram Suvidha LIN / Labour Register', required: true },
      { id: 'safety_audit', name: 'Workplace Safety & First-Aid Checklist', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['manufacturing']) && ctx.employeeCount === 0) return null;
      return {
        category: ctx.employeeCount > 0 ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => id === 'manufacturing' || id === 'baseline'),
        reason:
          ctx.employeeCount > 0
            ? `Mandatory minimum wages, wage register, and safety compliance for ${ctx.employeeCount} worker(s).`
            : 'Conditional: Becomes mandatory as soon as you hire workshop helpers or full-time staff.',
      };
    },
  },
  {
    id: 'fire-safety-noc',
    title: 'Fire & Life Safety NOC',
    type: 'licence',
    authority: 'State Fire & Rescue Services Department',
    officialUrl: 'https://www.india.gov.in/',
    officialPortalLabel: 'State Fire Services Portal',
    validityPeriodMonths: 12,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Required for commercial kitchens/restaurants, warehouses, factories, coaching centres, and clinics above state floor-area/height norms or storing combustible packaging/materials.',
    applicationSteps: [
      'Install ISI-marked fire extinguishers, smoke detectors, and clear emergency exits.',
      'Apply on your State Fire Services portal with building plan & occupancy details.',
      'Renew Fire NOC annually or per state validity schedule.',
    ],
    requiredDocuments: [
      { id: 'fire_noc', name: 'Fire Safety NOC / Fire Extinguisher Inspection Record', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.hasPhysicalPremises) return null;
      const relevant = hasAnyDomain(ctx, ['manufacturing', 'food_beverages', 'health_fitness', 'education_training']);
      if (!relevant) return null;
      return {
        category: 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['manufacturing', 'food_beverages', 'health_fitness', 'education_training'].includes(id)),
        reason: 'Conditional: Mandatory if operating commercial workshops, packaging/storage units, restaurants, or centres exceeding state building/occupancy norms.',
      };
    },
  },
  {
    id: 'plastic-packaging-epr',
    title: 'Plastic Waste Management EPR Registration (CPCB)',
    type: 'regulation',
    authority: 'Central Pollution Control Board (CPCB)',
    officialUrl: 'https://eprplastic.cpcb.gov.in/',
    officialPortalLabel: 'CPCB Centralized Plastic EPR Portal',
    validityPeriodMonths: 12,
    defaultReminderDays: 45,
    costAndThresholdNote:
      'Applies to Producers, Importers & Brand Owners (PIBOs) introducing plastic packaging into the market (note: micro/small exemptions may apply per CPCB Plastic Waste Management Rules amendments — verify applicability on eprplastic.cpcb.gov.in).',
    applicationSteps: [
      'Check PIBO applicability on eprplastic.cpcb.gov.in based on plastic packaging quantity & MSME status.',
      'Avoid banned single-use plastic items; use thickness/compostable-compliant packaging.',
    ],
    requiredDocuments: [
      { id: 'plastic_epr', name: 'CPCB Plastic EPR Certificate / Compostable Certificate', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['manufacturing', 'food_beverages', 'beauty_wellness', 'retail_ecommerce', 'home_living'])) {
        return null;
      }
      if (!ctx.prepackagedGoods && !subdomainMatches(ctx, ['plastic', 'packaging'])) return null;
      return {
        category: 'conditional',
        matchedDomainIds: ctx.allDomainIds.filter((id) =>
          ['manufacturing', 'food_beverages', 'beauty_wellness', 'retail_ecommerce', 'home_living'].includes(id)
        ),
        reason: 'Conditional: Applies if manufacturing plastic packaging or using non-exempt plastic consumer packaging as a brand owner.',
      };
    },
  },

  // --- 5. E-COMMERCE, TEXTILES, COSMETICS, ELECTRONICS, HEALTH, EDUCATION, CRAFTS ---
  {
    id: 'consumer-protection-ecommerce',
    title: 'Consumer Protection (E-Commerce) Rules, 2020 Compliance',
    type: 'regulation',
    authority: 'Department of Consumer Affairs (Govt. of India)',
    officialUrl: 'https://consumeraffairs.nic.in/',
    officialPortalLabel: 'Dept. of Consumer Affairs',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Mandatory for online D2C stores & marketplace sellers: clearly display legal entity name, registered address, Grievance Officer name/contact, return/refund/exchange policy, MRP, total price, and Country of Origin.',
    applicationSteps: [
      'Publish legal business details, Grievance Officer email/phone, and Return/Refund Policy on your store.',
      'Display Country of Origin & accurate pre-tax/post-tax MRP on every product listing.',
      'Acknowledge customer grievances within 48 hours and resolve within 1 month.',
    ],
    requiredDocuments: [
      { id: 'ecom_policies', name: 'Published Refund, Shipping & Grievance Policy PDF/URL', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!ctx.sellsOnline && !hasAnyDomain(ctx, ['retail_ecommerce'])) return null;
      return {
        category: ctx.sellsOnline ? 'mandatory' : 'conditional',
        matchedDomainIds: ctx.allDomainIds.includes('retail_ecommerce')
          ? ['retail_ecommerce']
          : [ctx.primaryDomainId],
        reason: 'Mandatory statutory disclosure & grievance-redressal compliance for online D2C stores and marketplace sellers.',
      };
    },
  },
  {
    id: 'cdsco-cosmetics-licence',
    title: 'Cosmetics Manufacturing / Import Licence (CDSCO Sugam)',
    type: 'licence',
    authority: 'CDSCO & State Licensing Authority (Cosmetics Rules, 2020)',
    officialUrl: 'https://cdscosugam.gov.in/',
    officialPortalLabel: 'CDSCO Sugam Portal',
    validityPeriodMonths: 60,
    defaultReminderDays: 60,
    costAndThresholdNote:
      'Mandatory before manufacturing or importing cosmetics, soaps, lotions, hair oils, or skincare (Form COS-8 for manufacturing; Form COS-2 for import registration). AYUSH licence applies separately if making Ayurvedic therapeutic claims.',
    applicationSteps: [
      'Verify whether your formulation is classified as Cosmetic (Cosmetics Rules, 2020) or Ayurvedic/Herbal (AYUSH).',
      'Register on cdscosugam.gov.in or State Drugs Control portal with qualified technical staff & GMP premises details.',
      'Ensure labels list full ingredients, batch no., Mfg/Use-before dates, and manufacturing licence number.',
    ],
    requiredDocuments: [
      { id: 'cos_licence', name: 'State Drugs Control / CDSCO Cosmetics Licence', required: true },
      { id: 'ing_formula', name: 'Product Ingredient List & Stability/Safety Sheet', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['beauty_wellness'])) return null;
      const isSalonOnly = subdomainMatches(ctx, ['salon', 'spa', 'grooming']);
      return {
        category: isSalonOnly ? 'conditional' : 'mandatory',
        matchedDomainIds: ['beauty_wellness'],
        reason: isSalonOnly
          ? 'Conditional: Required only if you formulate, bottle, or private-label your own skincare/haircare products for sale.'
          : 'Mandatory under Cosmetics Rules, 2020 before manufacturing, white-labelling, or importing cosmetics & personal care products.',
      };
    },
  },
  {
    id: 'bis-crs-electronics',
    title: 'BIS Compulsory Registration Scheme (CRS) & E-Waste EPR',
    type: 'licence',
    authority: 'Bureau of Indian Standards (BIS) & CPCB',
    officialUrl: 'https://www.crsbis.in/',
    officialPortalLabel: 'BIS CRS Official Portal',
    validityPeriodMonths: 24,
    defaultReminderDays: 60,
    costAndThresholdNote:
      'Mandatory for notified electronic products (power adapters, batteries, LED lamps, smart devices) via BIS-recognized lab testing. Producers/importers of EEE must also register on CPCB E-Waste EPR portal (eprewastecpcb.in).',
    applicationSteps: [
      'Check if your electronic SKU falls under the BIS CRS compulsory product list at crsbis.in.',
      'Test product samples at a BIS-recognized lab and submit CRS registration.',
      'Register as Producer/Importer on eprewastecpcb.in if manufacturing or importing notified electronics.',
    ],
    requiredDocuments: [
      { id: 'bis_crs', name: 'BIS CRS Registration / Lab Test Report', required: true },
      { id: 'ewaste_epr', name: 'CPCB E-Waste EPR Certificate', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['electronics_gadgets'])) return null;
      const isRepairOnly = subdomainMatches(ctx, ['repair']);
      return {
        category: isRepairOnly ? 'conditional' : 'mandatory',
        matchedDomainIds: ['electronics_gadgets'],
        reason: isRepairOnly
          ? 'Conditional: Applicable only if manufacturing, assembling, or importing BIS-notified electronic hardware.'
          : 'Mandatory BIS CRS safety compliance & CPCB E-Waste EPR registration for notified electronics & electricals.',
      };
    },
  },
  {
    id: 'artisan-handicrafts-id',
    title: 'Artisan Pahchan ID / Handloom & Handicrafts Registration',
    type: 'registration',
    authority: 'Office of Development Commissioner (Handicrafts / Handlooms)',
    officialUrl: 'https://handicrafts.nic.in/',
    officialPortalLabel: 'DC Handicrafts Portal',
    validityPeriodMonths: null,
    defaultReminderDays: 30,
    costAndThresholdNote:
      'Free voluntary registration enabling artisans to access craft exhibitions, design workshops, PM Vishwakarma toolkit/credit support, and Handloom/Silk Mark authenticity.',
    applicationSteps: [
      'Register via local DC Handicrafts / Weavers Service Centre or pmvishwakarma.gov.in (for covered trades).',
      'Keep artisan ID handy for government craft fairs and MSME subsidies.',
    ],
    requiredDocuments: [
      { id: 'artisan_id', name: 'Artisan Pahchan / PM Vishwakarma Certificate', required: false },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['handmade_crafts']) && !subdomainMatches(ctx, ['handloom', 'silk'])) {
        return null;
      }
      return {
        category: 'optional',
        matchedDomainIds: ctx.allDomainIds.filter((id) => ['handmade_crafts', 'apparel_textiles'].includes(id)),
        reason: 'Optional registration unlocking artisan exhibitions, PM Vishwakarma support, and craft authenticity marks.',
      };
    },
  },
  {
    id: 'clinical-establishments-health',
    title: 'State Clinical Establishments / Wellness Registration',
    type: 'licence',
    authority: 'Ministry of Health / State Health Authority',
    officialUrl: 'https://clinicalestablishments.gov.in/',
    officialPortalLabel: 'Clinical Establishments Portal',
    validityPeriodMonths: 60,
    defaultReminderDays: 60,
    costAndThresholdNote:
      'Mandatory for clinics, physiotherapy centres, and diagnostic labs under State Clinical Establishments Acts; gyms/yoga studios typically require Municipal Trade Licence + Shops & Establishments.',
    applicationSteps: [
      'Check applicability under your State Clinical Establishments / Nursing Homes Act.',
      'Submit practitioner qualification certificates, floor plan, and bio-medical waste tie-up (if clinical).',
    ],
    requiredDocuments: [
      { id: 'clinical_reg', name: 'Clinical Establishment Registration / Practitioner Degree', required: true },
    ],
    lastVerified: 'Dec 2026',
    evaluate: (ctx) => {
      if (!hasAnyDomain(ctx, ['health_fitness'])) return null;
      const isClinic = subdomainMatches(ctx, ['clinic', 'diagnostic', 'physiotherapy', 'telehealth']);
      return {
        category: isClinic ? 'mandatory' : 'conditional',
        matchedDomainIds: ['health_fitness'],
        reason: isClinic
          ? 'Mandatory statutory registration & practitioner credential verification for clinical/healthcare services.'
          : 'Conditional: Required if offering diagnostic or clinical therapy services; fitness/yoga studios need Trade Licence & Shops & Establishments.',
      };
    },
  },
];

function computeDaysBetween(fromISO, toISO) {
  if (!fromISO || !toISO) return null;
  const from = new Date(`${fromISO}T00:00:00Z`);
  const to = new Date(`${toISO}T00:00:00Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function evaluateCompliance({
  profile = {},
  recordsByReqId = {},
  documents = [],
  todayISO = new Date().toISOString().slice(0, 10),
} = {}) {
  const context = resolveBusinessContext(profile);

  const docsByReq = new Map();
  for (const doc of documents || []) {
    const reqId = doc.requirement_id || doc.requirementId;
    if (!reqId) continue;
    if (!docsByReq.has(reqId)) docsByReq.set(reqId, []);
    docsByReq.get(reqId).push(doc);
  }

  const items = [];
  for (const item of COMPLIANCE_CATALOG) {
    const evalResult = item.evaluate(context);
    if (!evalResult) continue;

    const record = recordsByReqId[item.id] || {};
    const itemDocs = docsByReq.get(item.id) || [];
    const checklistState = record.checklist_state || record.checklistState || {};

    const requiredDocs = item.requiredDocuments || [];
    const missingRequiredDocs = requiredDocs.filter((rd) => {
      if (!rd.required) return false;
      const uploadedForDoc = itemDocs.some(
        (d) =>
          (d.doc_checklist_id || d.docChecklistId) === rd.id ||
          String(d.document_name || d.documentName || '').toLowerCase() === rd.name.toLowerCase()
      );
      const checkedOff = Boolean(checklistState[rd.id]);
      return !uploadedForDoc && !checkedOff;
    });

    const expiryDate = record.expiry_date || record.expiryDate || '';
    const issueDate = record.issue_date || record.issueDate || '';
    const reminderDays = Number(
      record.renewal_reminder_days ?? record.renewalReminderDays ?? item.defaultReminderDays ?? 45
    );
    const daysUntilExpiry = expiryDate ? computeDaysBetween(todayISO, expiryDate) : null;
    const isExpired = daysUntilExpiry !== null && daysUntilExpiry < 0;
    const isExpiringSoon = daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= reminderDays;

    const rawAppStatus = record.application_status || record.applicationStatus || 'not_started';
    const isCompleted = Boolean(record.is_completed ?? record.isCompleted) || rawAppStatus === 'approved';

    let effectiveAppStatus = rawAppStatus;
    if (isExpired) effectiveAppStatus = 'expired';
    else if (isExpiringSoon && isCompleted) effectiveAppStatus = 'renewal_due';

    let statusBucket = 'pending';
    if (isExpired) {
      statusBucket = 'expired';
    } else if (isExpiringSoon) {
      statusBucket = 'expiring';
    } else if (isCompleted && missingRequiredDocs.length === 0) {
      statusBucket = 'completed';
    } else if (missingRequiredDocs.length > 0 && itemDocs.length === 0) {
      statusBucket = 'missing_docs';
    } else if (isCompleted) {
      statusBucket = 'completed';
    }

    let deadlineUrgency = 'no_deadline';
    if (daysUntilExpiry !== null) {
      if (daysUntilExpiry < 0) deadlineUrgency = 'overdue';
      else if (daysUntilExpiry <= 30) deadlineUrgency = 'within_30_days';
      else if (daysUntilExpiry <= 90) deadlineUrgency = 'within_90_days';
      else deadlineUrgency = 'ok';
    }

    const verifiedDocsCount = itemDocs.filter(
      (d) => (d.verification_status || d.verificationStatus) === 'verified'
    ).length;

    items.push({
      id: item.id,
      title: item.title,
      type: item.type,
      category: evalResult.category,
      matchedDomainIds: evalResult.matchedDomainIds || ['baseline'],
      matchedDomainLabels: (evalResult.matchedDomainIds || ['baseline']).map((dId) =>
        dId === 'baseline' ? 'Core / Legal Structure' : getDomainMeta(dId).label
      ),
      applicabilityReason: evalResult.reason,
      authority: item.authority,
      officialUrl: item.officialUrl,
      officialPortalLabel: item.officialPortalLabel,
      validityPeriodMonths: item.validityPeriodMonths,
      costAndThresholdNote: item.costAndThresholdNote,
      applicationSteps: item.applicationSteps,
      requiredDocuments: requiredDocs,
      missingDocuments: missingRequiredDocs,
      uploadedDocuments: itemDocs,
      verifiedDocumentsCount: verifiedDocsCount,
      lastVerified: item.lastVerified,
      // Persisted state
      isCompleted,
      applicationStatus: effectiveAppStatus,
      referenceNumber: record.reference_number || record.referenceNumber || '',
      issueDate,
      expiryDate,
      renewalReminderDays: reminderDays,
      daysUntilExpiry,
      isExpired,
      isExpiringSoon,
      deadlineUrgency,
      statusBucket,
      checklistState,
      notes: record.notes || '',
    });
  }

  // Sort: mandatory first, then conditional, then optional; expired/expiring surfaced
  const catWeight = { mandatory: 0, conditional: 1, optional: 2 };
  items.sort((a, b) => {
    if (a.isExpired !== b.isExpired) return a.isExpired ? -1 : 1;
    if (a.isExpiringSoon !== b.isExpiringSoon) return a.isExpiringSoon ? -1 : 1;
    if (catWeight[a.category] !== catWeight[b.category]) {
      return catWeight[a.category] - catWeight[b.category];
    }
    return a.title.localeCompare(b.title);
  });

  const completedCount = items.filter((i) => i.statusBucket === 'completed').length;
  const expiringCount = items.filter((i) => i.isExpiringSoon).length;
  const expiredCount = items.filter((i) => i.isExpired).length;
  const missingDocsCount = items.filter((i) => i.missingDocuments.length > 0 && !i.isCompleted).length;
  const pendingCount = items.filter((i) => !i.isCompleted && !i.isExpired).length;
  const mandatoryItems = items.filter((i) => i.category === 'mandatory');
  const mandatoryCompleted = mandatoryItems.filter((i) => i.isCompleted && !i.isExpired).length;

  const renewalAlerts = items
    .filter((i) => i.isExpired || i.isExpiringSoon)
    .map((i) => ({
      requirementId: i.id,
      title: i.title,
      expiryDate: i.expiryDate,
      daysUntilExpiry: i.daysUntilExpiry,
      severity: i.isExpired ? 'expired' : 'expiring_soon',
    }));

  return {
    context,
    requirements: items,
    summary: {
      total: items.length,
      completed: completedCount,
      pending: pendingCount,
      missingDocsCount,
      expiringCount,
      expiredCount,
      mandatoryTotal: mandatoryItems.length,
      mandatoryCompleted,
      completionPercent: items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0,
    },
    renewalAlerts,
  };
}
