export const LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLocale: 'en-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
];

export const UI_COPY = {
  en: {
    moduleTitle: 'Lakshmi — Udyora AI Assistant',
    moduleSubtitle: 'Practical Tamil & English guidance for small-town and women entrepreneurs',
    navChat: 'Ask Lakshmi',
    navIdea: 'Idea Pressure Test',
    navPlan: 'Plan & Checklist',
    navCompliance: 'Compliance',
    navFunding: 'TN & Central Schemes',
    demoBadge: 'API Setup Needed',
    liveBadge: 'Lakshmi AI Ready',
    demoBanner:
      'Add QWEN_API_KEY and/or SARVAM_API_KEY in server/.env to enable live Qwen 2.5, Sarvam AI Tamil chat, Saaras v4 voice recognition, and Bulbul v4 Flash Tamil audio. Verified scheme search & compliance checklists below remain active.',
    tomorrowTitle: 'What to do tomorrow',
    clearChat: 'Clear chat',
    send: 'Send',
    thinking: 'Lakshmi is preparing your guidance...',
    suggestedTitle: 'Suggested questions',
    inputPlaceholder: 'Type in Tamil, English, or Tanglish — or tap the Mic to speak...',
    voiceStart: 'Speak in Tamil / English',
    voiceStop: 'Stop Mic',
    listen: 'Listen (Tamil/EN)',
    stopListeningTts: 'Stop audio',
  },
  ta: {
    moduleTitle: 'லட்சுமி — உத்யோரா AI உதவியாளர்',
    moduleSubtitle: 'சிறு நகர மற்றும் பெண் தொழில்முனைவோருக்கான எளிய வழிகாட்டல்',
    navChat: 'லட்சுமியிடம் கேள்',
    navIdea: 'யோசனை ஆய்வு',
    navPlan: 'திட்டம் & பட்டியல்',
    navCompliance: 'உரிமம் & பதிவு',
    navFunding: 'அரசு திட்டங்கள்',
    demoBadge: 'API அமைப்பு தேவை',
    liveBadge: 'லட்சுமி AI தயார்',
    demoBanner:
      'நேரடி Qwen 2.5, Sarvam தமிழ் உரையாடல் மற்றும் Saaras/Bulbul குரல் சேவைக்கு server/.env-ல் QWEN_API_KEY / SARVAM_API_KEY சேர்க்கவும்.',
    tomorrowTitle: 'நாளை செய்ய வேண்டியவை',
    clearChat: 'உரையாடலை அழி',
    send: 'அனுப்பு',
    thinking: 'லட்சுமி உங்கள் தகவலை ஆய்வு செய்கிறார்...',
    suggestedTitle: 'பரிந்துரைக்கப்பட்ட கேள்விகள்',
    inputPlaceholder: 'தமிழ், English அல்லது Tanglish-ல் கேளுங்கள் — அல்லது மைக் அழுத்தி பேசுங்கள்...',
    voiceStart: 'மைக்கில் பேசவும்',
    voiceStop: 'நிறுத்து',
    listen: 'தமிழில் கேட்கவும்',
    stopListeningTts: 'ஒலியை நிறுத்து',
  },
  te: {
    moduleTitle: 'లక్ష్మి — ఉద్యోరా AI సహాయకురాలు',
    moduleSubtitle: 'చిన్న పట్టణ మరియు మహిళా వ్యాపారవేత్తలకు ప్రాక్టికల్ మార్గదర్శనం',
    navChat: 'లక్ష్మితో చాట్',
    navIdea: 'ఐడియా విశ్లేషణ',
    navPlan: 'ప్లాన్ & చెక్‌లిస్ట్',
    navCompliance: 'నిబంధనలు',
    navFunding: 'ప్రభుత్వ పథకాలు',
    demoBadge: 'API సెటప్ అవసరం',
    liveBadge: 'లక్ష్మి AI సిద్ధంగా ఉంది',
    demoBanner:
      'లైవ్ Qwen 2.5 మరియు Sarvam AI కోసం server/.env లో QWEN_API_KEY / SARVAM_API_KEY సెట్ చేయండి.',
    tomorrowTitle: 'రేపు చేయాల్సిన 3 పనులు',
    clearChat: 'చాట్ క్లియర్ చేయండి',
    send: 'పంపండి',
    thinking: 'లక్ష్మి మీ వ్యాపార వివరాలను పరిశీలిస్తున్నారు...',
    suggestedTitle: 'సూచించిన ప్రశ్నలు',
    inputPlaceholder: 'మీ వ్యాపార ప్రశ్నను టైప్ చేయండి లేదా మైక్‌తో మాట్లాడండి...',
    voiceStart: 'వాయిస్ ఇన్‌పుట్',
    voiceStop: 'ఆపండి',
    listen: 'వినండి',
    stopListeningTts: 'ఆడియో ఆపండి',
  },
  kn: {
    moduleTitle: 'ಲಕ್ಷ್ಮಿ — ಉದ್ಯೋರಾ AI ಸಹಾಯಕಿ',
    moduleSubtitle: 'ಸಣ್ಣ ಪಟ್ಟಣ ಮತ್ತು ಮಹಿಳಾ ಉದ್ಯಮಿಗಳಿಗೆ ಪ್ರಾಯೋಗಿಕ ಮಾರ್ಗದರ್ಶನ',
    navChat: 'ಲಕ್ಷ್ಮಿ ಚಾಟ್',
    navIdea: 'ಕಲ್ಪನೆ ವಿಶ್ಲೇಷಣೆ',
    navPlan: 'ಯೋಜನೆ & ಪಟ್ಟಿ',
    navCompliance: 'ನಿಯಮಗಳು',
    navFunding: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು',
    demoBadge: 'API ಸೆಟಪ್ ಅಗತ್ಯವಿದೆ',
    liveBadge: 'ಲಕ್ಷ್ಮಿ AI ಸಿದ್ಧವಾಗಿದೆ',
    demoBanner:
      'ಲೈವ್ Qwen 2.5 ಮತ್ತು Sarvam AI ಗಾಗಿ server/.env ನಲ್ಲಿ QWEN_API_KEY / SARVAM_API_KEY ಸೇರಿಸಿ.',
    tomorrowTitle: 'ನಾಳೆ ಮಾಡಬೇಕಾದ 3 ಕೆಲಸಗಳು',
    clearChat: 'ಸಂಭಾಷಣೆ ಅಳಿಸಿ',
    send: 'ಕಳುಹಿಸಿ',
    thinking: 'ಲಕ್ಷ್ಮಿ ನಿಮ್ಮ ವ್ಯಾಪಾರದ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ...',
    suggestedTitle: 'ಸೂಚಿಸಲಾದ ಪ್ರಶ್ನೆಗಳು',
    inputPlaceholder: 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮೈಕ್ ಮೂಲಕ ಮಾತನಾಡಿ...',
    voiceStart: 'ಧ್ವನಿ ಇನ್‌ಪುಟ್',
    voiceStop: 'ನಿಲ್ಲಿಸಿ',
    listen: 'ಕೇಳಿಸಿ',
    stopListeningTts: 'ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ',
  },
  hi: {
    moduleTitle: 'लक्ष्मी — उद्योरा AI सहायक',
    moduleSubtitle: 'पहली बार के और छोटे शहरों के उद्यमियों के लिए व्यावहारिक मार्गदर्शन',
    navChat: 'लक्ष्मी से पूछें',
    navIdea: 'विचार विश्लेषण',
    navPlan: 'योजना और चेकलिस्ट',
    navCompliance: 'अनुपालन',
    navFunding: 'सरकारी योजनाएँ',
    demoBadge: 'API सेटअप आवश्यक',
    liveBadge: 'लक्ष्मी AI तैयार',
    demoBanner:
      'लाइव AI चैट और वॉयस सेवाओं के लिए backend/.env में GEMINI_API_KEY सेट करें।',
    tomorrowTitle: 'कल करने योग्य 3 कदम',
    clearChat: 'चैट साफ़ करें',
    send: 'भेजें',
    thinking: 'लक्ष्मी आपका मार्गदर्शन तैयार कर रही हैं...',
    suggestedTitle: 'सुझाए गए प्रश्न',
    inputPlaceholder: 'हिंदी, अंग्रेज़ी, तमिल, तेलुगु या कन्नड़ में लिखें...',
    voiceStart: 'आवाज़ से पूछें',
    voiceStop: 'माइक बंद करें',
    listen: 'सुनें',
    stopListeningTts: 'ऑडियो रोकें',
  },
};

