/**
 * Clearly-labelled Offline Preview responder used ONLY when no live LLM API key or local Ollama is active.
 * Combines real RAG scheme retrieval from server/data/schemes.json with friendly entrepreneur-oriented guidance.
 * Never pretends to be live Qwen or Sarvam AI.
 */

export function buildPreviewChatReply({ message, language = 'en', rag }) {
  const lower = String(message || '').toLowerCase().trim();
  const isGreeting =
    /^(hi|hello|hey|vanakkam|namaste|வணக்கம்|ஹாய்)\b/i.test(lower) || lower.length <= 4;
  const isSharingOwnIdea =
    /\b(my own idea|have an idea|have my idea|want to share|own business idea)\b/i.test(lower) ||
    /^(yes|yeah|ok|okay|sure|haan|ஆமாம்|சரி)$/i.test(lower);

  const isFoodQuery = /\b(pickle|oorugai|snack|snacks|food|tiffin|bakery|masala|sweet|catering|kitchen)\b|உணவு|ஊறுகாய்|ஸ்நாக்ஸ்|பேக்கரி/i.test(
    lower
  );

  const schemes = rag?.results || [];
  const schemeSummary =
    schemes.length > 0
      ? schemes
          .map((s) => {
            const name = language === 'ta' && s.scheme_name_ta ? s.scheme_name_ta : s.scheme_name;
            const benefits = language === 'ta' && s.benefits_ta ? s.benefits_ta : s.benefits;
            const officialLabel = language === 'ta' ? 'அதிகாரப்பூர்வ தளம்' : 'Official';
            return `- **${name}**: ${benefits} (*${officialLabel}:* ${s.official_source})`;
          })
          .join('\n')
      : '';

  if (language === 'ta') {
    if (isGreeting || isSharingOwnIdea) {
      return {
        answer: `வணக்கம்! நான் **லட்சுமி**, உங்கள் தொழில் வழிகாட்டி. 😊\n\nஉங்கள் சொந்த தொழில் யோசனையை பகிர்வது மிகவும் நல்லது! எனக்கு இந்த 3 விவரங்களை சொல்லுங்கள்:\n\n- **உங்கள் யோசனை என்ன?** (எ.கா: வீட்டு snacks, ஊறுகாய், தையல், மளிகை, டிபன்)\n- **எந்த ஊர் / மாவட்டம்?** (தமிழ்நாடு திட்டங்களை பொருத்த உதவும்)\n- **தோராய முதலீடு எவ்வளவு?** (எ.கா: ₹25,000 அல்லது ₹1 லட்சம்)`,
        tomorrowActions: [
          'உங்கள் தொழில் யோசனையை ஒரு வரியில் இங்கே எழுதுங்கள்.',
          'உங்கள் ஊரில் அந்தப் பொருளுக்கு 5 வாடிக்கையாளர்கள் எவ்வளவு விலை கொடுக்க தயாராக உள்ளனர் என்று கேளுங்கள்.',
          'உத்யம் (udyamregistration.gov.in) இலவச பதிவுக்கு Aadhaar + PAN தயாராக உள்ளதா என பாருங்கள்.',
        ],
        verificationNote:
          'குறிப்பு: இது Offline Preview (மாதிரி வழிகாட்டுதல்). உண்மையான Qwen 2.5 AI உரையாடலுக்கு server/.env-ல் QWEN_API_KEY அல்லது local Ollama சேர்க்கவும்.',
      };
    }

    if (isFoodQuery) {
      return {
        answer: `உங்கள் கேள்வி: **"${message}"**\n\nவீட்டிலிருந்தே உணவு / ஊறுகாய் / snacks தொழில் தொடங்க மிகவும் நல்ல வாய்ப்பு உள்ளது! பாதுகாப்பாக தொடங்க எளிய வழிகள்:\n\n- **சிறிய சோதனை (Pilot Batch)**: முதலில் 1–2 வகைகளை மட்டும் (எ.கா: மாங்காய் ஊறுகாய், பூண்டு ஊறுகாய்) 15–20 சிறிய பாட்டில்கள்/பேக்குகளில் தயாரித்து அக்கம்பக்கம் மற்றும் தெரிந்தவர்களிடம் விற்பனை செய்து சுவை/விலை கருத்து கேளுங்கள்.\n- **விலை & லாப கணக்கு [மதிப்பீடு]**: மூலப்பொருள் + எண்ணெய் + பாட்டில்/பேக்கிங் + எரிவாயு செலவுகளை சேர்த்து, குறைந்தது 30%–40% லாபம் இருக்குமாறு விலை நிர்ணயம் செய்யுங்கள்.\n- **கட்டாய உணவு உரிமம்**: உணவு விற்பனைக்கு **FSSAI Basic Registration** (வருட விற்பனை ₹12 லட்சம் வரை) foscos.fssai.gov.in மூலம் எளிதாக பெறலாம்.\n\n${schemeSummary ? `**பொருந்தக்கூடிய சரிபார்க்கப்பட்ட அரசு திட்டங்கள்:**\n${schemeSummary}` : ''}`,
        tomorrowActions: [
          '250g அல்லது 500g பேக் தயாரிக்க ஆகும் மொத்த செலவையும் [மதிப்பீடு] விற்பனை விலையையும் எழுதுங்கள்.',
          'foscos.fssai.gov.in தளத்தில் FSSAI Basic Registration விவரங்களைப் பாருங்கள்.',
          'udyamregistration.gov.in தளத்தில் இலவச Udyam MSME பதிவு செய்ய Aadhaar + PAN தயார் செய்யுங்கள்.',
        ],
        verificationNote:
          'இது Offline Preview பதில் (உண்மையான RAG திட்டத் தரவுடன்). நேரடி AI பதிலுக்கு server/.env-ல் API key அல்லது local Ollama அமைக்கவும்.',
      };
    }

    return {
      answer: `உங்கள் கேள்வி: **"${message}"**\n\nஒரு முதல் முறை தொழில்முனைவோராக பாதுகாப்பாக தொடங்க எளிய 3 படிகள்:\n\n- **சிறிய சோதனை (Pilot)**: பெரிய கடை வாடகைக்கு முன்பு 10–15 நபர்களுக்கு தயாரித்து விற்பனை செய்து பார்க்கவும்.\n- **விலை & லாப கணக்கு [மதிப்பீடு]**: பொருளின் செலவு + பேக்கிங் + போக்குவரத்து அனைத்தையும் சேர்த்து, குறைந்தது 25%–35% லாபம் இருக்குமாறு விலை வையுங்கள்.\n- **பணப் பாதுகாப்பு [மதிப்பீடு]**: உங்கள் மொத்த பணத்தில் 35% தொகையை முதல் 3 மாத இயக்கச் செலவுக்கு தனியாக வையுங்கள்.\n\n${schemeSummary ? `**பொருந்தக்கூடிய அரசு திட்டங்கள் (சரிபார்க்கப்பட்ட தகவல்):**\n${schemeSummary}` : ''}`,
      tomorrowActions: [
        'உங்கள் பொருளின் 1 யூனிட் தயாரிப்பு செலவையும் விற்பனை விலையையும் ஒரு நோட்டில் எழுதுங்கள்.',
        'அருகிலுள்ள 5 வாடிக்கையாளர்களிடம் மாதிரி கொடுத்து கருத்து மற்றும் முதல் ஆர்டர் கேளுங்கள்.',
        'உத்யம் (udyamregistration.gov.in) அல்லது உணவு தொழில் எனில் FSSAI (foscos.fssai.gov.in) தேவையா என சரிபாருங்கள்.',
      ],
      verificationNote:
        'இது Offline Preview பதில் (உண்மையான RAG திட்டத் தரவுடன்). நேரடி AI பதிலுக்கு server/.env-ல் API key அல்லது local Ollama அமைக்கவும்.',
    };
  }

  if (language === 'te') {
    return {
      answer: `నమస్కారం! మీ ప్రశ్న: **"${message}"**\n\nచిన్న వ్యాపారాన్ని సురక్షితంగా ప్రారంభించడానికి 3 ముఖ్యమైన అడుగులు:\n\n- **చిన్న పైలట్‌తో ప్రారంభించండి**: పెద్ద అద్దె లేదా పరికరాల కంటే ముందు 10–15 మంది కస్టమర్లతో డిమాండ్ పరీక్షించండి.\n- **ధర & లాభం [అంచనా]**: ముడిసరుకు + ప్యాకింగ్ + డెలివరీ ఖర్చులు కలిపి 25%–35% మార్జిన్ ఉండేలా ధర నిర్ణయించండి.\n- **రిజిస్ట్రేషన్**: udyamregistration.gov.in లో ఉచిత Udyam నమోదు (ఆహార వ్యాపారానికి FSSAI) చేసుకోండి.\n\n${schemeSummary ? `**సరిపోయే ప్రభుత్వ పథకాలు:**\n${schemeSummary}` : ''}`,
      tomorrowActions: [
        'ఒక యూనిట్ తయారీ ఖర్చు మరియు అమ్మకపు ధరను నోట్ చేసుకోండి.',
        'దగ్గరలోని 5 మంది కస్టమర్ల నుండి ఫీడ్‌బ్యాక్ మరియు మొదటి ఆర్డర్లు తీసుకోండి.',
        'udyamregistration.gov.in లేదా foscos.fssai.gov.in వివరాలు పరిశీలించండి.',
      ],
      verificationNote:
        'ఇది Offline Preview సమాధానం (సరిచూసిన RAG పథకాల డేటాతో). లైవ్ AI కోసం server/.env లో API కీ జోడించండి.',
    };
  }

  if (language === 'kn') {
    return {
      answer: `ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಪ್ರಶ್ನೆ: **"${message}"**\n\nಸಣ್ಣ ವ್ಯಾಪಾರವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಪ್ರಾರಂಭಿಸಲು 3 ಪ್ರಮುಖ ಹಂತಗಳು:\n\n- **ಸಣ್ಣ ಪರೀಕ್ಷೆಯಿಂದ ಆರಂಭಿಸಿ**: ದೊಡ್ಡ ಬಾಡಿಗೆ ಅಥವಾ ಯಂತ್ರಗಳ ಮುನ್ನ 10–15 ಸ್ಥಳೀಯ ಗ್ರಾಹಕರಿಗೆ ಮಾರಾಟ ಮಾಡಿ ಪ್ರತಿಕ್ರಿಯೆ ಪಡೆಯಿರಿ.\n- **ಬೆಲೆ & ಲಾಭ [ಅಂದಾಜು]**: ಕಚ್ಚಾ ವಸ್ತು + ಪ್ಯಾಕಿಂಗ್ + ಸಾರಿಗೆ ವೆಚ್ಚ ಸೇರಿಸಿ ಕನಿಷ್ಠ 25%–35% ಲಾಭಾಂಶ ಇರುವಂತೆ ಬೆಲೆ ನಿಗದಿಪಡಿಸಿ.\n- **ನೋಂದಣಿ**: udyamregistration.gov.in ನಲ್ಲಿ ಉಚಿತ Udyam ನೋಂದಣಿ (ಆಹಾರ ವ್ಯಾಪಾರವಾದರೆ FSSAI) ಪರಿಶೀಲಿಸಿ.\n\n${schemeSummary ? `**ಸೂಕ್ತ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು:**\n${schemeSummary}` : ''}`,
      tomorrowActions: [
        'ಒಂದು ಯೂನಿಟ್ ತಯಾರಿಕಾ ವೆಚ್ಚ ಮತ್ತು ಮಾರಾಟ ಬೆಲೆಯನ್ನು ಬರೆದಿಟ್ಟುಕೊಳ್ಳಿ.',
        'ಹತ್ತಿರದ 5 ಗ್ರಾಹಕರಿಂದ ಮಾದರಿ ಅಭಿಪ್ರಾಯ ಮತ್ತು ಮೊದಲ ಆರ್ಡರ್ ಪಡೆಯಿರಿ.',
        'udyamregistration.gov.in ಅಥವಾ foscos.fssai.gov.in ನಿಯಮಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
      ],
      verificationNote:
        'ಇದು Offline Preview ಉತ್ತರ (ಪರಿಶೀಲಿಸಿದ RAG ಯೋಜನೆಗಳೊಂದಿಗೆ). ಲೈವ್ AI ಗಾಗಿ server/.env ನಲ್ಲಿ API ಕೀ ಸೇರಿಸಿ.',
    };
  }

  if (isGreeting || isSharingOwnIdea) {
    return {
      answer: `${
        isSharingOwnIdea
          ? `Wonderful — I would love to hear your own business idea!`
          : `Vanakkam! I am **Lakshmi**, your Udyora entrepreneur assistant.`
      }\n\nPlease tell me in Tamil, Tanglish, or English:\n- **What is your business idea?** (what you want to make or sell)\n- **Your town/district** (so I can match Tamil Nadu schemes like NEEDS or UYEGP)\n- **Your rough starting budget** (e.g., ₹25,000 or ₹2,00,000)\n\nOnce you share those 3 details, you can also run the **Idea Pressure Test** tab for cost, selling price, profit margin, and break-even numbers.`,
      tomorrowActions: [
        'Reply with your business idea, town, and budget in one short message.',
        'Open the "Idea Pressure Test" tab to calculate cost per product, selling price, and profit margin.',
        'Check free Udyam MSME registration requirements at udyamregistration.gov.in.',
      ],
      verificationNote:
        'Offline Preview active (This is a sample guide because no live Qwen 2.5 / Sarvam API key or local Ollama is connected yet).',
    };
  }

  return {
    answer: `Great question about **"${message}"**. Here is a practical starter roadmap:\n\n- **Test small before spending big**: Serve your first 10–15 local customers from home or pre-orders before paying shop rent or buying expensive equipment.\n- **Price for real profit [Estimate]**: Add raw material + packaging + gas/electricity + delivery cost per unit, then target a healthy margin rather than matching the cheapest shop.\n- **Protect working capital [Estimate]**: Keep ~35% of your starting budget aside for the first 2–3 months of running expenses.\n\n${schemeSummary ? `**Verified Government Schemes Matched for Your Query:**\n${schemeSummary}` : ''}`,
    tomorrowActions: [
      'Write down the exact cost of making 10 units and decide your selling price.',
      'Speak to 5 potential buyers in your neighbourhood and ask for paid trial orders.',
      'Use the TN & Central Schemes tab to check Udyam, FSSAI, MUDRA, or UYEGP eligibility.',
    ],
    verificationNote:
      'Offline Preview response (grounded in verified local scheme RAG). Add QWEN_API_KEY / SARVAM_API_KEY in server/.env or run local Ollama qwen2.5:7b for live AI.',
  };
}

