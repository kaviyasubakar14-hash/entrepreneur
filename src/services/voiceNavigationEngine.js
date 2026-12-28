// Independent Voice Navigation Intent & Context Engine for Founder's Edge (Udyora).
// Completely separate from Lakshmi AI Assistant and AI Guidance chat history.

export const VOICE_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', locale: 'en-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', locale: 'ta-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', locale: 'te-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', locale: 'kn-IN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', locale: 'hi-IN' },
];

export const VOICE_HUD_COPY = {
  en: {
    title: 'Voice Navigator',
    idleHint: 'Tap mic & say a command',
    listening: 'Listening… Speak now',
    processing: 'Understanding command…',
    speaking: 'Navigating…',
    error: 'Voice unavailable',
    stopListening: 'Stop listening',
    stopSpeaking: 'Stop audio',
    micDenied: 'Microphone permission denied. Allow mic access or type a short command below.',
    micNotFound: 'No microphone found on this device.',
    micUnsupported: 'Browser speech recognition is unavailable here. Use the quick command bar.',
    noSpeech: 'No speech detected. Tap the mic and try again.',
    typePlaceholder: 'Type navigation command…',
    authRequired: 'Please sign in first to access {target}. Taking you to login.',
    accessDenied: 'Access restricted: {target} is only available to {roles} accounts.',
    wentBack: 'Going back to the previous page.',
    cannotGoBack: 'You are already at your workspace home.',
    langSwitched: 'Language changed to {langName}.',
    navigatingTo: 'Opening {target}.',
    alreadyHere: 'You are already on {target}.',
    unknownCommand: 'Command not recognized. Try "Open compliance", "Open inventory", or "Change language to Tamil".',
    contextSummary: 'You are on {page}. Role: {role}. Domain: {domain}.',
  },
  ta: {
    title: 'குரல் வழிசெலுத்தி',
    idleHint: 'மைக்கைத் தட்டி கட்டளை சொல்லுங்கள்',
    listening: 'கேட்கிறேன்… பேசுங்கள்',
    processing: 'கட்டளையைப் புரிந்துகொள்கிறேன்…',
    speaking: 'திறக்கிறேன்…',
    error: 'குரல் பிழை',
    stopListening: 'கேட்பதை நிறுத்து',
    stopSpeaking: 'ஒலியை நிறுத்து',
    micDenied: 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவியில் அனுமதிக்கவும் அல்லது கீழே தட்டச்சு செய்யவும்.',
    micNotFound: 'இந்த சாதனத்தில் மைக்ரோஃபோன் இல்லை.',
    micUnsupported: 'இந்த உலாவியில் குரல் அங்கீகாரம் இல்லை. கீழே கட்டளையைத் தட்டச்சு செய்யவும்.',
    noSpeech: 'பேச்சு கேட்கவில்லை. மீண்டும் முயற்சிக்கவும்.',
    typePlaceholder: 'வழிசெலுத்தல் கட்டளை…',
    authRequired: '{target} திறக்க முதலில் உள்நுழையவும். உள்நுழைவு பக்கத்திற்கு செல்கிறது.',
    accessDenied: 'அனுமதி இல்லை: {target} என்பது {roles} கணக்குகளுக்கு மட்டுமே.',
    wentBack: 'முந்தைய பக்கத்திற்குச் செல்கிறது.',
    cannotGoBack: 'நீங்கள் ஏற்கனவே முகப்புப் பக்கத்தில் உள்ளீர்கள்.',
    langSwitched: 'மொழி {langName} ஆக மாற்றப்பட்டது.',
    navigatingTo: '{target} திறக்கப்படுகிறது.',
    alreadyHere: 'நீங்கள் ஏற்கனவே {target} பக்கத்தில் உள்ளீர்கள்.',
    unknownCommand: 'கட்டளை புரியவில்லை. "Open compliance" அல்லது "தமிழ் மொழிக்கு மாற்று" என முயற்சிக்கவும்.',
    contextSummary: 'தற்போதைய பக்கம்: {page}. பங்கு: {role}. துறை: {domain}.',
  },
  te: {
    title: 'వాయిస్ నావిగేటర్',
    idleHint: 'మైక్ నొక్కి కమాండ్ చెప్పండి',
    listening: 'వింటున్నాను… మాట్లాడండి',
    processing: 'కమాండ్ అర్థం చేసుకుంటున్నాను…',
    speaking: 'తెరుస్తున్నాను…',
    error: 'వాయిస్ లోపం',
    stopListening: 'వినడం ఆపు',
    stopSpeaking: 'ఆడియో ఆపు',
    micDenied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి అనుమతించండి లేదా క్రింద టైప్ చేయండి.',
    micNotFound: 'ఈ పరికరంలో మైక్రోఫోన్ కనుగొనబడలేదు.',
    micUnsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు. క్రింద టైప్ చేయండి.',
    noSpeech: 'మాట వినిపించలేదు. మళ్లీ ప్రయత్నించండి.',
    typePlaceholder: 'నావిగేషన్ కమాండ్…',
    authRequired: '{target} చూడటానికి ముందుగా సైన్ ఇన్ చేయండి. లాగిన్ పేజీకి వెళ్తున్నాము.',
    accessDenied: 'అనుమతి లేదు: {target} కేవలం {roles} ఖాతాలకు మాత్రమే అందుబాటులో ఉంది.',
    wentBack: 'మునుపటి పేజీకి వెళ్తున్నాము.',
    cannotGoBack: 'మీరు ఇప్పటికే హోమ్ పేజీలో ఉన్నారు.',
    langSwitched: 'భాష {langName} కి మార్చబడింది.',
    navigatingTo: '{target} తెరుస్తున్నాము.',
    alreadyHere: 'మీరు ఇప్పటికే {target} లో ఉన్నారు.',
    unknownCommand: 'కమాండ్ అర్థం కాలేదు. "Open compliance" లేదా "Open inventory" ప్రయత్నించండి.',
    contextSummary: 'మీరు {page} లో ఉన్నారు. పాత్ర: {role}. డొమైన్: {domain}.',
  },
  kn: {
    title: 'ಧ್ವನಿ ನ್ಯಾವಿಗೇಟರ್',
    idleHint: 'ಮೈಕ್ ಒತ್ತಿ ಆದೇಶ ನೀಡಿ',
    listening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ… ಮಾತನಾಡಿ',
    processing: 'ಆದೇಶವನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಿದೆ…',
    speaking: 'ತೆರೆಯುತ್ತಿದೆ…',
    error: 'ಧ್ವನಿ ದೋಷ',
    stopListening: 'ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
    stopSpeaking: 'ಆಡಿಯೋ ನಿಲ್ಲಿಸಿ',
    micDenied: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಅನುಮತಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    micNotFound: 'ಈ ಸಾಧನದಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಕಂಡುಬಂದಿಲ್ಲ.',
    micUnsupported: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    noSpeech: 'ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    typePlaceholder: 'ನ್ಯಾವಿಗೇಷನ್ ಆದೇಶ…',
    authRequired: '{target} ತೆರೆಯಲು ಮೊದಲು ಸೈನ್ ಇನ್ ಮಾಡಿ. ಲಾಗಿನ್ ಪುಟಕ್ಕೆ ಹೋಗುತ್ತಿದೆ.',
    accessDenied: 'ಪ್ರವೇಶ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ: {target} ಕೇವಲ {roles} ಖಾತೆಗಳಿಗೆ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
    wentBack: 'ಹಿಂದಿನ ಪುಟಕ್ಕೆ ಹೋಗುತ್ತಿದೆ.',
    cannotGoBack: 'ನೀವು ಈಗಾಗಲೇ ಮುಖಪುಟದಲ್ಲಿದ್ದೀರಿ.',
    langSwitched: 'ಭಾಷೆಯನ್ನು {langName} ಗೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.',
    navigatingTo: '{target} ತೆರೆಯುತ್ತಿದೆ.',
    alreadyHere: 'ನೀವು ಈಗಾಗಲೇ {target} ನಲ್ಲಿದ್ದೀರಿ.',
    unknownCommand: 'ಆದೇಶ ತಿಳಿಯಲಿಲ್ಲ. "Open compliance" ಅಥವಾ "Open inventory" ಪ್ರಯತ್ನಿಸಿ.',
    contextSummary: 'ನೀವು {page} ನಲ್ಲಿದ್ದೀರಿ. ಪಾತ್ರ: {role}. ವಲಯ: {domain}.',
  },
  hi: {
    title: 'वॉयस नेविगेटर',
    idleHint: 'माइक दबाकर कमांड बोलें',
    listening: 'सुन रहा हूँ… बोलिए',
    processing: 'कमांड समझ रहा हूँ…',
    speaking: 'खोल रहा हूँ…',
    error: 'वॉयस त्रुटि',
    stopListening: 'सुनना बंद करें',
    stopSpeaking: 'ऑडियो रोकें',
    micDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया अनुमति दें या नीचे टाइप करें।',
    micNotFound: 'इस डिवाइस पर माइक्रोफ़ोन नहीं मिला।',
    micUnsupported: 'इस ब्राउज़र में वॉयस पहचान उपलब्ध नहीं है। नीचे कमांड टाइप करें।',
    noSpeech: 'कोई आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें।',
    typePlaceholder: 'नेविगेशन कमांड लिखें…',
    authRequired: '{target} खोलने के लिए पहले साइन इन करें। लॉगिन पेज पर जा रहे हैं।',
    accessDenied: 'अनुमति सीमित है: {target} केवल {roles} खातों के लिए उपलब्ध है।',
    wentBack: 'पिछले पेज पर वापस जा रहे हैं।',
    cannotGoBack: 'आप पहले से ही होम पेज पर हैं।',
    langSwitched: 'भाषा बदलकर {langName} कर दी गई है।',
    navigatingTo: '{target} खोल रहे हैं।',
    alreadyHere: 'आप पहले से ही {target} पर हैं।',
    unknownCommand: 'कमांड समझ नहीं आया। "Open compliance", "Open inventory" या "भाषा हिंदी करें" आज़माएँ।',
    contextSummary: 'आप {page} पर हैं। भूमिका: {role}। डोमेन: {domain}।',
  },
};