export const SUGGESTED_QUESTIONS = [
  {
    id: 'snacks_ta',
    en: 'I want to start a homemade snacks business from home. How do I start?',
    ta: 'எனக்கு வீட்டிலேயே snacks business ஆரம்பிக்கணும். எப்படி ஆரம்பிக்கிறது?',
    te: 'నేను ఇంట్లోనే స్నాక్స్ వ్యాపారం ప్రారంభించాలనుకుంటున్నాను. ఎలా ప్రారంభించాలి?',
    kn: 'ನಾನು ಮನೆಯಲ್ಲಿಯೇ ಸ್ನ್ಯಾಕ್ಸ್ ವ್ಯಾಪಾರ ಪ್ರಾರಂಭಿಸಲು ಬಯಸುತ್ತೇನೆ. ಹೇಗೆ ಪ್ರಾರಂಭಿಸುವುದು?',
  },
  {
    id: 'start',
    en: 'How do I start a small business?',
    ta: 'சிறு தொழிலை எப்படி தொடங்குவது?',
    te: 'చిన్న వ్యాపారాన్ని ఎలా ప్రారంభించాలి?',
    kn: 'ಸಣ್ಣ ವ್ಯಾಪಾರವನ್ನು ಹೇಗೆ ಪ್ರಾರಂಭಿಸುವುದು?',
  },
  {
    id: 'practical',
    en: 'Is my business idea practical?',
    ta: 'என் தொழில் யோசனை நடைமுறைக்கு ஏற்றதா?',
    te: 'నా వ్యాపార ఆలోచన ఆచరణాత్మకమేనా?',
    kn: 'ನನ್ನ ವ್ಯಾಪಾರ ಕಲ್ಪನೆ ಪ್ರಾಯೋಗಿಕವಾಗಿದೆಯೇ?',
  },
  {
    id: 'investment',
    en: 'How much investment do I need?',
    ta: 'எனக்கு எவ்வளவு முதலீடு தேவைப்படும்?',
    te: 'నాకు ఎంత పెట్టుబడి అవసరం?',
    kn: 'ನನಗೆ ಎಷ್ಟು ಹೂಡಿಕೆ ಬೇಕಾಗುತ್ತದೆ?',
  },
  {
    id: 'sales',
    en: 'How can I increase my sales?',
    ta: 'என் விற்பனையை எப்படி அதிகரிப்பது?',
    te: 'నా అమ్మకాలను ఎలా పెంచుకోవాలి?',
    kn: 'ನನ್ನ ಮಾರಾಟವನ್ನು ಹೇಗೆ ಹೆಚ್ಚಿಸಿಕೊಳ್ಳಬಹುದು?',
  },
  {
    id: 'schemes',
    en: 'Which Tamil Nadu & Central government schemes may support my business?',
    ta: 'என் தொழிலுக்கு தமிழ்நாடு மற்றும் மத்திய அரசு திட்டங்கள் எவை உதவும்?',
    te: 'నా వ్యాపారానికి ఏ ప్రభుత్వ పథకాలు సహాయపడతాయి?',
    kn: 'ನನ್ನ ವ್ಯಾಪಾರಕ್ಕೆ ಯಾವ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು ನೆರವಾಗಬಹುದು?',
    hi: 'मेरे व्यवसाय के लिए कौन सी सरकारी योजनाएँ सहायक हो सकती हैं?',
  },
];

