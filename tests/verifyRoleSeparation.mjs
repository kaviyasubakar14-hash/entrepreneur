import assert from 'node:assert/strict';
import {
  interpretVoiceNavigationCommand,
} from '../src/services/voiceNavigationEngine.js';

// Pure JS assertions replicating ROLE_HOME_ROUTE & isRouteAllowedForRole logic check
// Note: store.jsx imports JSX/React/apiClient; let's import or verify voiceNavigationEngine + route permissions directly.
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

test('1. Voice Navigator resolves role-specific dashboard for each role', () => {
  const founderDash = interpretVoiceNavigationCommand('Open dashboard', {
    isAuthenticated: true,
    role: 'founder',
    currentPath: '/profile',
    language: 'en',
  });
  assert.equal(founderDash.action, 'NAVIGATE');
  assert.equal(founderDash.route, '/founder-hub');

  const mentorDash = interpretVoiceNavigationCommand('Open dashboard', {
    isAuthenticated: true,
    role: 'mentor',
    currentPath: '/profile',
    language: 'en',
  });
  assert.equal(mentorDash.action, 'NAVIGATE');
  assert.equal(mentorDash.route, '/mentor-hub');

  const distDash = interpretVoiceNavigationCommand('Open dashboard', {
    isAuthenticated: true,
    role: 'distributor',
    currentPath: '/profile',
    language: 'en',
  });
  assert.equal(distDash.action, 'NAVIGATE');
  assert.equal(distDash.route, '/distributor-hub');

  const adminDash = interpretVoiceNavigationCommand('Open dashboard', {
    isAuthenticated: true,
    role: 'admin',
    currentPath: '/profile',
    language: 'en',
  });
  assert.equal(adminDash.action, 'NAVIGATE');
  assert.equal(adminDash.route, '/admin');
});

test('2. Mentor cannot navigate to Founder Hub, Inventory, Compliance, or Distributor Hub', () => {
  const mentorCtx = {
    isAuthenticated: true,
    role: 'mentor',
    currentPath: '/mentor-hub',
    language: 'en',
  };

  for (const cmd of [
    'Open founder hub',
    'Open compliance',
    'Open inventory',
    'Open distributor hub',
    'Open admin',
  ]) {
    const res = interpretVoiceNavigationCommand(cmd, mentorCtx);
    assert.equal(res.action, 'ACCESS_DENIED', `Expected ACCESS_DENIED for mentor cmd: ${cmd}`);
    assert.equal(res.route, null);
  }

  // Mentor CAN access mentor-specific views
  assert.equal(
    interpretVoiceNavigationCommand('Open startup progress', mentorCtx).route,
    '/mentor/mentees'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open mentor profile', mentorCtx).route,
    '/mentor/profile'
  );
});

test('3. Distributor cannot navigate to Founder Hub, Compliance, or Mentor Hub', () => {
  const distCtx = {
    isAuthenticated: true,
    role: 'distributor',
    currentPath: '/distributor-hub',
    language: 'en',
  };

  for (const cmd of [
    'Open founder hub',
    'Open compliance',
    'Open mentor hub',
    'Open startup progress',
    'Open admin',
  ]) {
    const res = interpretVoiceNavigationCommand(cmd, distCtx);
    assert.equal(res.action, 'ACCESS_DENIED', `Expected ACCESS_DENIED for distributor cmd: ${cmd}`);
    assert.equal(res.route, null);
  }

  // Distributor CAN access catalogue & company profile
  assert.equal(
    interpretVoiceNavigationCommand('Open product catalogue', distCtx).route,
    '/distributor/catalogue'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open company profile', distCtx).route,
    '/distributor/profile'
  );
});

test('4. Founder cannot access Mentor Hub, Startup Progress, Distributor Hub, Distributor Catalogue, or Admin', () => {
  const founderCtx = {
    isAuthenticated: true,
    role: 'founder',
    currentPath: '/founder-hub',
    language: 'en',
  };

  for (const cmd of [
    'Open mentor hub',
    'Open startup progress',
    'Open mentor profile',
    'Open distributor hub',
    'Open product catalogue',
    'Open distributor profile',
    'Open admin',
  ]) {
    const res = interpretVoiceNavigationCommand(cmd, founderCtx);
    assert.equal(res.action, 'ACCESS_DENIED', `Expected ACCESS_DENIED for founder cmd: ${cmd}`);
    assert.equal(res.route, null);
  }

  // Founder CAN access discovery routes
  assert.equal(
    interpretVoiceNavigationCommand('Open Mentor Connect', founderCtx).route,
    '/mentor/discover'
  );
  assert.equal(
    interpretVoiceNavigationCommand('Open compliance', founderCtx).route,
    '/founder-hub/compliance'
  );
});

console.log(`\nAll ${passed}/4 Role Separation Voice/RBAC tests PASSED.`);
