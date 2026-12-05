/**
 * @file runAll.js
 * @description Unified automated test runner executing all 7 MediLink Offline test suites (183 assertions).
 */

import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const suites = [
  'tests/unit/portalNavigation.test.js',
  'tests/unit/corePatientReferral.test.js',
  'tests/security/cryptographicSecurity.test.js',
  'tests/qr/protocol.test.js',
  'tests/offline/pwaAndStorage.test.js',
  'tests/offline/syncQueue.test.js',
  'tests/integration/offlineReferralHandoffE2E.test.js'
];

let failed = 0;

for (const suite of suites) {
  console.log(`\n>>> Running ${suite}`);
  const result = spawnSync(process.execPath, [path.join(ROOT_DIR, suite)], {
    cwd: ROOT_DIR,
    stdio: 'inherit'
  });
  if (result.status !== 0) {
    failed++;
    console.error(`<<< FAILED: ${suite} (exit ${result.status})`);
  }
}

console.log(`\n====================================================`);
console.log(`Test Suites Summary: ${suites.length - failed}/${suites.length} passed.`);
console.log(`====================================================`);

if (failed > 0) {
  process.exit(1);
}