export const REGISTRATION_CHECKLIST = [
  {
    id: 'reg-structure',
    title: 'Choose legal structure (Sole Proprietorship, Partnership, LLP, or Pvt Ltd)',
    detail:
      'Most first-time solo local founders start as a Sole Proprietorship because setup and compliance costs are lowest; consider LLP/Pvt Ltd only if bringing in co-founders or external investors.',
    requiredFor: 'All businesses',
  },
  {
    id: 'reg-pan-aadhaar',
    title: 'Verify founder PAN, Aadhaar, and mobile-linked bank details',
    detail:
      'Required for Udyam registration, current bank account opening, GST registration, and government loan portals.',
    requiredFor: 'All founders',
  },
  {
    id: 'reg-udyam',
    title: 'Complete free Udyam MSME Registration',
    detail:
      'Official zero-fee registration for Micro, Small, and Medium Enterprises. Needed for priority-sector lending, MUDRA/CGTMSE bank support, and many state subsidies.',
    requiredFor: 'Micro & Small Enterprises',
    sourceUrl: 'https://udyamregistration.gov.in/',
    sourceLabel: 'Ministry of MSME — Udyam Portal',
    lastUpdated: 'Verified reference: Dec 2026',
  },
  {
    id: 'reg-bank',
    title: 'Open a dedicated Business Current Account',
    detail:
      'Keep personal and business cash flows separate from day one. Banks typically accept Udyam Certificate + PAN + address proof for proprietorship current accounts.',
    requiredFor: 'All businesses',
  },
  {
    id: 'reg-shops',
    title: 'State Shops & Establishments / Local Municipal Trade Licence',
    detail:
      'Applies if you operate a physical shop, office, workshop, or warehouse. Rules and fees vary by state labour department and local municipality.',
    requiredFor: 'Physical premises & retail/service outlets',
  },
  {
    id: 'reg-gst',
    title: 'Check GST registration applicability',
    detail:
      'Mandatory only above statutory turnover thresholds or for interstate supplies/e-commerce marketplace selling. Do not register unnecessarily before verifying with a CA.',
    requiredFor: 'Threshold or interstate/online sellers',
    sourceUrl: 'https://www.gst.gov.in/',
    sourceLabel: 'Official GST Portal',
    lastUpdated: 'Verified reference: Dec 2026',
  },
];

export const LICENCES_DATA = [
  {
    name: 'Udyam MSME Registration',
    authority: 'Ministry of Micro, Small & Medium Enterprises (Govt. of India)',
    whenNeeded: 'Recommended for almost all small manufacturing, retail, and service businesses.',
    costNote: 'Free on the official government portal (beware of paid third-party lookalike sites).',
    sourceUrl: 'https://udyamregistration.gov.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    name: 'FSSAI Registration / Licence',
    authority: 'Food Safety and Standards Authority of India (FoSCoS)',
    whenNeeded: 'Mandatory for any food business: home kitchens, cloud kitchens, bakeries, cafes, packaged snacks, or grocery trading.',
    costNote: 'Basic Registration applies for annual turnover up to ₹12 lakh; State/Central licence above that.',
    sourceUrl: 'https://foscos.fssai.gov.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    name: 'Shops & Establishments Registration',
    authority: 'Respective State Labour Department',
    whenNeeded: 'Required for commercial shops, offices, or workspaces (often within 30 days of opening; state rules vary).',
    costNote: 'Varies by state and employee headcount.',
    sourceUrl: 'https://labour.gov.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    name: 'Municipal Trade Licence',
    authority: 'Local Municipal Corporation / Panchayat',
    whenNeeded: 'Required before operating physical commercial storefronts, workshops, or food/manufacturing units.',
    costNote: 'Fee depends on city/municipality and floor area.',
    sourceUrl: 'https://www.india.gov.in/',
    lastUpdated: 'Dec 2026',
  },
];

