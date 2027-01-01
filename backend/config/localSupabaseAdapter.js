import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'udyora_db.json');

const ALL_TABLES = [
  'auth_users',
  'profiles',
  'founder_profiles',
  'businesses',
  'business_plans',
  'mentors',
  'mentor_domains',
  'mentor_requests',
  'payments',
  'distributors',
  'distributor_products',
  'founder_products',
  'distributor_requests',
  'inventory',
  'stock_movements',
  'sales',
  'expenses',
  'expense_categories',
  'employees',
  'salary_payments',
  'raw_materials',
  'raw_material_purchases',
  'product_recipes',
  'production_batches',
  'utility_bills',
  'daily_stock_records',
  'daily_profit_summaries',
  'ai_chat_history',
  'notifications',
  'compliance_records',
  'compliance_documents',
  'ai_insight_states',
];

function futureDateISO(daysAhead) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function b64urlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function b64urlDecode(input) {
  const padded = String(input).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signToken(payload, secret) {
  const header = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64urlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token, secret) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${header}.${body}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(b64urlDecode(body));
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function createSeedDatabase() {
  const now = new Date().toISOString();
  const jwtSecret = process.env.LOCAL_JWT_SECRET || crypto.randomBytes(32).toString('hex');

  const base = {
    meta: { schemaVersion: 1, jwtSecret, createdAt: now },
  };
  for (const t of ALL_TABLES) base[t] = [];

  const seedUsers = [
    {
      id: '11111111-1111-4111-8111-000000000001',
      full_name: 'Kaviya Raman',
      email: 'kaviya.admin@udyora.example',
      phone: '9000000000',
      password: 'admin123',
      role: 'admin',
      preferred_language: 'en',
      state: 'Tamil Nadu',
      district: 'Chennai',
      city: 'Chennai',
      bio: 'Platform foundation lead overseeing user onboarding and verification workflows.',
      verification_status: 'verified',
    },
    {
      id: '11111111-1111-4111-8111-000000000002',
      full_name: 'Arjun Nair',
      email: 'arjun.nair@udyora.example',
      phone: '9876543210',
      password: 'demo1234',
      role: 'founder',
      preferred_language: 'en',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      city: 'Bengaluru',
      bio: 'First-time founder building a regional millet snacks brand sourced directly from farmers.',
      verification_status: 'verified',
      founder: {
        id: '22222222-2222-4222-8222-000000000002',
        business_name: 'Deccan Grain Foods',
        business_category: 'Food & Beverages',
        business_domain: 'food_beverages',
        business_subdomain: 'Packaged Foods & Snacks',
        secondary_domains: ['agriculture_produce'],
        legal_structure: 'Sole Proprietorship',
        business_activities: ['physical_premises', 'sells_online'],
        annual_turnover_band: 'Under ₹12L',
        employee_count: 3,
        has_physical_premises: true,
        interstate_sales: false,
        sells_online: true,
        exports_goods_or_services: false,
        business_location: 'Bengaluru, Karnataka',
        business_description: 'Millet snacks sourced directly from Karnataka smallholder farms.',
        business_stage: 'Early Stage',
        products_and_services: 'Roasted Millet Bites, Sprouted Ragi Mix',
        funding_range: '₹5L – ₹25L',
      },
      founderProducts: [
        {
          id: '66666666-6666-4666-8666-000000000001',
          sku: 'DGF-RMB-500',
          name: 'Roasted Millet Bites (500 g Case)',
          description: 'Clean-label puffed sorghum and pearl millet snacks packed in moisture-barrier pouches for retail distribution.',
          image_url: '',
          business_domain: 'food_beverages',
          category: 'Packaged Foods & Snacks',
          wholesale_price: 240,
          moq: 15,
          unit_label: 'packs',
          stock_available: 320,
          packaging_info: '15 pouches per corrugated master carton, 9-month shelf life',
          delivery_info: 'Dispatched within 48 hours from Bengaluru unit',
          payment_terms: 'Advance Payment',
          is_available: true,
        },
      ],
    },
    {
      id: '11111111-1111-4111-8111-000000000003',
      full_name: 'Priya Dharshini',
      email: 'priya.d@udyora.example',
      phone: '9840123456',
      password: 'demo1234',
      role: 'founder',
      preferred_language: 'ta',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      bio: 'Launching eco-friendly packaging solutions for D2C home care brands.',
      verification_status: 'verified',
      founder: {
        id: '22222222-2222-4222-8222-000000000003',
        business_name: 'GreenFold Packs',
        business_category: 'Manufacturing & Wholesale',
        business_domain: 'manufacturing',
        business_subdomain: 'Sustainable / Eco Manufacturing',
        secondary_domains: [],
        legal_structure: 'Partnership',
        business_activities: ['physical_premises', 'interstate_sales'],
        annual_turnover_band: 'Under ₹12L',
        employee_count: 6,
        has_physical_premises: true,
        interstate_sales: true,
        sells_online: false,
        exports_goods_or_services: false,
        business_location: 'Coimbatore, Tamil Nadu',
        business_description: 'Recyclable kraft and honeycomb mailer boxes for D2C brands.',
        business_stage: 'Idea',
        products_and_services: 'Kraft Cartons, Biodegradable Mailers',
        funding_range: 'Under ₹5L',
      },
      founderProducts: [
        {
          id: '66666666-6666-4666-8666-000000000002',
          sku: 'GFP-BOX-100',
          name: 'Biodegradable Kraft Mailer Boxes',
          description: '3-ply FSC-certified corrugated shipping boxes built for D2C brands.',
          image_url: '',
          business_domain: 'manufacturing',
          category: 'Sustainable Packaging',
          wholesale_price: 420,
          moq: 25,
          unit_label: 'bundles',
          stock_available: 400,
          packaging_info: 'Flat-packed in waterproof bundles of 25 boxes',
          delivery_info: 'Same-week dispatch across South India',
          payment_terms: 'Net 15 Days',
          is_available: true,
        },
      ],
    },
    {
      id: '11111111-1111-4111-8111-000000000004',
      full_name: 'Meenakshi Sundaram',
      email: 'meenakshi.s@udyora.example',
      phone: '9876543211',
      password: 'demo1234',
      role: 'mentor',
      preferred_language: 'ta',
      state: 'Tamil Nadu',
      district: 'Madurai',
      city: 'Madurai',
      bio: 'Advises early-stage consumer and food brands on pricing, unit economics, and retail readiness.',
      verification_status: 'pending',
      mentor: {
        id: '33333333-3333-4333-8333-000000000004',
        business_domain: 'food_beverages',
        secondary_domains: ['retail_ecommerce'],
        role_title: 'Finance & Unit Economics Advisor · Southern MSME Advisory',
        expertise: 'Finance & Unit Economics',
        experience: 12,
        description:
          'Advises early-stage food & consumer brands on pricing, unit economics, FSSAI cost planning, and retail margin readiness.',
        organization: 'Southern MSME Advisory',
        availability: 'Weekends (2–4 hrs/week)',
        location: 'Madurai, Tamil Nadu',
        languages: ['Tamil', 'English'],
        session_price: 1200,
        rating: 4.9,
        review_count: 14,
        qualifications: ['Chartered Management Accountant', 'Southern MSME Advisory Lead'],
        areas_of_guidance: ['Unit economics', 'Distributor margins', 'MSME loan readiness'],
        available_slots: [
          { id: 'slot-m4-1', date: futureDateISO(2), time: '10:30 AM', isBooked: false },
          { id: 'slot-m4-2', date: futureDateISO(4), time: '04:00 PM', isBooked: false },
        ],
      },
    },
    {
      id: '11111111-1111-4111-8111-000000000005',
      full_name: 'Raghavendra Rao',
      email: 'raghavendra.r@udyora.example',
      phone: '9885011223',
      password: 'demo1234',
      role: 'mentor',
      preferred_language: 'te',
      state: 'Telangana',
      district: 'Hyderabad',
      city: 'Hyderabad',
      bio: 'Former FMCG regional head helping first-time food & agribusiness founders scale retail.',
      verification_status: 'verified',
      mentor: {
        id: '33333333-3333-4333-8333-000000000005',
        business_domain: 'food_beverages',
        secondary_domains: ['agriculture_produce'],
        role_title: 'Go-to-Market & FMCG Retail Mentor · Deccan Venture Circle',
        expertise: 'Go-to-Market & Fundraising',
        experience: 15,
        description:
          'Former FMCG regional head helping first-time food founders scale general trade distribution and raise seed capital.',
        organization: 'Deccan Venture Circle',
        availability: 'Weekday Evenings',
        location: 'Hyderabad, Telangana',
        languages: ['Telugu', 'English', 'Hindi'],
        session_price: 1800,
        rating: 4.9,
        review_count: 38,
        qualifications: ['MBA IIM Kozhikode', '15+ yrs FMCG General Trade'],
        areas_of_guidance: ['FMCG distribution launch', 'Modern trade pitching', 'Seed fundraising'],
        available_slots: [
          { id: 'slot-m5-1', date: futureDateISO(2), time: '06:30 PM', isBooked: false },
          { id: 'slot-m5-2', date: futureDateISO(3), time: '07:00 PM', isBooked: false },
          { id: 'slot-m5-3', date: futureDateISO(5), time: '11:00 AM', isBooked: false },
        ],
      },
    },
    {
      id: '11111111-1111-4111-8111-000000000006',
      full_name: 'Suresh Gowda',
      email: 'suresh.g@udyora.example',
      phone: '9876543212',
      password: 'demo1234',
      role: 'distributor',
      preferred_language: 'kn',
      state: 'Karnataka',
      district: 'Mysuru',
      city: 'Mysuru',
      bio: 'Regional distribution partner connecting organic staples, millet snacks, and beverages to general trade.',
      verification_status: 'verified',
      distributor: {
        id: '44444444-4444-4444-8444-000000000006',
        business_name: 'Kaveri Trade Links',
        business_domain: 'food_beverages',
        secondary_domains: ['agriculture_produce'],
        tagline: '420+ retail stores across Mysuru, Mandya, and Bengaluru Urban',
        location: 'Mysuru, Karnataka',
        service_locations: ['Mysuru', 'Mandya', 'Hassan', 'Bengaluru Urban'],
        product_category: 'Packaged Foods, Millet Staples, Beverages',
        categories: ['Food & Beverages', 'Organic & Millet Goods'],
        products_distributed: ['Foxtail Millet Flakes', 'Cold-Pressed Oils', 'Organic Jaggery'],
        network_size: '420 retail outlets',
        capacity: '18 tonnes / month • 420 active stores',
        warehouse_area: '14,000 sq ft',
        fleet_size: '7 regional delivery vans',
        years_in_business: 11,
        payment_terms: 'Net 15 for verified founders',
        contact_name: 'Suresh Gowda',
        contact_email: 'suresh.g@udyora.example',
        contact_details: '9876543212',
        gst_number: '29KAVT1234L1Z5',
      },
      products: [
        {
          id: '55555555-5555-4555-8555-000000000001',
          sku: 'KTL-MIL-500',
          name: 'Foxtail Millet Flakes (500 g)',
          category: 'Organic & Millet Goods',
          business_domain: 'food_beverages',
          unit_price: 95,
          moq: 30,
          unit_label: 'packs',
          stock_available: 640,
        },
        {
          id: '55555555-5555-4555-8555-000000000002',
          sku: 'KTL-JAG-1KG',
          name: 'Organic Jaggery Powder (1 kg)',
          category: 'Food & Beverages',
          business_domain: 'food_beverages',
          unit_price: 120,
          moq: 25,
          unit_label: 'packs',
          stock_available: 480,
        },
      ],
    },
    {
      id: '11111111-1111-4111-8111-000000000007',
      full_name: 'Lakshmi Narayanan',
      email: 'lakshmi.n@udyora.example',
      phone: '9444112233',
      password: 'demo1234',
      role: 'distributor',
      preferred_language: 'te',
      state: 'Andhra Pradesh',
      district: 'Visakhapatnam',
      city: 'Visakhapatnam',
      bio: 'Expanding regional distribution network for personal care and wellness essentials.',
      verification_status: 'pending',
      distributor: {
        id: '44444444-4444-4444-8444-000000000007',
        business_name: 'Coastal Supply Co.',
        business_domain: 'beauty_wellness',
        secondary_domains: ['home_living'],
        tagline: 'Personal care and home wellness retail reach across Coastal Andhra',
        location: 'Visakhapatnam, Andhra Pradesh',
        service_locations: ['Visakhapatnam', 'Vijayawada', 'Kakinada'],
        product_category: 'Personal Care, Home Essentials',
        categories: ['Personal Care', 'Home Essentials'],
        products_distributed: ['Herbal Soaps', 'Botanical Oils'],
        network_size: '185 retail outlets',
        capacity: '10 tonnes / month • 185 outlets',
        warehouse_area: '7,500 sq ft',
        fleet_size: '4 regional vans',
        years_in_business: 6,
        payment_terms: 'Net 15 / Advance',
        contact_name: 'Lakshmi Narayanan',
        contact_email: 'lakshmi.n@udyora.example',
        contact_details: '9444112233',
        gst_number: '37COAS2234L1Z2',
      },
      products: [
        {
          id: '55555555-5555-4555-8555-000000000003',
          sku: 'CSC-SOP-100',
          name: 'Neem & Aloe Herbal Soap (100 g)',
          category: 'Personal Care',
          business_domain: 'beauty_wellness',
          unit_price: 68,
          moq: 40,
          unit_label: 'bars',
          stock_available: 520,
        },
      ],
    },
    {
      id: '11111111-1111-4111-8111-000000000008',
      full_name: 'Harish Deshmukh',
      email: 'harish.d@udyora.example',
      phone: '9822334455',
      password: 'demo1234',
      role: 'distributor',
      preferred_language: 'en',
      state: 'Maharashtra',
      district: 'Pune',
      city: 'Pune',
      bio: 'Warehouse and last-mile fulfillment partner focused on specialty retail.',
      verification_status: 'rejected',
      distributor: {
        id: '44444444-4444-4444-8444-000000000008',
        business_name: 'Sahyadri Logistics Hub',
        business_domain: 'retail_ecommerce',
        secondary_domains: [],
        tagline: 'Pune & Satara specialty fulfillment',
        location: 'Pune, Maharashtra',
        service_locations: ['Pune', 'Satara'],
        product_category: 'Specialty Retail',
        categories: ['Specialty Retail'],
        products_distributed: ['Specialty Goods'],
        network_size: '60 retail outlets',
        capacity: '5 tonnes / month • 60 stores',
        warehouse_area: '4,000 sq ft',
        fleet_size: '2 vans',
        years_in_business: 3,
        payment_terms: 'Advance',
        contact_name: 'Harish Deshmukh',
        contact_email: 'harish.d@udyora.example',
        contact_details: '9822334455',
        gst_number: '',
      },
    },
  ];

  for (const u of seedUsers) {
    base.auth_users.push({
      id: u.id,
      email: u.email,
      password_hash: hashPassword(u.password),
      user_metadata: {
        full_name: u.full_name,
        role: u.role,
        phone: u.phone,
        preferred_language: u.preferred_language,
      },
      created_at: now,
    });
    base.profiles.push({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      preferred_language: u.preferred_language,
      state: u.state,
      district: u.district,
      city: u.city,
      bio: u.bio,
      verification_status: u.verification_status,
      created_at: now,
      updated_at: now,
    });

    if (u.founder) {
      base.founder_profiles.push({
        user_id: u.id,
        ...u.founder,
        created_at: now,
        updated_at: now,
      });
    }
    if (u.mentor) {
      base.mentors.push({
        user_id: u.id,
        display_name: u.full_name,
        verification_status: u.verification_status || 'pending',
        ...u.mentor,
        created_at: now,
        updated_at: now,
      });
    }
    if (u.distributor) {
      base.distributors.push({
        user_id: u.id,
        ...u.distributor,
        created_at: now,
        updated_at: now,
      });
    }
    if (Array.isArray(u.founderProducts) && u.founder) {
      for (const fp of u.founderProducts) {
        base.founder_products.push({
          ...fp,
          founder_id: u.id,
          founder_profile_id: u.founder.id,
          created_at: now,
          updated_at: now,
        });
      }
    }
    if (Array.isArray(u.products)) {
      for (const p of u.products) {
        base.distributor_products.push({
          ...p,
          distributor_id: u.distributor.id,
          user_id: u.id,
          created_at: now,
          updated_at: now,
        });
      }
    }
  }

  syncMentorDomainsInDb(base);
  return base;
}

function syncMentorDomainsInDb(db) {
  let mutated = false;
  if (!Array.isArray(db.mentor_domains)) {
    db.mentor_domains = [];
    mutated = true;
  }
  const now = new Date().toISOString();
  const profilesById = new Map((db.profiles || []).map((p) => [p.id, p]));
  const existingKeys = new Set(
    db.mentor_domains.map((md) => `${md.mentor_id}::${md.domain_id}`)
  );

  for (const m of db.mentors || []) {
    const prof = profilesById.get(m.user_id);
    if (!m.display_name && prof?.full_name) {
      m.display_name = prof.full_name;
      mutated = true;
    }
    if (!m.verification_status && prof?.verification_status) {
      m.verification_status = prof.verification_status;
      mutated = true;
    }

    const primaryId = String(m.business_domain || '').trim();
    if (primaryId) {
      const pKey = `${m.id}::${primaryId}`;
      if (!existingKeys.has(pKey)) {
        db.mentor_domains.push({
          id: crypto.randomUUID(),
          mentor_id: m.id,
          domain_id: primaryId,
          is_primary: true,
          created_at: now,
        });
        existingKeys.add(pKey);
        mutated = true;
      }
    }

    const secList = Array.isArray(m.secondary_domains) ? m.secondary_domains : [];
    for (const rawSec of secList) {
      const secId = String(rawSec || '').trim();
      if (!secId || secId === primaryId) continue;
      const sKey = `${m.id}::${secId}`;
      if (!existingKeys.has(sKey)) {
        db.mentor_domains.push({
          id: crypto.randomUUID(),
          mentor_id: m.id,
          domain_id: secId,
          is_primary: false,
          created_at: now,
        });
        existingKeys.add(sKey);
        mutated = true;
      }
    }
  }
  return mutated;
}

let cachedDb = null;

function readDb() {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    writeDb(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    for (const t of ALL_TABLES) {
      if (!Array.isArray(parsed[t])) parsed[t] = [];
    }
    const synced = syncMentorDomainsInDb(parsed);
    if (!parsed.meta?.jwtSecret || synced) {
      parsed.meta = {
        ...(parsed.meta || {}),
        jwtSecret: parsed.meta?.jwtSecret || process.env.LOCAL_JWT_SECRET || crypto.randomBytes(32).toString('hex'),
      };
      writeDb(parsed);
    }
    cachedDb = parsed;
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    writeDb(seed);
    return seed;
  }
}

function writeDb(db) {
  cachedDb = db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const serialized = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_PATH}.${process.pid}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');

  let renamed = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(tmpPath, DB_PATH);
      renamed = true;
      break;
    } catch (err) {
      if (err?.code !== 'EPERM' && err?.code !== 'EBUSY' && err?.code !== 'EACCES') {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // Ignore cleanup failure
        }
        throw err;
      }
      // On Windows, brief AV/indexer handle locks cause EPERM on renameSync; fallback to direct write on final retry.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (attempt + 1));
    }
  }
  if (!renamed) {
    try {
      fs.writeFileSync(DB_PATH, serialized, 'utf8');
    } finally {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

/**
 * Lightweight parser for Supabase join projection strings such as:
 *   "*, profiles(id, full_name, verification_status), distributor_products(*)"
 *   "*, founder:profiles!mentor_requests_founder_id_fkey(id, full_name, email, city, state)"
 */
function parseRelationsFromSelect(selectStr) {
  if (!selectStr || selectStr.trim() === '*') return [];
  const relations = [];
  let depth = 0;
  let tokenStart = 0;
  const parts = [];
  for (let i = 0; i < selectStr.length; i++) {
    const ch = selectStr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(selectStr.slice(tokenStart, i).trim());
      tokenStart = i + 1;
    }
  }
  parts.push(selectStr.slice(tokenStart).trim());

  for (const part of parts) {
    const match = part.match(/^([a-zA-Z0-9_]+)(?::([a-zA-Z0-9_]+))?(?:!([a-zA-Z0-9_]+))?\(([\s\S]*)\)$/);
    if (!match) continue;
    const [, aliasOrTable, targetTable, fkeyHint, innerSelect] = match;
    relations.push({
      propName: aliasOrTable,
      targetTable: targetTable || aliasOrTable,
      fkeyHint: fkeyHint || '',
      innerSelect: innerSelect.trim(),
    });
  }
  return relations;
}

function projectColumns(row, fieldsCsv) {
  if (!row) return null;
  if (!fieldsCsv || fieldsCsv === '*') return { ...row };
  const nested = parseRelationsFromSelect(fieldsCsv);
  const directFields = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= fieldsCsv.length; i++) {
    const ch = fieldsCsv[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if ((i === fieldsCsv.length || ch === ',') && depth === 0) {
      const piece = fieldsCsv.slice(start, i).trim();
      if (piece && !piece.includes('(')) directFields.push(piece);
      start = i + 1;
    }
  }
  if (directFields.includes('*')) return { ...row };
  const out = {};
  for (const f of directFields) {
    if (f in row) out[f] = row[f];
  }
  if (nested.length === 0 && directFields.length === 0) return { ...row };
  return out;
}

function attachRelations(db, tableName, row, selectStr) {
  if (!row) return null;
  const relations = parseRelationsFromSelect(selectStr);
  const base = projectColumns(row, selectStr);

  for (const rel of relations) {
    const targetRows = db[rel.targetTable] || [];
    if (rel.targetTable === 'profiles') {
      let lookupId = row.user_id ?? row.id;
      if (rel.fkeyHint.includes('founder_id') || rel.propName === 'founder') {
        lookupId = row.founder_id;
      }
      const match = targetRows.find((r) => r.id === lookupId) || null;
      base[rel.propName] = match ? attachRelations(db, 'profiles', match, rel.innerSelect) : null;
    } else if (rel.targetTable === 'mentors') {
      const match = targetRows.find((r) => r.id === row.mentor_id) || null;
      base[rel.propName] = match ? attachRelations(db, 'mentors', match, rel.innerSelect) : null;
    } else if (rel.targetTable === 'distributors') {
      const match = targetRows.find((r) => r.id === row.distributor_id) || null;
      base[rel.propName] = match
        ? attachRelations(db, 'distributors', match, rel.innerSelect)
        : null;
    } else if (rel.targetTable === 'mentor_domains' && tableName === 'mentors') {
      const list = targetRows.filter((r) => r.mentor_id === row.id);
      base[rel.propName] = list.map((item) =>
        attachRelations(db, 'mentor_domains', item, rel.innerSelect)
      );
    } else if (rel.targetTable === 'distributor_products' && tableName === 'distributors') {
      const list = targetRows.filter((r) => r.distributor_id === row.id);
      base[rel.propName] = list.map((item) =>
        attachRelations(db, 'distributor_products', item, rel.innerSelect)
      );
    } else if (rel.targetTable === 'founder_products' && tableName === 'founder_profiles') {
      const list = targetRows.filter((r) => r.founder_id === row.user_id);
      base[rel.propName] = list.map((item) =>
        attachRelations(db, 'founder_products', item, rel.innerSelect)
      );
    } else if (rel.targetTable === 'founder_profiles' && tableName === 'founder_products') {
      const match = targetRows.find((r) => r.id === row.founder_profile_id || r.user_id === row.founder_id) || null;
      base[rel.propName] = match ? attachRelations(db, 'founder_profiles', match, rel.innerSelect) : null;
    }
  }
  return base;
}

class LocalQueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.op = 'select';
    this.selectStr = '*';
    this.payload = null;
    this.upsertOpts = null;
    this.filters = [];
    this.orderBys = [];
    this.limitCount = null;
    this.returnMode = 'many'; // 'many' | 'single' | 'maybeSingle'
    this.shouldReturnRows = false;
  }

  select(columns = '*') {
    if (this.op === 'select') {
      this.selectStr = columns;
    } else {
      this.shouldReturnRows = true;
      this.selectStr = columns;
    }
    return this;
  }

  insert(values) {
    this.op = 'insert';
    this.payload = Array.isArray(values) ? values : [values];
    return this;
  }

  upsert(values, options = {}) {
    this.op = 'upsert';
    this.payload = Array.isArray(values) ? values : [values];
    this.upsertOpts = options;
    return this;
  }

  update(patch) {
    this.op = 'update';
    this.payload = patch || {};
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col, val) {
    this.filters.push({ type: 'eq', col, val });
    return this;
  }

  neq(col, val) {
    this.filters.push({ type: 'neq', col, val });
    return this;
  }

  in(col, values) {
    this.filters.push({ type: 'in', col, values: Array.isArray(values) ? values : [] });
    return this;
  }

  gte(col, val) {
    this.filters.push({ type: 'gte', col, val });
    return this;
  }

  lte(col, val) {
    this.filters.push({ type: 'lte', col, val });
    return this;
  }

  gt(col, val) {
    this.filters.push({ type: 'gt', col, val });
    return this;
  }

  lt(col, val) {
    this.filters.push({ type: 'lt', col, val });
    return this;
  }

  is(col, val) {
    this.filters.push({ type: 'is', col, val });
    return this;
  }

  ilike(col, pattern) {
    this.filters.push({ type: 'ilike', col, val: String(pattern || '') });
    return this;
  }

  order(col, { ascending = true } = {}) {
    this.orderBys.push({ col, ascending });
    return this;
  }

  limit(n) {
    this.limitCount = Number(n);
    return this;
  }

  single() {
    this.returnMode = 'single';
    this.shouldReturnRows = true;
    return this;
  }

  maybeSingle() {
    this.returnMode = 'maybeSingle';
    this.shouldReturnRows = true;
    return this;
  }

  _matches(row) {
    return this.filters.every((f) => {
      if (f.type === 'eq') return row[f.col] === f.val;
      if (f.type === 'neq') return row[f.col] !== f.val;
      if (f.type === 'in') return f.values.includes(row[f.col]);
      if (f.type === 'gte') return (row[f.col] ?? '') >= f.val;
      if (f.type === 'lte') return (row[f.col] ?? '') <= f.val;
      if (f.type === 'gt') return (row[f.col] ?? '') > f.val;
      if (f.type === 'lt') return (row[f.col] ?? '') < f.val;
      if (f.type === 'is') {
        if (f.val === null) return row[f.col] === null || row[f.col] === undefined;
        return row[f.col] === f.val;
      }
      if (f.type === 'ilike') {
        const needle = f.val.replace(/%/g, '').toLowerCase();
        return String(row[f.col] || '').toLowerCase().includes(needle);
      }
      return true;
    });
  }

  _applyOrderAndLimit(rows) {
    let out = [...rows];
    if (this.orderBys.length > 0) {
      out.sort((a, b) => {
        for (const { col, ascending } of this.orderBys) {
          const av = a[col] ?? '';
          const bv = b[col] ?? '';
          if (av !== bv) {
            const cmp = av < bv ? -1 : 1;
            return ascending ? cmp : -cmp;
          }
        }
        return 0;
      });
    }
    if (Number.isFinite(this.limitCount) && this.limitCount >= 0) {
      out = out.slice(0, this.limitCount);
    }
    return out;
  }

  _execute() {
    try {
      const db = readDb();
      if (!ALL_TABLES.includes(this.tableName)) {
        return { data: null, error: { message: `Unknown table: ${this.tableName}`, code: '42P01' } };
      }

      const now = new Date().toISOString();
      const table = db[this.tableName];

      if (this.op === 'select') {
        const filtered = table.filter((r) => this._matches(r));
        const ordered = this._applyOrderAndLimit(filtered);
        const projected = ordered.map((r) => attachRelations(db, this.tableName, r, this.selectStr));

        if (this.returnMode === 'single') {
          if (projected.length === 0) {
            return { data: null, error: { message: 'Row not found', code: 'PGRST116' } };
          }
          return { data: projected[0], error: null };
        }
        if (this.returnMode === 'maybeSingle') {
          return { data: projected[0] || null, error: null };
        }
        return { data: projected, error: null };
      }

const PRIMARY_KEY_BY_TABLE = {
  businesses: 'business_id',
  daily_stock_records: 'record_id',
  production_batches: 'batch_id',
  product_recipes: 'recipe_id',
  raw_materials: 'material_id',
  employees: 'employee_id',
  utility_bills: 'bill_id',
  expense_categories: 'category_id',
  admin_audit_logs: 'audit_id',
};

function ensurePrimaryKey(tableName, item) {
  const generatedId = item.id || crypto.randomUUID();
  const customPk = PRIMARY_KEY_BY_TABLE[tableName];
  if (customPk && !item[customPk]) {
    return { id: generatedId, [customPk]: generatedId, ...item };
  }
  return { id: generatedId, ...item };
}

      if (this.op === 'insert') {
        const inserted = [];
        for (const item of this.payload) {
          const row = {
            ...ensurePrimaryKey(this.tableName, item),
            created_at: item.created_at || now,
            updated_at: item.updated_at || now,
          };

          if (this.tableName === 'profiles' && table.some((r) => r.email === row.email)) {
            return { data: null, error: { message: 'Duplicate email address.', code: '23505' } };
          }
          if (
            this.tableName === 'mentor_domains' &&
            table.some((r) => r.mentor_id === row.mentor_id && r.domain_id === row.domain_id)
          ) {
            return {
              data: null,
              error: { message: 'Duplicate mentor-domain relationship.', code: '23505' },
            };
          }
          if (
            ['founder_profiles', 'mentors', 'distributors'].includes(this.tableName) &&
            table.some((r) => r.user_id === row.user_id)
          ) {
            return {
              data: null,
              error: { message: `Profile already exists in ${this.tableName}`, code: '23505' },
            };
          }

          table.push(row);
          inserted.push(row);
        }
        writeDb(db);
        const out = inserted.map((r) => attachRelations(db, this.tableName, r, this.selectStr));
        if (this.returnMode === 'single') return { data: out[0] || null, error: null };
        if (this.returnMode === 'maybeSingle') return { data: out[0] || null, error: null };
        return { data: this.shouldReturnRows ? out : inserted, error: null };
      }

      if (this.op === 'upsert') {
        const conflictCols = String(this.upsertOpts?.onConflict || 'id')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const affected = [];

        for (const item of this.payload) {
          const idx = table.findIndex((existing) =>
            conflictCols.every((col) => existing[col] !== undefined && existing[col] === item[col])
          );
          if (idx >= 0) {
            table[idx] = {
              ...table[idx],
              ...item,
              updated_at: now,
            };
            affected.push(table[idx]);
          } else {
            const newRow = {
              ...ensurePrimaryKey(this.tableName, item),
              created_at: item.created_at || now,
              updated_at: now,
            };
            table.push(newRow);
            affected.push(newRow);
          }
        }
        writeDb(db);
        const out = affected.map((r) => attachRelations(db, this.tableName, r, this.selectStr));
        if (this.returnMode === 'single' || this.returnMode === 'maybeSingle') {
          return { data: out[0] || null, error: null };
        }
        return { data: out, error: null };
      }

      if (this.op === 'update') {
        const updated = [];
        for (let i = 0; i < table.length; i++) {
          if (this._matches(table[i])) {
            table[i] = {
              ...table[i],
              ...this.payload,
              updated_at: now,
            };
            updated.push(table[i]);
          }
        }
        writeDb(db);
        const out = updated.map((r) => attachRelations(db, this.tableName, r, this.selectStr));
        if (this.returnMode === 'single') {
          if (out.length === 0) {
            return { data: null, error: { message: 'Row not found', code: 'PGRST116' } };
          }
          return { data: out[0], error: null };
        }
        if (this.returnMode === 'maybeSingle') {
          return { data: out[0] || null, error: null };
        }
        return { data: out, error: null };
      }

      if (this.op === 'delete') {
        const remaining = [];
        const removed = [];
        for (const row of table) {
          if (this._matches(row)) {
            removed.push(row);
          } else {
            remaining.push(row);
          }
        }
        db[this.tableName] = remaining;
        writeDb(db);
        return { data: removed, error: null };
      }

      return { data: null, error: null };
    } catch (err) {
      return { data: null, error: { message: err?.message || 'Database error' } };
    }
  }

  then(onFulfilled, onRejected) {
    return Promise.resolve(this._execute()).then(onFulfilled, onRejected);
  }
}