export function formatCopy(template, params = {}) {
  return Object.entries(params).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v ?? '')),
    String(template || '')
  );
}

export function getSpeechLocaleForCode(code) {
  return VOICE_LANGUAGES.find((l) => l.code === code)?.locale || 'en-IN';
}

// Route Registry matching App.jsx, FounderDashboard.jsx, AiRoutes.jsx, and NetworkModule
export const NAVIGATION_ROUTES = [
  {
    id: 'compliance_pending',
    path: '/founder-hub/compliance?status=pending',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Pending Compliance Documents',
      ta: 'நிலுவையில் உள்ள ஆவணங்கள்',
      te: 'పెండింగ్ కంప్లయన్స్ డాక్యुమెంట్లు',
      kn: 'ಬಾಕಿ ಇರುವ ಅನುಸರಣೆ ದಾಖಲೆಗಳು',
      hi: 'लंबित अनुपालन दस्तावेज़',
    },
    patterns: [
      'pending doc',
      'pending compliance',
      'my pending',
      'missing doc',
      'expiring doc',
      'நிலுவை',
      'பாக்கி ஆவண',
      'పెండింగ్ డాక్యుమెం',
      'పెండింగ్ పత్ర',
      'ಬಾಕಿ ದಾಖಲೆ',
      'ಪೆಂಡಿಂಗ್',
      'लंबित दस्तावेज',
      'पेंडिंग डॉक्यूमेंट',
      'बाकी कागज',
    ],
  },
  {
    id: 'compliance',
    path: '/founder-hub/compliance',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Compliance Centre',
      ta: 'இணக்க மையம் (Compliance)',
      te: 'కంప్లయన్స్ కేంద్రం',
      kn: 'ಅನುಸರಣೆ ಕೇಂದ್ರ',
      hi: 'अनुपालन केंद्र (Compliance)',
    },
    patterns: [
      'compliance',
      'licence',
      'license',
      'registration checklist',
      'fssai',
      'உரிமம்',
      'இணக்கம்',
      'பதிவு',
      'కంప్లయన్స్',
      'నిబంధన',
      'లైసెన్స్',
      'ಅನುಸರಣೆ',
      'ನಿಯಮ',
      'ಪರವಾನಗಿ',
      'अनुपालन',
      'कम्प्लायंस',
      'लाइसेंस',
    ],
  },
  {
    id: 'analytics',
    path: '/founder-hub/analytics',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Financial Reports & Profit Analytics',
      ta: 'நிதி அறிக்கைகள் & லாப பகுப்பாய்வு',
      te: 'ఆర్థిక నివేదికలు & లాభ విశ్లేషణ',
      kn: 'ಹಣಕಾಸು ವರದಿಗಳು ಮತ್ತು ಲಾಭ ವಿಶ್ಲೇಷಣೆ',
      hi: 'वित्तीय रिपोर्ट और लाभ विश्लेषण',
    },
    patterns: [
      'financial report',
      'finance report',
      'profit analytics',
      'profit report',
      'analytics',
      'revenue report',
      'நிதி அறிக்கை',
      'லாப',
      'ఆర్థిక నివేదిక',
      'లాభ',
      'ಹಣಕಾಸು ವರದಿ',
      'ಲಾಭ',
      'वित्तीय रिपोर्ट',
      'लाभ विश्लेषण',
      'मुनाफा',
    ],
  },
  {
    id: 'inventory',
    path: '/founder-hub/inventory',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Inventory Management',
      ta: 'சரக்கு மேலாண்மை',
      te: 'ఇన్వెంటరీ నిర్వహణ',
      kn: 'ದಾಸ್ತಾನು ನಿರ್ವಹಣೆ',
      hi: 'इन्वेंटरी प्रबंधन',
    },
    patterns: [
      'inventory',
      'products',
      'stock list',
      'சரக்கு',
      'இருப்பு',
      'ఇన్వెంటరీ',
      'స్టాక్',
      'ದಾಸ್ತಾನು',
      'ಇನ್ವೆಂಟರಿ',
      'इन्वेंटरी',
      'स्टॉक',
      'सामान',
    ],
  },
  {
    id: 'stock_movement',
    path: '/founder-hub/stock',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Stock Movement',
      ta: 'சரக்கு இயக்கம்',
      te: 'స్టాక్ కదలిక',
      kn: 'ಸ್ಟಾಕ್ ಚಲನೆ',
      hi: 'स्टॉक मूवमेंट',
    },
    patterns: ['stock movement', 'restock', 'சரக்கு இயக்கம்', 'స్టాక్ కదలిక', 'ಸ್ಟಾಕ್ ಚಲನೆ', 'स्टॉक मूवमेंट'],
  },
  {
    id: 'sales',
    path: '/founder-hub/sales',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Sales Management',
      ta: 'விற்பனை மேலாண்மை',
      te: 'అమ్మకాల నిర్వహణ',
      kn: 'ಮಾರಾಟ ನಿರ್ವಹಣೆ',
      hi: 'बिक्री प्रबंधन',
    },
    patterns: ['sales', 'விற்பனை', 'అమ్మకాలు', 'ಮಾರಾಟ', 'बिक्री', 'सेल'],
  },
  {
    id: 'expenses',
    path: '/founder-hub/expenses',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Expense Management',
      ta: 'செலவுகள் மேலாண்மை',
      te: 'ఖర్చుల నిర్వహణ',
      kn: 'ಖರ್ಚುಗಳ ನಿರ್ವಹಣೆ',
      hi: 'खर्च प्रबंधन',
    },
    patterns: ['expense', 'spending', 'செலவு', 'ఖర్చు', 'ಖರ್ಚು', 'खर्च'],
  },
  {
    id: 'customers',
    path: '/founder-hub/customers',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Customer Records',
      ta: 'வாடிக்கையாளர்கள்',
      te: 'కస్టమర్లు',
      kn: 'ಗ್ರಾಹಕರು',
      hi: 'ग्राहक रिकॉर्ड',
    },
    patterns: ['customer', 'clients', 'வாடிக்கையாளர்', 'కస్టమర్', 'ಗ್ರಾಹಕ', 'ग्राहक'],
  },
  {
    id: 'business_profile',
    path: '/founder-hub/business',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Business Profile',
      ta: 'வணிக விவரம்',
      te: 'వ్యాపార ప్రొఫైల్',
      kn: 'ವ್ಯಾಪಾರ ಪ್ರೊಫೈಲ್',
      hi: 'व्यवसाय प्रोफ़ाइल',
    },
    patterns: ['business profile', 'my business', 'company profile', 'வணிக விவரம்', 'వ్యాపార ప్రొఫైల్', 'ವ್ಯಾಪಾರ ಪ್ರೊಫೈಲ್', 'व्यवसाय प्रोफ़ाइल'],
  },
  {
    id: 'funding',
    path: '/founder-hub/funding',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Government Schemes & Loans',
      ta: 'அரசு திட்டங்கள் & கடன்கள்',
      te: 'ప్రభుత్వ పథకాలు & రుణాలు',
      kn: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು ಮತ್ತು ಸಾಲಗಳು',
      hi: 'सरकारी योजनाएँ और ऋण',
    },
    patterns: ['scheme', 'loan', 'funding', 'mudra', 'pmegp', 'கடன்', 'அரசு திட்ட', 'పథకం', 'రుణ', 'ಯೋಜನೆ', 'ಸಾಲ', 'योजना', 'लोन', 'फंडिंग'],
  },
  {
    id: 'mentor_bookings',
    path: '/mentor/bookings',
    requiresAuth: true,
    allowedRoles: ['founder', 'mentor', 'admin'],
    labels: {
      en: 'Mentor Bookings',
      ta: 'வழிகாட்டி முன்பதிவுகள்',
      te: 'మెంటార్ బుకింగ్‌లు',
      kn: 'ಮಾರ್ಗದರ್ಶಕ ಬುಕಿಂಗ್‌ಗಳು',
      hi: 'मेंटर बुकिंग',
    },
    patterns: ['mentor booking', 'my bookings', 'session booking', 'mentorship request'],
  },
  {
    id: 'mentor_mentees',
    path: '/mentor/mentees',
    requiresAuth: true,
    allowedRoles: ['mentor', 'admin'],
    labels: {
      en: 'Startup Progress & Guidance',
      ta: 'ஸ்டார்ட்அப் முன்னேற்றம்',
      te: 'స్టార్టప్ పురోగతి',
      kn: 'ಸ್ಟಾರ್ಟಪ್ ಪ್ರಗತಿ',
      hi: 'स्टार्टअप प्रगति',
    },
    patterns: ['startup progress', 'mentees', 'guidance history', 'assigned founders'],
  },
  {
    id: 'mentor_earnings',
    path: '/mentor/earnings',
    requiresAuth: true,
    allowedRoles: ['mentor', 'admin'],
    labels: {
      en: 'Mentor Earnings',
      ta: 'வழிகாட்டி வருமானம்',
      te: 'మెంటార్ ఆదాయం',
      kn: 'ಮಾರ್ಗದರ್ಶಕ ಗಳಿಕೆ',
      hi: 'मेंटर कमाई',
    },
    patterns: ['mentor earnings', 'my earnings'],
  },
  {
    id: 'mentor_profile',
    path: '/mentor/profile',
    requiresAuth: true,
    allowedRoles: ['mentor', 'admin'],
    labels: {
      en: 'Mentor Profile Settings',
      ta: 'வழிகாட்டி சுயவிவரம்',
      te: 'మెంటార్ ప్రొఫైల్',
      kn: 'ಮಾರ್ಗದರ್ಶಕ ಪ್ರೊಫೈಲ್',
      hi: 'मेंटर प्रोफ़ाइल',
    },
    patterns: ['mentor profile', 'my mentor profile', 'mentor availability'],
  },
  {
    id: 'mentor_hub',
    path: '/mentor-hub',
    requiresAuth: true,
    allowedRoles: ['mentor', 'admin'],
    labels: {
      en: 'Mentor Hub',
      ta: 'வழிகாட்டி மையம்',
      te: 'మెంటార్ హబ్',
      kn: 'ಮಾರ್ಗದರ್ಶಕರ ಕೇಂದ್ರ',
      hi: 'मेंटर हब',
    },
    patterns: ['mentor hub', 'mentor dashboard'],
  },
  {
    id: 'mentor_connect',
    path: '/mentor/discover',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Mentor Connect',
      ta: 'வழிகாட்டி இணைப்பு',
      te: 'మెంటార్ కనెక్ట్',
      kn: 'ಮೆಂಟರ್ ಕನೆಕ್ಟ್',
      hi: 'मेंटर कनेक्ट',
    },
    patterns: [
      'mentor connect',
      'mentors',
      'mentor',
      'வழிகாட்டி',
      'மென்டர்',
      'మెంటార్',
      'మార్గదర్శి',
      'ಮೆಂಟರ್',
      'ಮಾರ್ಗದರ್ಶಕ',
      'मेंटर',
    ],
  },
  {
    id: 'distributor_discover_founders',
    path: '/distributor/founders',
    requiresAuth: true,
    allowedRoles: ['distributor', 'admin'],
    labels: {
      en: 'Discover Founders & Wholesale Products',
      ta: 'நிறுவனர்களைக் கண்டறி',
      te: 'ఫౌండర్లను కనుగొనండి',
      kn: 'ಸ್ಥಾಪಕರನ್ನು ಹುಡುಕಿ',
      hi: 'फाउंडर्स और उत्पाद खोजें',
    },
    patterns: ['discover founders', 'founder products', 'buy from founders', 'browse founders'],
  },
  {
    id: 'distributor_catalogue',
    path: '/distributor/catalogue',
    requiresAuth: true,
    allowedRoles: ['distributor', 'admin'],
    labels: {
      en: 'Distributor Product Catalogue',
      ta: 'தயாரிப்பு பட்டியல்',
      te: 'ఉత్పత్తుల కేటలాగ్',
      kn: 'ಉತ್ಪನ್ನ ಕ್ಯಾಟಲಾಗ್',
      hi: 'उत्पाद कैटलॉग',
    },
    patterns: ['catalogue', 'catalog', 'product catalogue'],
  },
  {
    id: 'distributor_orders',
    path: '/distributor/orders',
    requiresAuth: true,
    allowedRoles: ['founder', 'distributor', 'admin'],
    labels: {
      en: 'Distributor Orders',
      ta: 'விநியோகஸ்தர் ஆர்டர்கள்',
      te: 'డిస్ట్రిబ్యూటర్ ఆర్డర్లు',
      kn: 'ವಿತರಕರ ಆರ್ಡರ್‌ಗಳು',
      hi: 'डिस्ट्रीब्यूटर ऑर्डर',
    },
    patterns: ['distributor order', 'supply order', 'orders & enquiries'],
  },
  {
    id: 'distributor_profile',
    path: '/distributor/profile',
    requiresAuth: true,
    allowedRoles: ['distributor', 'admin'],
    labels: {
      en: 'Distributor Profile Settings',
      ta: 'விநியோகஸ்தர் சுயவிவரம்',
      te: 'డిస్ట్రిబ్యూటర్ ప్రొఫైల్',
      kn: 'ವಿತರಕರ ಪ್ರೊಫೈಲ್',
      hi: 'डिस्ट्रीब्यूटर प्रोफ़ाइल',
    },
    patterns: ['distributor profile', 'my distributor profile', 'company profile'],
  },
  {
    id: 'distributor_hub_self',
    path: '/distributor-hub',
    requiresAuth: true,
    allowedRoles: ['distributor', 'admin'],
    labels: {
      en: 'Distributor Hub',
      ta: 'விநியோகஸ்தர் மையம்',
      te: 'డిస్ట్రిబ్యూటర్ హబ్',
      kn: 'ವಿತರಕರ ಕೇಂದ್ರ',
      hi: 'डिस्ट्रीब्यूटर हब',
    },
    patterns: ['distributor hub', 'distributor dashboard'],
  },
  {
    id: 'distributor_discover',
    path: '/distributor/discover',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Distributor Connect',
      ta: 'விநியோகஸ்தர் இணைப்பு',
      te: 'డిస్ట్రిబ్యూటర్ కనెక్ట్',
      kn: 'ವಿತರಕರ ಸಂಪರ್ಕ',
      hi: 'डिस्ट्रीब्यूटर कनेक्ट',
    },
    patterns: ['distributor', 'distribution', 'விநியோகஸ்தர்', 'డిస్ట్రిబ్యూటర్', 'ವಿತರಕ', 'डिस्ट्रीब्यूटर'],
  },
  {
    id: 'ai_guidance',
    path: '/ai-guidance/chat',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'AI Guidance (Lakshmi)',
      ta: 'AI வழிகாட்டல் (லட்சுமி)',
      te: 'AI మార్గదర్శకత్వం',
      kn: 'AI ಮಾರ್ಗದರ್ಶನ',
      hi: 'AI मार्गदर्शन (लक्ष्मी)',
    },
    patterns: ['ai guidance', 'lakshmi', 'idea analysis', 'business plan', 'லட்சுமி', 'ai வழிகாட்டல்', 'लक्ष्मी'],
  },
  {
    id: 'admin',
    path: '/admin',
    requiresAuth: true,
    allowedRoles: ['admin'],
    labels: {
      en: 'Admin Console',
      ta: 'நிர்வாகப் பலகம்',
      te: 'అడ్మిన్ కన్సోల్',
      kn: 'ಆಡಳಿತ ಕನ್ಸೋಲ್',
      hi: 'एडमिन कंसोल',
    },
    patterns: ['admin', 'verification queue', 'நிர்வாக', 'అడ్మిన్', 'ಆಡಳಿತ', 'एडमिन'],
  },
  {
    id: 'profile',
    path: '/profile',
    requiresAuth: true,
    allowedRoles: null,
    labels: {
      en: 'User Profile',
      ta: 'சுயவிவரம்',
      te: 'ప్రొఫైల్',
      kn: 'ಪ್ರೊಫೈಲ್',
      hi: 'प्रोफ़ाइल',
    },
    patterns: ['profile', 'my account', 'சுயவிவரம்', 'ప్రొఫైల్', 'ಪ್ರೊಫೈಲ್', 'प्रोफ़ाइल', 'प्रोफाइल'],
  },
  {
    id: 'settings',
    path: '/settings',
    requiresAuth: true,
    allowedRoles: null,
    labels: {
      en: 'Settings',
      ta: 'அமைப்புகள்',
      te: 'సెట్టింగ్‌లు',
      kn: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      hi: 'सेटिंग्स',
    },
    patterns: ['setting', 'preferences', 'அமைப்பு', 'సెట్టింగ్', 'ಸೆಟ್ಟಿಂಗ್', 'सेटिंग'],
  },
  {
    id: 'founder_hub',
    path: '/founder-hub',
    requiresAuth: true,
    allowedRoles: ['founder', 'admin'],
    labels: {
      en: 'Founder Hub',
      ta: 'நிறுவனர் மையம்',
      te: 'ఫౌండర్ హబ్',
      kn: 'ಸ್ಥಾಪಕರ ಕೇಂದ್ರ',
      hi: 'फ़ाउंडर हब',
    },
    patterns: ['founder hub', 'நிறுவனர் மையம்', 'ఫౌండర్ హబ్', 'ಸ್ಥಾಪಕರ ಕೇಂದ್ರ', 'फ़ाउंडर हब'],
  },
  {
    id: 'dashboard',
    path: '/founder-hub',
    requiresAuth: true,
    allowedRoles: null,
    labels: {
      en: 'Dashboard',
      ta: 'டாஷ்போர்டு',
      te: 'డ్యాష్‌బోర్డ్',
      kn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      hi: 'डैशबोर्ड',
    },
    patterns: [
      'dashboard',
      'overview',
      'workspace',
      'டாஷ்போர்டு',
      'డ్యాష్‌బోర్డ్',
      'డాష్‌బోర్డ్',
      'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      'डैशबोर्ड',
    ],
  },
  {
    id: 'home',
    path: '/',
    requiresAuth: false,
    allowedRoles: null,
    labels: {
      en: 'Home Page',
      ta: 'முகப்புப் பக்கம்',
      te: 'హోమ్ పేజీ',
      kn: 'ಮುಖಪುಟ',
      hi: 'होम पेज',
    },
    patterns: ['home page', 'public home', 'go home', 'முகப்பு', 'హోమ్', 'ಮುಖಪುಟ', 'होम'],
  },
  {
    id: 'login',
    path: '/login',
    requiresAuth: false,
    allowedRoles: null,
    labels: {
      en: 'Login Page',
      ta: 'உள்நுழைவுப் பக்கம்',
      te: 'లాగిన్ పేజీ',
      kn: 'ಲಾಗಿನ್ ಪುಟ',
      hi: 'लॉगिन पेज',
    },
    patterns: ['login', 'sign in', 'log in', 'உள்நுழை', 'లాగిన్', 'ಲಾಗಿನ್', 'लॉगिन'],
  },
];