export const GST_GUIDANCE = [
  {
    heading: 'When GST Registration is Generally Needed',
    points: [
      'Aggregate annual turnover crosses statutory threshold (generally ₹40 lakh for exclusive supply of goods in most states, ₹20 lakh for services, or ₹10 lakh/₹20 lakh in specified special-category states — verify current state limits on the CBIC/GST portal).',
      'Inter-state supply of taxable goods, or selling through e-commerce operators that require GSTIN.',
      'Voluntary registration if B2B buyers insist on GST tax invoices to claim Input Tax Credit (ITC).',
    ],
  },
  {
    heading: 'Regular vs. Composition Scheme (For Small Businesses)',
    points: [
      'Regular Scheme: Collect GST from customers, claim Input Tax Credit on business purchases, and file periodic GSTR-1 & GSTR-3B returns.',
      'Composition Scheme (for eligible small taxpayers below statutory turnover limit): Lower fixed turnover tax rate and simpler quarterly compliance, but you cannot claim Input Tax Credit or make inter-state outward supplies.',
    ],
  },
  {
    heading: 'Documents Typically Needed',
    points: [
      'PAN & Aadhaar of proprietor/partners/directors',
      'Proof of business address (electricity bill + rent agreement / NOC from owner)',
      'Bank account statement or cancelled cheque + passport-size photo',
    ],
  },
];

export const GOVERNMENT_SCHEMES = [
  {
    id: 'mudra',
    name: 'Pradhan Mantri MUDRA Yojana (PMMY)',
    sector: 'Trading, Services & Micro Manufacturing',
    stage: 'Idea / Early / Growing',
    support: 'Collateral-free micro-business loans via banks, NBFCs & MFIs (Shishu up to ₹50,000; Kishor ₹50,001–₹5 lakh; Tarun ₹5 lakh–₹10 lakh; Tarun Plus up to ₹20 lakh for prior Tarun repayers per 2024–25 Budget announcement).',
    eligibility: 'Non-corporate, non-farm micro/small enterprises generating income.',
    sourceUrl: 'https://www.mudra.org.in/',
    portalUrl: 'https://www.jansamarth.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    id: 'pmegp',
    name: 'PMEGP (Prime Minister’s Employment Generation Programme)',
    sector: 'Manufacturing & Service Units',
    stage: 'New Enterprise Only',
    support: 'Credit-linked capital subsidy (15%–35% of project cost depending on urban/rural & beneficiary category) on eligible new projects.',
    eligibility: 'Individuals above 18 years setting up a new micro-enterprise (8th pass required for projects above ₹10 lakh in manufacturing / ₹5 lakh in service).',
    sourceUrl: 'https://www.kviconline.gov.in/pmegpeportal/',
    portalUrl: 'https://www.kviconline.gov.in/pmegpeportal/',
    lastUpdated: 'Dec 2026',
  },
  {
    id: 'cgtmse',
    name: 'CGTMSE Credit Guarantee Scheme',
    sector: 'All Eligible MSEs',
    stage: 'Early / Growing',
    support: 'Credit guarantee cover to member lending institutions so Micro & Small Enterprises can access collateral-free/third-party-guarantee-free loans.',
    eligibility: 'New and existing Micro & Small Enterprises with valid Udyam registration.',
    sourceUrl: 'https://www.cgtmse.in/',
    portalUrl: 'https://www.jansamarth.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    id: 'standup',
    name: 'Stand-Up India Scheme',
    sector: 'Manufacturing, Services, Agri-allied & Trading',
    stage: 'New Greenfield Enterprise',
    support: 'Composite bank loans between ₹10 lakh and ₹1 crore for setting up a greenfield enterprise.',
    eligibility: 'At least one SC/ST borrower and at least one woman borrower per bank branch (age 18+, greenfield non-individual enterprises need ≥51% shareholding by SC/ST or woman entrepreneur).',
    sourceUrl: 'https://www.standupmitra.in/',
    portalUrl: 'https://www.jansamarth.in/',
    lastUpdated: 'Dec 2026',
  },
  {
    id: 'pm-vishwakarma',
    name: 'PM Vishwakarma Scheme',
    sector: 'Traditional Artisans & Craftspeople',
    stage: 'Existing / Micro Artisan',
    support: 'Skill upgradation, toolkit incentive, collateral-free enterprise credit support, and digital transaction incentives across covered artisan trades.',
    eligibility: 'Artisans and craftspeople working with hands and tools in designated family-based traditional trades.',
    sourceUrl: 'https://pmvishwakarma.gov.in/',
    portalUrl: 'https://pmvishwakarma.gov.in/',
    lastUpdated: 'Dec 2026',
  },
];

export const LOAN_PREP_STEPS = [
  {
    step: '1. Prepare a 2–3 Page Project Summary',
    detail: 'Include what you sell, target customers, total startup cost split into equipment vs. working capital, and realistic monthly cash flow (conservatively estimated).',
  },
  {
    step: '2. Assemble KYC & Business Proof',
    detail: 'PAN, Aadhaar, address proof, Udyam Registration certificate, and any sector licence (e.g., FSSAI or Trade Licence) or rent agreement.',
  },
  {
    step: '3. Gather Financial & Vendor Proofs',
    detail: 'Last 6–12 months personal/business bank statements, existing loan track record (CIBIL score matters), and formal proforma invoices/quotations for machinery or initial inventory.',
  },
  {
    step: '4. Apply via Official Channels First',
    detail: 'Compare schemes on the JanSamarth national portal or speak directly with your local public-sector bank branch manager before paying any middleman or consultant.',
  },
];

