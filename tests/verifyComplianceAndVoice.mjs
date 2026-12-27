import assert from 'node:assert/strict';
import {
  BUSINESS_DOMAINS,
  evaluateCompliance,
  resolveBusinessContext,
} from '../shared/complianceEngine.js';
import {
  VOICE_LANGUAGES,
  interpretVoiceNavigationCommand,
} from '../src/services/voiceNavigationEngine.js';

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    throw err;
  }
}

// ============================================================================
// 1. DOMAIN-SPECIFIC COMPLIANCE TESTS
// ============================================================================

test('1. Food business gets FSSAI & packaging rules and excludes IT/Factory/Cosmetics', () => {
  const foodEval = evaluateCompliance({
    profile: {
      businessName: 'Deccan Grain Foods',
      businessDomain: 'food_beverages',
      businessSubdomain: 'Packaged Foods & Snacks',
      legalStructure: 'Sole Proprietorship',
      state: 'Karnataka',
      hasPhysicalPremises: true,
      sellsOnline: false,
      employeeCount: 3,
      annualTurnoverBand: 'Under ₹12L',
    },
  });

  const ids = foodEval.requirements.map((r) => r.id);
  assert.ok(ids.includes('fssai-registration'), 'Food business must include FSSAI');
  assert.ok(ids.includes('fssai-packaging-labelling'), 'Packaged food must include FSSAI labelling');
  assert.ok(ids.includes('legal-metrology-packaged'), 'Packaged food must include Legal Metrology');
  assert.equal(
    foodEval.requirements.find((r) => r.id === 'fssai-registration').category,
    'mandatory'
  );

  // Irrelevant exclusions
  assert.ok(!ids.includes('factories-act-registration'), 'Small food snack unit <10 staff excludes Factory Act');
  assert.ok(!ids.includes('cert-in-cybersecurity'), 'Food business excludes CERT-In');
  assert.ok(!ids.includes('cdsco-cosmetics-licence'), 'Food business excludes CDSCO Cosmetics');
  assert.ok(!ids.includes('bis-crs-electronics'), 'Food business excludes BIS Electronics');
  assert.ok(!ids.includes('mca-entity-incorporation'), 'Sole Proprietorship excludes MCA incorporation');
});

test('2. IT / Software SaaS business gets Privacy/IP/CERT-In/GST and excludes FSSAI/Factory/Pollution', () => {
  const itEval = evaluateCompliance({
    profile: {
      businessName: 'Kaveri Cloud Tech Pvt Ltd',
      businessDomain: 'it_software',
      businessSubdomain: 'SaaS & Cloud Software',
      legalStructure: 'Private Limited',
      state: 'Telangana',
      hasPhysicalPremises: false,
      sellsOnline: true,
      exportsGoodsOrServices: true,
      employeeCount: 4,
      annualTurnoverBand: '₹20L – ₹40L',
    },
  });

  const ids = itEval.requirements.map((r) => r.id);
  assert.ok(ids.includes('mca-entity-incorporation'), 'Pvt Ltd must include MCA incorporation');
  assert.ok(ids.includes('dpdp-privacy-compliance'), 'SaaS must include DPDP Privacy compliance');
  assert.ok(ids.includes('ip-trademark-copyright'), 'IT must include IP Trademark & Copyright');
  assert.ok(ids.includes('cert-in-cybersecurity'), 'SaaS must include CERT-In cybersecurity');
  assert.ok(ids.includes('software-export-lut-firc'), 'Exporting SaaS must include GST LUT/FIRA');
  assert.equal(itEval.requirements.find((r) => r.id === 'gst-registration').category, 'mandatory');

  // Irrelevant exclusions
  assert.ok(!ids.includes('fssai-registration'), 'IT business must NOT get FSSAI');
  assert.ok(!ids.includes('fssai-packaging-labelling'), 'IT business must NOT get FSSAI packaging');
  assert.ok(!ids.includes('factories-act-registration'), 'IT business must NOT get Factories Act');
  assert.ok(!ids.includes('pollution-control-cte-cto'), 'IT business must NOT get Pollution Control');
  assert.ok(!ids.includes('municipal-trade-licence'), 'Remote SaaS without physical premises excludes Municipal Trade Licence');
});