const LANGUAGE_SWITCH_PATTERNS = [
  {
    code: 'ta',
    nativeName: 'தமிழ் (Tamil)',
    names: ['tamil', 'tamizh', 'தமிழ்', 'तमिल', 'తమిళం', 'ತಮಿಳು'],
  },
  {
    code: 'te',
    nativeName: 'తెలుగు (Telugu)',
    names: ['telugu', 'తెలుగు', 'तेलुगु', 'தெலுங்கு', 'ತೆಲುಗು'],
  },
  {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ (Kannada)',
    names: ['kannada', 'ಕನ್ನಡ', 'कन्नड़', 'கன்னடம்', 'కన్నడ'],
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी (Hindi)',
    names: ['hindi', 'हिन्दी', 'हिंदी', 'இந்தி', 'హిందీ', 'ಹಿಂದಿ'],
  },
  {
    code: 'en',
    nativeName: 'English',
    names: ['english', 'ஆங்கிலம்', 'ఇంగ్లీష్', 'ಇಂಗ್ಲಿಷ್', 'अंग्रेजी', 'अंग्रेज़ी'],
  },
];

const LANGUAGE_VERBS = [
  'change language',
  'switch language',
  'set language',
  'language to',
  'switch to',
  'change to',
  'மொழி',
  'மாற்று',
  'భాష',
  'మార్చు',
  'ಭಾಷೆ',
  'ಬದಲಾಯಿಸಿ',
  'भाषा',
  'बदल',
  'करो',
  'करें',
  'में',
];