// Clearly labelled Demo Mode generators (used ONLY when no backend LLM API key is configured)
const DEMO_TOMORROW_BY_LANG = {
  en: [
    'Talk to 5 potential local customers about their current problem and what they pay today.',
    'Write a simple 1-page cost sheet listing fixed monthly costs and variable unit cost [Estimate].',
    'Register free on Udyam (udyamregistration.gov.in) only after confirming your business name and bank details.',
  ],
  ta: [
    'உங்கள் பகுதியில் உள்ள 5 வாடிக்கையாளர்களிடம் பேசி அவர்களின் தற்போதைய தேவை மற்றும் விலையை அறியுங்கள்.',
    'மாதாந்திர நிலையான செலவுகள் மற்றும் ஒரு பொருளின் செலவை ஒரு தாளில் [மதிப்பீடு] ஆக எழுதுங்கள்.',
    'உங்கள் வங்கி கணக்கு மற்றும் வணிக பெயரை உறுதி செய்த பின் udyamregistration.gov.in-ல் இலவசமாக பதிவு செய்யுங்கள்.',
  ],
  te: [
    'మీ ప్రాంతంలోని 5 మంది సంభావ్య కస్టమర్లతో మాట్లాడి వారి ప్రస్తుత సమస్య మరియు ధర అంచనాను తెలుసుకోండి.',
    'నెలవారీ స్థిర ఖర్చులు మరియు యూనిట్ ఖర్చును ఒక పేజీలో [అంచనా] గా రాయండి.',
    'వ్యాపార పేరు మరియు బ్యాంక్ వివరాలు ఖరారు చేసిన తర్వాత udyamregistration.gov.in లో ఉచితంగా నమోదు చేసుకోండి.',
  ],
  kn: [
    'ನಿಮ್ಮ ಪ್ರದೇಶದ 5 ಸಂಭಾವ್ಯ ಗ್ರಾಹಕರೊಂದಿಗೆ ಮಾತನಾಡಿ ಅವರ ಪ್ರಸ್ತುತ ಸಮಸ್ಯೆ ಮತ್ತು ಬೆಲೆ ನಿರೀಕ್ಷೆಯನ್ನು ತಿಳಿಯಿರಿ.',
    'ಮಾಸಿಕ ಸ್ಥಿರ ವೆಚ್ಚಗಳು ಮತ್ತು ಪ್ರತಿ ಯೂನಿಟ್ ವೆಚ್ಚವನ್ನು ಒಂದು ಪುಟದಲ್ಲಿ [ಅಂದಾಜು] ಆಗಿ ಬರೆಯಿರಿ.',
    'ವ್ಯಾಪಾರದ ಹೆಸರು ಮತ್ತು ಬ್ಯಾಂಕ್ ವಿವರಗಳನ್ನು ಖಚಿತಪಡಿಸಿದ ನಂತರ udyamregistration.gov.in ನಲ್ಲಿ ಉಚಿತವಾಗಿ ನೋಂದಾಯಿಸಿ.',
  ],
  hi: [
    'अपने क्षेत्र के 5 संभावित ग्राहकों से उनकी ज़रूरत और वर्तमान मूल्य पर बात करें।',
    'मासिक निश्चित खर्च और प्रति यूनिट लागत को एक पेज पर लिखें।',
    'व्यवसाय का नाम और बैंक विवरण तय करने के बाद udyamregistration.gov.in पर मुफ़्त पंजीकरण करें।',
  ],
};

