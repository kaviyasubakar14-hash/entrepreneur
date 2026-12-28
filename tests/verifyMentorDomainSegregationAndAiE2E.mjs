import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { BUSINESS_DOMAINS } from '../shared/complianceEngine.js';
import { detectMessageLanguage } from '../backend/services/languageService.js';

const TEST_PORT = 5058;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;
const DB_PATH = path.resolve(process.cwd(), 'backend', 'data', 'udyora_db.json');
const DB_BACKUP = `${DB_PATH}.bak-domaintest`;

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    throw err;
  }
}

async function api(route, { method = 'GET', token = '', body } = {}) {
  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await res.json().catch(() => ({}));
  return { status: res.status, payload };
}

function waitForServerReady(proc, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${BASE_URL}/health`);
        if (res.ok) {
          clearInterval(timer);
          resolve();
        }
      } catch {
        if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Backend server timed out before becoming healthy.'));
        }
      }
    }, 150);
    proc.on('exit', (code) => {
      clearInterval(timer);
      reject(new Error(`Backend exited early with code ${code}`));
    });
  });
}

let hadExistingDb = false;
if (fs.existsSync(DB_PATH)) {
  hadExistingDb = true;
  fs.copyFileSync(DB_PATH, DB_BACKUP);
}

const serverProc = spawn(process.execPath, ['backend/server.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(TEST_PORT),
    SUPABASE_URL: '',
    SUPABASE_SECRET_KEY: '',
    GEMINI_API_KEY: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  await waitForServerReady(serverProc);

  const uniq = Date.now().toString().slice(-6);
  let founderToken = '';
  let adminToken = '';
  let multiMentorToken = '';
  let multiMentorId = '';
  let decoyMentorId = '';
  let itMentorId = '';

  await test('1. Register multi-domain mentor & decoy-keyword mentor without keyword misassignment', async () => {
    // Log in seeded founder Arjun
    const fLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'arjun.nair@udyora.example', password: 'demo1234' },
    });
    assert.equal(fLogin.status, 200);
    founderToken = fLogin.payload.session.access_token;

    // Log in seeded admin Kaviya
    const aLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'kaviya.admin@udyora.example', password: 'admin123' },
    });
    assert.equal(aLogin.status, 200);
    adminToken = aLogin.payload.session.access_token;

    // Register multi-domain mentor: primary = it_software, secondary = retail_ecommerce & agriculture_produce
    const m1 = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Anandhi Krishnan',
        email: `anandhi.it.${uniq}@udyora.example`,
        mobile: `97110${uniq.slice(-5)}`,
        password: 'Password123!',
        role: 'mentor',
        state: 'Tamil Nadu',
        district: 'Chennai',
        city: 'Chennai',
        preferredLanguage: 'ta',
        details: {
          businessDomain: 'it_software',
          secondaryDomains: ['retail_ecommerce', 'agriculture_produce', 'it_software'],
          expertise: 'SaaS Architecture & Cloud',
          experienceYears: 9,
          organization: 'Madras SaaS Collective',
          sessionPrice: 1500,
        },
      },
    });
    assert.equal(m1.status, 201);
    multiMentorToken = m1.payload.session.access_token;
    multiMentorId = m1.payload.roleDetails.id;

    // Verify mentor via admin
    const ver = await api(`/users/admin/${m1.payload.user.id}/verification`, {
      method: 'PUT',
      token: adminToken,
      body: { status: 'verified' },
    });
    assert.equal(ver.status, 200);

    // Register mentor explicitly in manufacturing with Food & IT keywords in expertise -> MUST stay manufacturing ONLY!
    const m2 = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Karthik Subramanian',
        email: `karthik.mfg.${uniq}@udyora.example`,
        mobile: `97220${uniq.slice(-5)}`,
        password: 'Password123!',
        role: 'mentor',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        city: 'Bengaluru',
        preferredLanguage: 'kn',
        details: {
          businessDomain: 'manufacturing',
          secondaryDomains: [],
          expertise: 'Food Packaging Machinery & Software Automation',
          experienceYears: 11,
          organization: 'Deccan Tooling',
          sessionPrice: 1600,
        },
      },
    });
    assert.equal(m2.status, 201);
    decoyMentorId = m2.payload.roleDetails.id;
    itMentorId = multiMentorId;

    // Check DB mentor_domains relation deduplication
    const dbNow = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    const m1Domains = (dbNow.mentor_domains || []).filter((d) => d.mentor_id === multiMentorId);
    assert.equal(m1Domains.length, 3, 'Duplicate primary id inside secondaryDomains must be deduplicated');
    assert.equal(m1Domains.filter((d) => d.is_primary).length, 1);

    const m2Domains = (dbNow.mentor_domains || []).filter((d) => d.mentor_id === decoyMentorId);
    assert.deepEqual(
      m2Domains.map((d) => d.domain_id),
      ['manufacturing'],
      'Expertise text containing Food/Software keywords must NEVER assign wrong domains'
    );
  });

  await test('2. Test every individual business domain, multi-domain inclusion, All Domains deduplication & counts', async () => {
    const allRes = await api('/mentors?includeAllDomains=true', { token: founderToken });
    assert.equal(allRes.status, 200);
    const allIds = allRes.payload.mentors.map((m) => m.id);
    assert.equal(
      new Set(allIds).size,
      allIds.length,
      'All Domains must never return duplicate mentor entries'
    );
    assert.equal(allRes.payload.totalEligible, allIds.length);

    // Check every individual domain in BUSINESS_DOMAINS
    for (const dom of BUSINESS_DOMAINS) {
      const domRes = await api(`/mentors?domain=${encodeURIComponent(dom.id)}`, {
        token: founderToken,
      });
      assert.equal(domRes.status, 200);
      const mentorsInDom = domRes.payload.mentors || [];
      assert.equal(
        mentorsInDom.length,
        allRes.payload.domainCounts[dom.id] || 0,
        `Count mismatch for domain ${dom.id}`
      );
      for (const m of mentorsInDom) {
        assert.ok(
          (m.domainIds || []).includes(dom.id),
          `Mentor ${m.name} returned for ${dom.id} does not belong to ${dom.id}`
        );
      }
    }

    // Multi-domain mentor appears in primary AND secondary domains
    for (const expectedDom of ['it_software', 'retail_ecommerce', 'agriculture_produce']) {
      const r = await api(`/mentors?domain=${expectedDom}`, { token: founderToken });
      assert.ok(
        r.payload.mentors.some((m) => m.id === multiMentorId),
        `Multi-domain mentor missing from ${expectedDom}`
      );
    }

    // Decoy mentor appears ONLY in manufacturing, NOT food_beverages or it_software
    const foodRes = await api('/mentors?domain=food_beverages', { token: founderToken });
    assert.ok(!foodRes.payload.mentors.some((m) => m.id === decoyMentorId));
    const itRes = await api('/mentors?domain=it_software', { token: founderToken });
    assert.ok(!itRes.payload.mentors.some((m) => m.id === decoyMentorId));
    const mfgRes = await api('/mentors?domain=manufacturing', { token: founderToken });
    assert.ok(mfgRes.payload.mentors.some((m) => m.id === decoyMentorId));
  });

  await test('3. Privacy guard, verification filter, and combined domain + search + language + location filters', async () => {
    const res = await api('/mentors?includeAllDomains=true', { token: founderToken });
    for (const m of res.payload.mentors) {
      assert.equal(m.email, undefined, 'Public discovery must not leak mentor personal email');
      assert.equal(m.phone, undefined, 'Public discovery must not leak mentor personal phone');
      assert.equal(m.ownerUserId, undefined, 'Public discovery must not expose internal user_id');
    }

    // Pending mentor (decoyMentorId) must NOT appear in verificationStatus=verified
    const verifiedRes = await api('/mentors?domain=manufacturing&verificationStatus=verified', {
      token: founderToken,
    });
    assert.ok(!verifiedRes.payload.mentors.some((m) => m.id === decoyMentorId));

    const pendingRes = await api('/mentors?domain=manufacturing&verificationStatus=pending', {
      token: founderToken,
    });
    const pendingMatch = pendingRes.payload.mentors.find((m) => m.id === decoyMentorId);
    assert.ok(pendingMatch);
    assert.equal(pendingMatch.verificationStatus, 'pending');
    assert.equal(pendingMatch.isVerified, false);

    // Combined filter: domain=retail_ecommerce + language=Tamil + location=Chennai, Tamil Nadu + search=Anandhi
    const combined = await api(
      '/mentors?domain=retail_ecommerce&verificationStatus=verified&language=Tamil&location=Chennai%2C%20Tamil%20Nadu&search=Anandhi',
      { token: founderToken }
    );
    assert.equal(combined.status, 200);
    assert.equal(combined.payload.mentors.length, 1);
    assert.equal(combined.payload.mentors[0].id, itMentorId);
  });

  await test('4. Update mentor secondary domains via PUT /api/mentors/me & persist across re-login', async () => {
    const upd = await api('/mentors/me', {
      method: 'PUT',
      token: multiMentorToken,
      body: {
        businessDomain: 'it_software',
        secondaryDomains: ['retail_ecommerce', 'education_training'],
      },
    });
    assert.equal(upd.status, 200);
    assert.deepEqual(upd.payload.mentor.secondaryDomains, ['retail_ecommerce', 'education_training']);

    // Re-login as founder and verify updated domains persist
    const reLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'arjun.nair@udyora.example', password: 'demo1234' },
    });
    assert.equal(reLogin.status, 200);
    const freshToken = reLogin.payload.session.access_token;

    const eduRes = await api('/mentors?domain=education_training', { token: freshToken });
    assert.ok(eduRes.payload.mentors.some((m) => m.id === multiMentorId));
    const agriRes = await api('/mentors?domain=agriculture_produce', { token: freshToken });
    assert.ok(!agriRes.payload.mentors.some((m) => m.id === multiMentorId));
  });

  await test('5. AI Guidance auth enforcement, typo/colloquial regional detection, scheme fuzzy match & unavailable handling', async () => {
    // Unauthenticated requests to AI generation endpoints must be rejected
    const unauthAnalyze = await api('/ai/business/analyze', {
      method: 'POST',
      body: { language: 'en', payload: { idea: 'Millet snacks', location: 'Madurai' } },
    });
    assert.equal(unauthAnalyze.status, 401);

    // Without GEMINI_API_KEY, authenticated AI endpoint returns meaningful 503 AI_NOT_CONFIGURED
    const unavailAnalyze = await api('/ai/business/analyze', {
      method: 'POST',
      token: founderToken,
      body: { language: 'en', payload: { idea: 'Millet snacks', location: 'Madurai' } },
    });
    assert.equal(unavailAnalyze.status, 503);
    assert.equal(unavailAnalyze.payload.code, 'AI_NOT_CONFIGURED');

    // Typo-tolerant scheme search
    const fuzzyRes = await api('/ai/schemes/search?q=mudraa%20loaan', { token: founderToken });
    assert.equal(fuzzyRes.status, 200);
    assert.ok(
      fuzzyRes.payload.results.some((s) => /mudra/i.test(s.scheme_name)),
      'Fuzzy scheme search should match Mudra even with spelling mistakes'
    );

    // Colloquial / typo romanized regional language detection
    const taDetect = await detectMessageLanguage('enaku veetla snacks kadai start pannanum epdi');
    assert.equal(taDetect.code, 'ta');
    const hiDetect = await detectMessageLanguage('mjhe chhota vyapar shuru krna h paise kitna');
    assert.equal(hiDetect.code, 'hi');
    const teDetect = await detectMessageLanguage('naku chinna vyaparam cheyali konchem chepandi');
    assert.equal(teDetect.code, 'te');
    const knDetect = await detectMessageLanguage('nanage sanna vyapara madbeku eshtu hana beku');
    assert.equal(knDetect.code, 'kn');
  });

  console.log(`\nAll ${passed}/5 Mentor Domain Segregation, Privacy & AI E2E tests PASSED.`);
} finally {
  serverProc.kill();
  if (hadExistingDb && fs.existsSync(DB_BACKUP)) {
    fs.copyFileSync(DB_BACKUP, DB_PATH);
    fs.unlinkSync(DB_BACKUP);
  }
}