test('3. Manufacturing business gets Factory/Labour/Pollution/EPF-ESIC and excludes FSSAI/IT', () => {
  const mfgEval = evaluateCompliance({
    profile: {
      businessName: 'GreenFold Packs',
      businessDomain: 'manufacturing',
      businessSubdomain: 'Chemical & Industrial Supplies',
      legalStructure: 'Partnership',
      state: 'Tamil Nadu',
      hasPhysicalPremises: true,
      employeeCount: 14,
      interstateSales: true,
      annualTurnoverBand: '₹40L – ₹1.5Cr',
    },
  });

  const ids = mfgEval.requirements.map((r) => r.id);
  assert.ok(ids.includes('partnership-deed-registration'), 'Partnership must include Partnership Deed');
  assert.ok(ids.includes('factories-act-registration'), 'Manufacturing 14 workers must include Factories Act');
  assert.equal(
    mfgEval.requirements.find((r) => r.id === 'factories-act-registration').category,
    'mandatory'
  );
  assert.ok(ids.includes('pollution-control-cte-cto'), 'Manufacturing must include Pollution Control CTE/CTO');
  assert.equal(
    mfgEval.requirements.find((r) => r.id === 'pollution-control-cte-cto').category,
    'mandatory'
  );
  assert.ok(ids.includes('labour-safety-shram-suvidha'), 'Manufacturing must include Labour Safety');
  assert.ok(ids.includes('epf-esic-labour'), '14 employees triggers ESIC/EPF');
  assert.ok(ids.includes('fire-safety-noc'), 'Physical manufacturing unit includes Fire NOC');

  assert.ok(!ids.includes('fssai-registration'), 'Non-food manufacturing must NOT get FSSAI');
  assert.ok(!ids.includes('dpdp-privacy-compliance'), 'Offline manufacturing must NOT get DPDP');
});

test('4. Multi-domain business merges Food + Retail E-Commerce requirements cleanly', () => {
  const multiEval = evaluateCompliance({
    profile: {
      businessName: 'MilletDirect Foods',
      businessDomain: 'food_beverages',
      businessSubdomain: 'Packaged Foods & Snacks',
      secondaryDomains: ['retail_ecommerce'],
      legalStructure: 'LLP',
      state: 'Karnataka',
      sellsOnline: true,
    },
  });

  const ids = multiEval.requirements.map((r) => r.id);
  assert.ok(ids.includes('fssai-registration'), 'Multi-domain includes primary Food FSSAI');
  assert.ok(ids.includes('consumer-protection-ecommerce'), 'Multi-domain includes secondary E-Commerce rules');
  assert.ok(ids.includes('mca-entity-incorporation'), 'LLP includes MCA incorporation');
  assert.equal(new Set(ids).size, ids.length, 'No duplicate requirement IDs in multi-domain mode');
});

test('5. All declared business domains resolve cleanly and produce domain-valid outputs', () => {
  for (const dom of BUSINESS_DOMAINS) {
    const res = evaluateCompliance({
      profile: {
        businessDomain: dom.id,
        businessSubdomain: dom.subdomains[0],
        legalStructure: 'Sole Proprietorship',
        state: 'Tamil Nadu',
      },
    });
    assert.equal(res.context.primaryDomainId, dom.id);
    assert.ok(res.requirements.length >= 2, `Domain ${dom.id} should return baseline + domain rules`);
  }

  // Legacy industry string backward compatibility
  const legacyFood = resolveBusinessContext({ industry: 'Food & Agribusiness' });
  assert.equal(legacyFood.primaryDomainId, 'food_beverages');
  const legacyMfg = resolveBusinessContext({ industry: 'Sustainable Manufacturing' });
  assert.equal(legacyMfg.primaryDomainId, 'manufacturing');
});