export function buildDemoChatResponse(message, language = 'en') {
  const lower = (message || '').toLowerCase();

  if (language === 'ta') {
    return {
      isDemo: true,
      answer: `**[மாதிரி பதில் — Demo Mode]**\n\nஉங்கள் கேள்வி: "${message}"\n\nமுதல் முறை தொழில் தொடங்கும்போது, பெரிய முதலீட்டிற்கு முன் சிறிய அளவில் சந்தையைச் சோதிப்பது (Pilot Test) பாதுகாப்பானது.\n\n- **வாடிக்கையாளர் தேவை**: முதலில் 10–15 வாடிக்கையாளர்கள் உண்மையில் பணம் கொடுத்து வாங்குவார்களா என்பதை உறுதி செய்யுங்கள்.\n- **முதலீட்டு மதிப்பீடு [மதிப்பீடு]**: மொத்த பணத்தில் 30–40% தொகையை முதல் 3 மாத இயக்கச் செலவுக்காக (Working Capital) ஒதுக்குவது நல்லது — இது ஒரு பொதுவான திட்டமிடல் அனுமானம்.\n- **அரசு பதிவு**: udyamregistration.gov.in மூலம் இலவச Udyam MSME சான்றிதழ் பெறலாம்; சட்ட மற்றும் வரி விதிகளை CA அல்லது அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்.`,
      sources: [
        { label: 'Udyam MSME Portal', url: 'https://udyamregistration.gov.in/', date: 'Dec 2026' },
        { label: 'JanSamarth Govt Loan Portal', url: 'https://www.jansamarth.in/', date: 'Dec 2026' },
      ],
      tomorrowActions: DEMO_TOMORROW_BY_LANG.ta,
    };
  }

  if (language === 'te') {
    return {
      isDemo: true,
      answer: `**[డెమో సమాధానం — Demo Mode]**\n\nమీ ప్రశ్న: "${message}"\n\nమొదటిసారి వ్యాపారం ప్రారంభించేటప్పుడు, పెద్ద పెట్టుబడి పెట్టే ముందు చిన్న పైలట్‌తో డిమాండ్‌ను పరీక్షించడం ఉత్తమం.\n\n- **కస్టమర్ ధృవీకరణ**: కనీసం 10–15 మంది నిజమైన కొనుగోలుదారులతో ముందస్తు ఆర్డర్లు లేదా ఫీడ్‌బ్యాక్ తీసుకోండి.\n- **పెట్టుబడి ప్రణాళిక [అంచనా]**: ప్రారంభ బడ్జెట్‌లో కనీసం 30–40% మొదటి 3 నెలల నిర్వహణ ఖర్చుల (Working Capital) కోసం ఉంచడం సురక్షితమైన అంచనా.\n- **అధికారిక నమోదు**: udyamregistration.gov.in ద్వారా ఉచిత Udyam నమోదు చేసుకోవచ్చు. పన్ను/చట్ట నిబంధనలను CA లేదా అధికారిక పోర్టల్‌లో నిర్ధారించుకోండి.`,
      sources: [
        { label: 'Udyam MSME Portal', url: 'https://udyamregistration.gov.in/', date: 'Dec 2026' },
        { label: 'JanSamarth Govt Loan Portal', url: 'https://www.jansamarth.in/', date: 'Dec 2026' },
      ],
      tomorrowActions: DEMO_TOMORROW_BY_LANG.te,
    };
  }

  if (language === 'kn') {
    return {
      isDemo: true,
      answer: `**[ಡೆಮೊ ಉತ್ತರ — Demo Mode]**\n\nನಿಮ್ಮ ಪ್ರಶ್ನೆ: "${message}"\n\nಮೊದಲ ಬಾರಿಗೆ ವ್ಯಾಪಾರ ಆರಂಭಿಸುವಾಗ ದೊಡ್ಡ ಹೂಡಿಕೆಗೂ ಮುನ್ನ ಸಣ್ಣ ಪ್ರಮಾಣದಲ್ಲಿ ಗ್ರಾಹಕರ ಬೇಡಿಕೆಯನ್ನು ಪರೀಕ್ಷಿಸುವುದು ಸುರಕ್ಷಿತ.\n\n- **ಗ್ರಾಹಕ ದೃಢೀಕರಣ**: ಮೊದಲು 10–15 ಗ್ರಾಹಕರು ಖರೀದಿಸಲು ಸಿದ್ಧರಿದ್ದಾರೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.\n- **ಹೂಡಿಕೆ ಯೋಜನೆ [ಅಂದಾಜು]**: ಒಟ್ಟು ಬಜೆಟ್‌ನ ಕನಿಷ್ಠ 30–40% ಭಾಗವನ್ನು ಮೊದಲ 3 ತಿಂಗಳ ಕಾರ್ಯನಿರತ ಬಂಡವಾಳಕ್ಕೆ (Working Capital) ಮೀಸಲಿಡುವುದು ಉತ್ತಮ ಯೋಜನಾ ಅಂದಾಜು.\n- **ಅಧಿಕೃತ ನೋಂದಣಿ**: udyamregistration.gov.in ಮೂಲಕ ಉಚಿತ Udyam ನೋಂದಣಿ ಮಾಡಬಹುದು; ತೆರಿಗೆ ಮತ್ತು ಕಾನೂನು ನಿಯಮಗಳನ್ನು CA ಅಥವಾ ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.`,
      sources: [
        { label: 'Udyam MSME Portal', url: 'https://udyamregistration.gov.in/', date: 'Dec 2026' },
        { label: 'JanSamarth Govt Loan Portal', url: 'https://www.jansamarth.in/', date: 'Dec 2026' },
      ],
      tomorrowActions: DEMO_TOMORROW_BY_LANG.kn,
    };
  }

  // English tailored demo responses
  if (lower.includes('scheme') || lower.includes('loan') || lower.includes('fund') || lower.includes('government')) {
    return {
      isDemo: true,
      answer: `**[Sample Demo Response — No live LLM API key connected]**\n\nFirst-time entrepreneurs in India typically explore these official support programmes before taking high-interest private loans:\n\n1. **Udyam Registration (Free)**: Foundation MSME identity required for bank priority lending and subsidies.\n2. **PMMY (MUDRA) Loans**: Collateral-free micro-business loans (Shishu up to ₹50,000; Kishor ₹50,001–₹5 lakh; Tarun ₹5 lakh–₹10 lakh) via banks/NBFCs.\n3. **PMEGP**: Credit-linked capital subsidy for *new* manufacturing or service enterprises.\n4. **CGTMSE**: Guarantee cover helping banks lend without third-party collateral.\n\n*Important*: Eligibility and subsidy percentages vary by category, location, and current guidelines. Confirm details on official portals or with a bank manager / CA.`,
      sources: [
        { label: 'JanSamarth National Portal', url: 'https://www.jansamarth.in/', date: 'Dec 2026' },
        { label: 'MUDRA Official Portal', url: 'https://www.mudra.org.in/', date: 'Dec 2026' },
        { label: 'PMEGP Portal (KVIC)', url: 'https://www.kviconline.gov.in/pmegpeportal/', date: 'Dec 2026' },
      ],
      tomorrowActions: [
        'Check scheme eligibility on jansamarth.in using your approximate project cost.',
        'Download or note down required KYC + Udyam documents in a single folder.',
        'Visit your nearest public-sector bank branch to ask their MSME officer about MUDRA or PMEGP.',
      ],
    };
  }

  if (lower.includes('investment') || lower.includes('budget') || lower.includes('cost') || lower.includes('money')) {
    return {
      isDemo: true,
      answer: `**[Sample Demo Response — No live LLM API key connected]**\n\nInstead of guessing one fixed amount, split your required investment into three buckets:\n\n- **Setup & Equipment [Estimate]**: Only buy essentials needed to deliver your first 20–30 orders (avoid long shop leases or custom interiors on day 1).\n- **Initial Stock / Raw Material [Estimate]**: Keep 2–3 weeks of inventory so cash is not trapped in slow-moving items.\n- **3-Month Working Capital Buffer [Estimate]**: Assumption — most new businesses take 2–4 months to reach steady repeat orders, so reserve 30%–40% of your total capital for rent, utilities, transport, and marketing.\n\n*Note*: Exact costs depend heavily on your city, category, and whether you start from home or a rented shop.`,
      sources: [],
      tomorrowActions: [
        'Get 2 written price quotes from local suppliers for your essential equipment or stock.',
        'List every fixed monthly expense (rent, internet, transport, packaging) on one sheet.',
        'Calculate how many units/services you must sell per week just to cover fixed monthly costs.',
      ],
    };
  }

  if (lower.includes('sales') || lower.includes('customer') || lower.includes('marketing')) {
    return {
      isDemo: true,
      answer: `**[Sample Demo Response — No live LLM API key connected]**\n\nFor a new small business, increasing sales starts with narrowing who you sell to and making repeat buying easy:\n\n- **Focus on one clear local offer**: Lead with your 1–2 best-value products rather than a confusing catalogue.\n- **Direct local channels**: Set up a verified Google Business Profile, WhatsApp Business catalogue, and simple referral offers ("bring a friend" or repeat-buyer bundle).\n- **Track why people don't buy**: Ask 5 people who inquired but didn't purchase — price, trust, or delivery speed is usually the real blocker.\n\n*Estimate assumption*: Low-cost local referrals and WhatsApp follow-ups typically convert faster for early founders than paid social ads.`,
      sources: [],
      tomorrowActions: [
        'Create or update your Google Business Profile with real photos, pricing range, and timings.',
        'Message 10 past inquiries or early buyers on WhatsApp asking for honest feedback and offering a small combo.',
        'Partner with 2 nearby complementary businesses (e.g., gym + healthy tiffin, salon + skincare) for cross-referrals.',
      ],
    };
  }

  return {
    isDemo: true,
    answer: `**[Sample Demo Response — No live LLM API key connected]**\n\nRegarding your question: *"${message}"*\n\nTo start and validate your small business safely without overspending:\n\n1. **Define the exact problem**: Write in one sentence who your customer is and what urgent problem you solve better or more conveniently.\n2. **Run a small test batch [Estimate]**: Try serving your first 10–15 paying customers from home, pre-orders, or a pop-up stall before signing a shop lease.\n3. **Verify basics early**: Track every rupee in and out, keep a 3-month cash buffer as a planning assumption, and check basic registrations (Udyam, FSSAI if food, local trade licence).\n\nIf you want a structured score (**Go / Fix First / Rethink**), try the **Idea Analysis** tab with your budget and location.`,
    sources: [
      { label: 'Udyam Registration Portal', url: 'https://udyamregistration.gov.in/', date: 'Dec 2026' },
    ],
    tomorrowActions: DEMO_TOMORROW_BY_LANG.en,
  };
}