export function buildPreviewIdeaAnalysis({ payload }) {
  const budget = Number(String(payload?.budget || '').replace(/[^0-9.]/g, '')) || 50000;
  const costPerUnit = 45;
  const sellingPrice = 75;
  const profit = sellingPrice - costPerUnit;
  return {
    business_name: payload?.businessName || payload?.idea?.slice(0, 36) || 'Starter Micro Venture',
    idea_summary: `[Offline Preview] ${payload?.idea || 'Small business venture'} in ${payload?.location || 'Tamil Nadu'}. Add a live LLM key or local Ollama for custom AI unit-economics modeling.`,
    target_customers: [
      payload?.targetCustomers || 'Local neighbourhood families and repeat buyers',
      'Nearby retail shops / small offices',
    ],
    potential_demand:
      'Demand depends on daily convenience, taste/quality consistency, and repeat local trust. Test with 10–15 paid orders before scaling.',
    competitor_research:
      'Direct competitors include nearby local shops and home sellers; differentiate with cleaner packaging, freshness, and WhatsApp ordering.',
    estimated_investment: budget,
    cost_per_product: costPerUnit,
    selling_price: sellingPrice,
    profit_per_product: profit,
    profit_margin: Math.round((profit / sellingPrice) * 1000) / 10,
    break_even_estimate: `[Estimate] ~${Math.max(100, Math.round((budget * 0.35) / profit))} units over initial launch months`,
    risks: [
      'Spending too much on setup before proving repeat customer demand',
      'Cash locked in credit sales or slow-moving stock',
      'Missing mandatory food (FSSAI) or local trade registration',
    ],
    recommendations: [
      'Start with 2–3 core products only for the first 30 days',
      'Collect advance or same-day UPI payments to protect cash flow',
    ],
    assumptions_note:
      'Offline Preview uses illustrative [Estimate] unit numbers because no live Qwen/Sarvam API key or local Ollama is connected.',
    tomorrow_actions: [
      'Get real local raw-material quotes to replace the illustrative cost per product.',
      'Test sell 10 sample packs to neighbours/colleagues for honest price feedback.',
      'Check free Udyam registration at udyamregistration.gov.in.',
    ],
  };
}