test('6. Document upload, missing doc tracking, expiry tracking & business isolation', () => {
  const todayISO = '2026-12-27';

  // Account A: Food business with expiring FSSAI and verified PAN
  const evalA = evaluateCompliance({
    profile: { businessDomain: 'food_beverages', businessSubdomain: 'Packaged Foods & Snacks' },
    recordsByReqId: {
      'pan-tan-business': { is_completed: true, application_status: 'approved' },
      'fssai-registration': {
        is_completed: true,
        application_status: 'approved',
        expiry_date: '2027-01-15', // 19 days from 2026-12-27 -> expiring soon!
        renewal_reminder_days: 45,
      },
    },
    documents: [
      {
        id: 'doc-1',
        requirement_id: 'pan-tan-business',
        doc_checklist_id: 'pan_card',
        document_name: 'PAN Card',
        file_name: 'pan.pdf',
        verification_status: 'verified',
      },
      {
        id: 'doc-2',
        requirement_id: 'pan-tan-business',
        doc_checklist_id: 'aadhaar_kyc',
        document_name: 'Aadhaar',
        file_name: 'aadhaar.pdf',
        verification_status: 'verified',
      },
    ],
    todayISO,
  });

  const fssai = evalA.requirements.find((r) => r.id === 'fssai-registration');
  assert.equal(fssai.isExpiringSoon, true);
  assert.equal(fssai.daysUntilExpiry, 19);
  assert.equal(fssai.applicationStatus, 'renewal_due');
  assert.equal(evalA.summary.expiringCount, 1);
  assert.equal(evalA.renewalAlerts.length, 1);
  assert.ok(evalA.summary.missingDocsCount >= 1);

  // Account B: Fresh IT business has zero progress from Account A
  const evalB = evaluateCompliance({
    profile: { businessDomain: 'it_software', businessSubdomain: 'IT Consulting & Custom Development' },
    recordsByReqId: {},
    documents: [],
    todayISO,
  });
  assert.equal(evalB.summary.completed, 0);
  assert.equal(evalB.summary.expiringCount, 0);
  assert.equal(evalB.renewalAlerts.length, 0);
});

// ============================================================================
// 2. FLOATING VOICE NAVIGATION ASSISTANT TESTS (5 LANGUAGES + RBAC)
// ============================================================================

test('7. Voice Navigator supports all 5 languages for navigation commands', () => {
  assert.equal(VOICE_LANGUAGES.length, 5);

  const founderCtx = {
    isAuthenticated: true,
    role: 'founder',
    businessDomain: 'Food & Beverages',
    currentPath: '/founder-hub',
    language: 'en',
  };

  // English required examples
  assert.equal(
    interpretVoiceNavigationCommand('Open dashboard', { ...founderCtx, currentPath: '/profile' }).route,
    '/founder-hub'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open compliance', founderCtx).route,
    '/founder-hub/compliance'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Show my pending documents', founderCtx).route,
    '/founder-hub/compliance?status=pending'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open inventory', founderCtx).route,
    '/founder-hub/inventory'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Show financial reports', founderCtx).route,
    '/founder-hub/analytics'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open Mentor Connect', founderCtx).route,
    '/mentor/discover'
  );

  // Tamil
  assert.equal(
    interpretVoiceNavigationCommand('சரக்கு பக்கம் திற', { ...founderCtx, language: 'ta' }).route,
    '/founder-hub/inventory'
  );
  assert.equal(
    interpretVoiceNavigationCommand('நிலுவையில் உள்ள ஆவணங்களைக் காட்டு', {
      ...founderCtx,
      language: 'ta',
    }).route,
    '/founder-hub/compliance?status=pending'
  );

  // Telugu
  assert.equal(
    interpretVoiceNavigationCommand('కంప్లయన్స్ తెరవండి', { ...founderCtx, language: 'te' }).route,
    '/founder-hub/compliance'
  );
  assert.equal(
    interpretVoiceNavigationCommand('ఆర్థిక నివేదికలు చూపించు', {
      ...founderCtx,
      language: 'te',
    }).route,
    '/founder-hub/analytics'
  );

  // Kannada
  assert.equal(
    interpretVoiceNavigationCommand('ದಾಸ್ತಾನು ತೆರೆಯಿರಿ', { ...founderCtx, language: 'kn' }).route,
    '/founder-hub/inventory'
  );
  assert.equal(
    interpretVoiceNavigationCommand('ಮೆಂಟರ್ ಕನೆಕ್ಟ್ ತೆರೆಯಿರಿ', {
      ...founderCtx,
      language: 'kn',
    }).route,
    '/mentor/discover'
  );

  // Hindi
  assert.equal(
    interpretVoiceNavigationCommand('इन्वेंटरी खोलो', { ...founderCtx, language: 'hi' }).route,
    '/founder-hub/inventory'
  );
  assert.equal(
    interpretVoiceNavigationCommand('वित्तीय रिपोर्ट दिखाओ', { ...founderCtx, language: 'hi' }).route,
    '/founder-hub/analytics'
  );
});