export function buildDemoIdeaAnalysis(form, language = 'en') {
  const budgetNum = Number(String(form.budget || '').replace(/[^0-9.]/g, '')) || 0;
  let verdict = 'Fix First';
  let verdictSummary =
    'Your concept is promising, but validating customer willingness to pay with a small pre-order test before locking fixed costs will significantly reduce risk.';

  if (budgetNum > 0 && budgetNum < 25000 && (form.category || '').toLowerCase().includes('manufactur')) {
    verdict = 'Rethink';
    verdictSummary =
      'The stated budget may be too tight for manufacturing equipment plus working capital. Consider contract manufacturing, trading first, or starting with a micro service model.';
  } else if (form.stage === 'Early Sales' || form.stage === 'Growing') {
    verdict = 'Go';
    verdictSummary =
      'You already have stage momentum beyond pure ideation. Focus on unit margins, repeat purchase rate, and disciplined working capital.';
  }

  if (language === 'ta') {
    verdictSummary = `[மாதிரி ஆய்வு] ${form.idea || 'உங்கள் யோசனை'} நல்ல அடிப்படைக் கருத்தைக் கொண்டுள்ளது; பெரிய முதலீட்டிற்கு முன் சிறிய சோதனை விற்பனை செய்வது பாதுகாப்பானது.`;
  } else if (language === 'te') {
    verdictSummary = `[డెమో విశ్లేషణ] ${form.idea || 'మీ ఆలోచన'} ప్రాథమికంగా ఆశాజనకంగా ఉంది; పెద్ద ఖర్చులకు ముందు చిన్న స్థాయిలో కస్టమర్ డిమాండ్‌ను పరీక్షించండి.`;
  } else if (language === 'kn') {
    verdictSummary = `[ಡೆಮೊ ವಿಶ್ಲೇಷಣೆ] ${form.idea || 'ನಿಮ್ಮ ಕಲ್ಪನೆ'} ಉತ್ತಮ ಮೂಲವನ್ನು ಹೊಂದಿದೆ; ದೊಡ್ಡ ಹೂಡಿಕೆಗೆ ಮುನ್ನ ಸಣ್ಣ ಪ್ರಮಾಣದಲ್ಲಿ ಗ್ರಾಹಕರ ಬೇಡಿಕೆಯನ್ನು ಪರೀಕ್ಷಿಸಿ.`;
  }

  return {
    isDemo: true,
    verdict,
    verdictSummary,
    potentialDemand: `[Estimate — Sample Guidance] Demand for "${form.idea || 'this offering'}" in ${form.location || 'your area'} depends on purchase frequency and convenience vs. existing local options. Because we do not invent survey statistics, validate actual demand by collecting 10–15 pre-orders or paid trials locally.`,
    targetMarket: `Primary focus: ${form.targetCustomers || 'Local neighbourhood buyers and repeat households/SMEs'} in ${form.location || 'your target locality'}. Start with one tightly defined customer group rather than trying to serve everyone at once.`,
    competitors: `Direct competitors include established local shops or providers in ${form.category || 'your category'}; indirect competitors include online marketplaces and DIY alternatives. Differentiate via faster local delivery, fresher quality, or trusted service.`,
    investmentConsiderations: `Stated budget: ${form.budget || 'Not specified'}. [Estimate] Reserve at least 35% of your capital as a 3-month working capital buffer (rent, raw materials, transport) instead of spending 100% on setup.`,
    revenueAndExpenseAssumptions: `[Estimate — Illustrative Planning Model] Assume a gross margin of 25%–40% depending on whether you resell goods or make/deliver a service. Fixed monthly costs (space, utilities, marketing, basic staff) must stay low enough that 15–20 days of normal sales cover break-even.`,
    possibleRisks: `1. Slow initial customer trust and longer payback period than expected.\n2. Cash getting stuck in unsold stock or credit sales.\n3. Missing local licences (e.g., FSSAI for food or Shops & Establishments) causing avoidable delays.`,
    recommendations: `1. Launch a minimum viable version for 2 weeks in ${form.location || 'one locality'} using WhatsApp/local outreach.\n2. Track cost per unit including packaging and delivery.\n3. Avoid credit sales in month 1; keep pricing clear and margins positive.`,
    assumptionsAndSources: [
      'No invented market statistics are used; demand & margin ranges above are [Estimate] planning assumptions to test locally.',
      'Check business registration & MSME rules at https://udyamregistration.gov.in/ (Verified reference: Dec 2026).',
    ],
    tomorrowActions: DEMO_TOMORROW_BY_LANG[language] || DEMO_TOMORROW_BY_LANG.en,
  };
}