export function createLocalSupabaseClient() {
  return {
    from(tableName) {
      return new LocalQueryBuilder(tableName);
    },
    auth: {
      admin: {
        async createUser({ email, password, user_metadata = {} }) {
          const cleanEmail = String(email || '').trim().toLowerCase();
          if (!cleanEmail || !password) {
            return { data: null, error: { message: 'Email and password are required.' } };
          }
          const db = readDb();
          if (db.auth_users.some((u) => u.email.toLowerCase() === cleanEmail)) {
            return {
              data: null,
              error: { message: 'User already registered with this email address.' },
            };
          }
          const id = crypto.randomUUID();
          const newUser = {
            id,
            email: cleanEmail,
            password_hash: hashPassword(password),
            user_metadata,
            created_at: new Date().toISOString(),
          };
          db.auth_users.push(newUser);
          writeDb(db);
          return {
            data: {
              user: {
                id,
                email: cleanEmail,
                user_metadata,
                created_at: newUser.created_at,
              },
            },
            error: null,
          };
        },
        async updateUserById(userId, { password, user_metadata } = {}) {
          const db = readDb();
          const user = db.auth_users.find((u) => u.id === userId);
          if (!user) return { data: null, error: { message: 'User not found.' } };
          if (password) user.password_hash = hashPassword(password);
          if (user_metadata) user.user_metadata = { ...user.user_metadata, ...user_metadata };
          writeDb(db);
          return { data: { user }, error: null };
        },
        async deleteUser(userId) {
          const db = readDb();
          db.auth_users = db.auth_users.filter((u) => u.id !== userId);
          writeDb(db);
          return { data: {}, error: null };
        },
      },
      async signInWithPassword({ email, password }) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const db = readDb();
        const user = db.auth_users.find((u) => u.email.toLowerCase() === cleanEmail);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return { data: null, error: { message: 'Invalid login credentials' } };
        }
        const nowSec = Math.floor(Date.now() / 1000);
        const expiresAt = nowSec + 7 * 24 * 3600;
        const accessToken = signToken(
          { sub: user.id, email: user.email, iat: nowSec, exp: expiresAt },
          db.meta.jwtSecret
        );
        const refreshToken = signToken(
          { sub: user.id, type: 'refresh', iat: nowSec, exp: nowSec + 30 * 24 * 3600 },
          db.meta.jwtSecret
        );
        return {
          data: {
            user: {
              id: user.id,
              email: user.email,
              user_metadata: user.user_metadata || {},
            },
            session: {
              access_token: accessToken,
              refresh_token: refreshToken,
              expires_at: expiresAt,
            },
          },
          error: null,
        };
      },
      async refreshSession({ refresh_token } = {}) {
        const db = readDb();
        const payload = verifyToken(refresh_token, db.meta.jwtSecret);
        if (!payload?.sub) {
          return { data: null, error: { message: 'Invalid refresh token' } };
        }
        const user = db.auth_users.find((u) => u.id === payload.sub);
        if (!user) {
          return { data: null, error: { message: 'User not found' } };
        }
        const nowSec = Math.floor(Date.now() / 1000);
        const expiresAt = nowSec + 7 * 24 * 3600;
        const accessToken = signToken(
          { sub: user.id, email: user.email, iat: nowSec, exp: expiresAt },
          db.meta.jwtSecret
        );
        const nextRefresh = signToken(
          { sub: user.id, type: 'refresh', iat: nowSec, exp: nowSec + 30 * 24 * 3600 },
          db.meta.jwtSecret
        );
        return {
          data: {
            user: { id: user.id, email: user.email, user_metadata: user.user_metadata || {} },
            session: {
              access_token: accessToken,
              refresh_token: nextRefresh,
              expires_at: expiresAt,
            },
          },
          error: null,
        };
      },
      async getUser(token) {
        const db = readDb();
        const payload = verifyToken(token, db.meta.jwtSecret);
        if (!payload?.sub) {
          return { data: null, error: { message: 'Invalid or expired JWT' } };
        }
        const user = db.auth_users.find((u) => u.id === payload.sub);
        if (!user) {
          return { data: null, error: { message: 'User not found' } };
        }
        return {
          data: {
            user: {
              id: user.id,
              email: user.email,
              user_metadata: user.user_metadata || {},
            },
          },
          error: null,
        };
      },
      async resetPasswordForEmail(email) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const db = readDb();
        const exists = db.auth_users.some((u) => u.email.toLowerCase() === cleanEmail);
        if (!exists) {
          return { error: { message: 'No registered user matches that email address.' } };
        }
        return { error: null };
      },
    },
  };
}

export function getLocalDbPath() {
  return DB_PATH;
}