const BACK_PATTERNS = [
  'go back',
  'back',
  'previous page',
  'பின்னால்',
  'திரும்பு',
  'முந்தைய பக்கம்',
  'వెనక్కి',
  'తిరిగి వెళ్ళు',
  'ಹಿಂದಕ್ಕೆ',
  'ಹಿಂದಿನ ಪುಟ',
  'वापस',
  'पीछे',
];

const CONTEXT_PATTERNS = [
  'where am i',
  'current page',
  'my domain',
  'my role',
  'நான் எங்கே',
  'என் துறை',
  'నేను ఎక్కడ',
  'ನಾನು ಎಲ್ಲಿದ್ದೇನೆ',
  'मैं कहाँ हूँ',
  'मेरा डोमेन',
];

export function describeCurrentPage(pathname = '/', lang = 'en') {
  const clean = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const match =
    NAVIGATION_ROUTES.find((r) => r.path.split('?')[0] === clean) ||
    NAVIGATION_ROUTES.find((r) => clean.startsWith('/founder') && r.id === 'dashboard');
  if (match) return match.labels[lang] || match.labels.en;
  return clean;
}

export function interpretVoiceNavigationCommand(transcript, context = {}) {
  const raw = String(transcript || '').trim();
  const text = raw.toLowerCase();
  const lang = VOICE_LANGUAGES.some((l) => l.code === context.language)
    ? context.language
    : 'en';
  const copy = VOICE_HUD_COPY[lang] || VOICE_HUD_COPY.en;
  const isAuthenticated = Boolean(context.isAuthenticated);
  const role = context.role || (isAuthenticated ? 'founder' : 'guest');

  if (!text) {
    return {
      action: 'UNKNOWN',
      route: null,
      targetLanguage: null,
      spokenMessage: copy.noSpeech,
    };
  }

  // 1. Check Language Switch Intent across all 5 languages
  const hasLangVerb = LANGUAGE_VERBS.some((v) => text.includes(v));
  const matchedLang = LANGUAGE_SWITCH_PATTERNS.find((entry) =>
    entry.names.some((name) => text.includes(name))
  );
  if (matchedLang && (hasLangVerb || text.split(/\s+/).length <= 3)) {
    const targetCopy = VOICE_HUD_COPY[matchedLang.code] || copy;
    return {
      action: 'SWITCH_LANGUAGE',
      route: null,
      targetLanguage: matchedLang.code,
      spokenMessage: formatCopy(targetCopy.langSwitched, { langName: matchedLang.nativeName }),
    };
  }

  // 2. Check Go Back Intent
  if (BACK_PATTERNS.some((p) => text === p || text.includes(p))) {
    return {
      action: 'GO_BACK',
      route: null,
      targetLanguage: null,
      spokenMessage: copy.wentBack,
    };
  }

  // 3. Check Context / Status Intent
  if (CONTEXT_PATTERNS.some((p) => text.includes(p))) {
    const pageLabel = describeCurrentPage(context.currentPath, lang);
    return {
      action: 'SHOW_CONTEXT',
      route: null,
      targetLanguage: null,
      spokenMessage: formatCopy(copy.contextSummary, {
        page: pageLabel,
        role,
        domain: context.businessDomain || 'General',
      }),
    };
  }

  // 4. Match Route Intent by highest pattern specificity (longest matched phrase),
  // breaking ties in favor of routes permitted for the current role.
  const matchingRoutes = NAVIGATION_ROUTES.map((route) => {
    const matchedPatterns = route.patterns.filter((pattern) => text.includes(pattern));
    if (matchedPatterns.length === 0) return null;
    const maxLen = Math.max(...matchedPatterns.map((p) => p.length));
    const isPermitted =
      !Array.isArray(route.allowedRoles) || route.allowedRoles.includes(role);
    return { route, maxLen, isPermitted };
  })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.maxLen !== a.maxLen) return b.maxLen - a.maxLen;
      if (a.isPermitted !== b.isPermitted) return a.isPermitted ? -1 : 1;
      return 0;
    });

  const matchedRoute = matchingRoutes[0]?.route || null;

  if (!matchedRoute) {
    return {
      action: 'UNKNOWN',
      route: null,
      targetLanguage: null,
      spokenMessage: copy.unknownCommand,
      needsBackendFallback: true,
    };
  }

  const resolvedPath =
    matchedRoute.id === 'dashboard'
      ? role === 'mentor'
        ? '/mentor-hub'
        : role === 'distributor'
        ? '/distributor-hub'
        : role === 'admin'
        ? '/admin'
        : '/founder-hub'
      : matchedRoute.path;

  const targetLabel =
    matchedRoute.id === 'dashboard'
      ? role === 'mentor'
        ? 'Mentor Hub'
        : role === 'distributor'
        ? 'Distributor Hub'
        : role === 'admin'
        ? 'Admin Console'
        : 'Founder Hub'
      : matchedRoute.labels[lang] || matchedRoute.labels.en;

  // Enforce authentication
  if (matchedRoute.requiresAuth && !isAuthenticated) {
    return {
      action: 'AUTH_REQUIRED',
      route: '/login',
      targetLanguage: null,
      spokenMessage: formatCopy(copy.authRequired, { target: targetLabel }),
    };
  }

  // Enforce role-based permissions
  if (
    Array.isArray(matchedRoute.allowedRoles) &&
    !matchedRoute.allowedRoles.includes(role)
  ) {
    return {
      action: 'ACCESS_DENIED',
      route: null,
      targetLanguage: null,
      spokenMessage: formatCopy(copy.accessDenied, {
        target: targetLabel,
        roles: matchedRoute.allowedRoles.join(', '),
      }),
    };
  }

  // Check if already on exact route
  const currentFull = `${context.currentPath || '/'}${context.currentSearch || ''}`;
  if (currentFull === resolvedPath) {
    return {
      action: 'ALREADY_THERE',
      route: resolvedPath,
      targetLanguage: null,
      spokenMessage: formatCopy(copy.alreadyHere, { target: targetLabel }),
    };
  }

  return {
    action: 'NAVIGATE',
    route: resolvedPath,
    routeId: matchedRoute.id,
    targetLanguage: null,
    spokenMessage: formatCopy(copy.navigatingTo, { target: targetLabel }),
  };
}