export function buildPreviewBusinessPlan({ payload }) {
  const name = payload?.businessName || payload?.idea || 'Starter Venture';
  return {
    title: `${name} — One-Page Plan (Offline Preview)`,
    business_overview: `[Offline Preview] ${name} aims to serve ${payload?.location || 'local customers'} with reliable quality and affordable pricing.`,
    products_and_services: `Core offer: ${payload?.idea || 'Primary products/services'}. Pricing: ${payload?.pricingModel || 'Entry trial pack + repeat family pack [Estimate]'}.`,
    target_market: payload?.targetCustomers || `Local households and nearby buyers in ${payload?.location || 'your town'}.`,
    marketing_approach: '1. WhatsApp Business catalogue\n2. Google Business Profile\n3. Neighbourhood sampling & referral bundles.',
    investment_plan: `[Estimate] Based on budget ${payload?.budget || '₹50,000'}: ~40% basic tools, ~25% initial raw materials, ~35% working capital buffer.`,
    estimated_expenses: '[Estimate] Monthly raw materials, packaging, utilities, transport, and local marketing.',
    revenue_assumptions: '[Estimate] Focus first 60 days on break-even via repeat local buyers rather than high-cost ads.',
    growth_strategy: 'Month 1: Validate with 25 buyers • Month 3: Register Udyam/FSSAI • Month 6: Explore MUDRA/UYEGP expansion.',
    loan_application_draft: `[Offline Preview Draft] Requesting micro-enterprise support for ${name} in ${payload?.location || 'Tamil Nadu'} covering essential equipment and working capital. Replace with actual vendor quotes before submitting to a bank/DIC.`,
    assumptions_note:
      'Offline Preview sample plan — connect QWEN_API_KEY, SARVAM_API_KEY, or local Ollama for live tailored drafting.',
    tomorrow_actions: [
      'Collect 2 written supplier quotes for your required tools/ingredients.',
      'List all monthly fixed costs on one page.',
      'Review Udyam and scheme eligibility in the TN & Central Schemes tab.',
    ],
  };
}