export function buildDemoBusinessPlan(form, language = 'en') {
  const name = form.businessName || form.idea || 'Udyora Venture';
  const loc = form.location || 'Local City / Town';
  const budget = form.budget || '₹1,00,000 [Placeholder]';

  return {
    isDemo: true,
    title: `${name} — Practical Starter Business Plan (${language.toUpperCase()} Demo)`,
    businessOverview: `[Sample Demo Plan] ${name} operates in the ${form.category || 'Small Business'} category in ${loc}, focused on solving everyday customer needs around "${form.idea || 'core product/service'}" with reliable quality and transparent pricing.`,
    productsAndServices: `Core offering: ${form.offerings || form.idea || 'Primary product/service bundle'}. Pricing model: ${form.pricingModel || 'Entry trial pack + standard repeat pack/subscription'}. Focus on 2–3 core SKUs/services in the first 90 days to simplify operations.`,
    targetMarket: `Primary customers: ${form.targetCustomers || 'Local households and nearby small businesses'} within a 5–10 km radius of ${loc}. Focus on buyers who value convenience, trust, and consistent quality.`,
    marketingApproach: `1. Google Business Profile & local neighbourhood visibility.\n2. WhatsApp Business catalogue for repeat ordering and direct updates.\n3. Launch referral offer for the first 30 customers.\n4. Local partnerships with complementary shops or resident communities.`,
    investmentPlan: `[Estimate based on stated budget: ${budget}] Suggested allocation assumption:\n- Essential tools/setup: ~40%\n- Initial inventory / raw materials: ~25%\n- 3-month working capital & marketing buffer: ~35%`,
    estimatedExpenses: `[Estimate — Monthly Operating Assumptions] Core recurring buckets to fill with local quotes:\n- Space / utilities / internet\n- Raw materials / restocking\n- Packaging & local delivery\n- Helper/assistant wages (only when order volume justifies it)`,
    revenueAssumptions: `[Estimate — Planning Scenarios] Model two scenarios before spending:\n- Conservative Month 1–2: Focus on covering variable costs + 50% of fixed costs.\n- Steady Month 3–6: Aim for break-even through repeat buyers (target ≥30% repeat customer rate as a healthy operational benchmark to test).`,
    growthStrategy: `• Days 1–30: Validate product-market fit with first 25 paying customers and refine pricing.\n• Months 2–3: Standardize delivery, collect customer testimonials, and complete Udyam registration.\n• Months 4–12: Add high-margin add-ons or explore MUDRA/working capital support only after unit profitability is proven.`,
    assumptionsNote:
      'All percentage splits and timeline targets above are clearly labelled [Estimate] planning assumptions, not real market statistics. Replace placeholders with actual local vendor quotes.',
    tomorrowActions: DEMO_TOMORROW_BY_LANG[language] || DEMO_TOMORROW_BY_LANG.en,
  };
}