test('8. Voice Navigator switches languages across all 5 languages & handles Go Back', () => {
  const ctx = { isAuthenticated: true, role: 'founder', currentPath: '/founder-hub', language: 'en' };

  const toTa = interpretVoiceNavigationCommand('Change language to Tamil', ctx);
  assert.equal(toTa.action, 'SWITCH_LANGUAGE');
  assert.equal(toTa.targetLanguage, 'ta');

  const toHi = interpretVoiceNavigationCommand('भाषा हिंदी में बदलो', ctx);
  assert.equal(toHi.action, 'SWITCH_LANGUAGE');
  assert.equal(toHi.targetLanguage, 'hi');

  const toTe = interpretVoiceNavigationCommand('తెలుగులోకి మార్చు', ctx);
  assert.equal(toTe.action, 'SWITCH_LANGUAGE');
  assert.equal(toTe.targetLanguage, 'te');

  const toKn = interpretVoiceNavigationCommand('ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಿ', ctx);
  assert.equal(toKn.action, 'SWITCH_LANGUAGE');
  assert.equal(toKn.targetLanguage, 'kn');

  const toEn = interpretVoiceNavigationCommand('Switch language to English', { ...ctx, language: 'ta' });
  assert.equal(toEn.action, 'SWITCH_LANGUAGE');
  assert.equal(toEn.targetLanguage, 'en');

  const backEn = interpretVoiceNavigationCommand('Go back', ctx);
  assert.equal(backEn.action, 'GO_BACK');

  const backTa = interpretVoiceNavigationCommand('பின்னால் போ', { ...ctx, language: 'ta' });
  assert.equal(backTa.action, 'GO_BACK');
});

test('9. Voice Navigator enforces role-based access permissions and auth state', () => {
  // Unauthenticated user cannot jump to protected compliance route
  const guestCompliance = interpretVoiceNavigationCommand('Open compliance', {
    isAuthenticated: false,
    role: 'guest',
    language: 'en',
  });
  assert.equal(guestCompliance.action, 'AUTH_REQUIRED');
  assert.equal(guestCompliance.route, '/login');

  // Founder cannot open Admin Console
  const founderAdmin = interpretVoiceNavigationCommand('Open admin', {
    isAuthenticated: true,
    role: 'founder',
    language: 'en',
  });
  assert.equal(founderAdmin.action, 'ACCESS_DENIED');
  assert.equal(founderAdmin.route, null);

  // Admin CAN open Admin Console
  const adminOk = interpretVoiceNavigationCommand('Open admin', {
    isAuthenticated: true,
    role: 'admin',
    language: 'en',
  });
  assert.equal(adminOk.action, 'NAVIGATE');
  assert.equal(adminOk.route, '/admin');

  // Founder cannot open Mentor Profile editor
  const founderMentorProfile = interpretVoiceNavigationCommand('Open mentor profile', {
    isAuthenticated: true,
    role: 'founder',
    language: 'en',
  });
  assert.equal(founderMentorProfile.action, 'ACCESS_DENIED');
  assert.equal(founderMentorProfile.route, null);

  // Mentor CAN open Mentor Profile editor
  const mentorOk = interpretVoiceNavigationCommand('Open mentor profile', {
    isAuthenticated: true,
    role: 'mentor',
    language: 'en',
  });
  assert.equal(mentorOk.action, 'NAVIGATE');
  assert.equal(mentorOk.route, '/mentor/profile');
});

console.log(`\nAll ${passed}/9 Compliance & Voice Navigation verification tests PASSED.`);