export function buildPreviewChecklist({ payload }) {
  const isFood = /snack|food|tiffin|bakery|pickle|milk|tea|hotel|kitchen/i.test(
    `${payload?.idea || ''} ${payload?.category || ''}`
  );
  return {
    tasks: [
      {
        task: 'Decide a simple, memorable business name',
        description: 'Pick a clear name customers in your town can easily spell and remember.',
        where_to_do: 'Check name availability locally and on Google Maps',
        documents_required: [],
        official_link: '',
        status: 'pending',
      },
      {
        task: 'Estimate startup cost & 3-month working capital',
        description: 'List essential tools, raw material cost per unit, and keep 35% cash buffer.',
        where_to_do: 'Local market supplier quotes',
        documents_required: ['Supplier price quotes'],
        official_link: '',
        status: 'pending',
      },
      {
        task: 'Complete free Udyam MSME Registration',
        description: 'Register as a Micro Enterprise for zero fee on the official portal.',
        where_to_do: 'Online via Udyam official portal (avoid paid agents)',
        documents_required: ['Aadhaar (mobile linked)', 'PAN', 'Bank account & IFSC'],
        official_link: 'https://udyamregistration.gov.in/',
        status: 'pending',
      },
      ...(isFood
        ? [
            {
              task: 'Apply for FSSAI Basic Food Registration',
              description: 'Mandatory for homemade snacks, tiffin, bakery, or packaged food.',
              where_to_do: 'FoSCoS FSSAI portal',
              documents_required: ['Aadhaar/PAN', 'Photo', 'Kitchen address proof'],
              official_link: 'https://foscos.fssai.gov.in/',
              status: 'pending',
            },
          ]
        : []),
      {
        task: 'Check suitable loan / subsidy scheme (MUDRA / UYEGP / NEEDS / PMEGP)',
        description: 'Compare collateral-free bank loans and Tamil Nadu DIC subsidies.',
        where_to_do: 'JanSamarth / TN MSME portal / District Industries Centre (DIC)',
        documents_required: ['Udyam Certificate', 'KYC', 'Project Report', 'Bank statement'],
        official_link: 'https://www.msmeonline.tn.gov.in/',
        status: 'pending',
      },
    ],
  };
}
