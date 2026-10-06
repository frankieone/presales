/**
 * Part 3: does an imported CHECK_RESULTS actually COUNT toward a check result?
 * Runs the V1 update+verify with a proper entity body on a freshly imported entity,
 * and confirms whether V1 and V2 entities are visible to each other.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const OUT = './.check-results-probe-verify';
mkdirSync(OUT, { recursive: true });
const env = {};
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}
const host = (env.FRANKIE_API_BASE_URL || 'https://api.uat.frankie.one').replace(/\/$/, '');
const V1 = `${host}/compliance/v1.2`;
const headers = { 'Content-Type': 'application/json', 'X-Frankie-CustomerID': env.FRANKIE_CUSTOMER_ID, api_key: env.FRANKIE_API_KEY };
if (env.FRANKIE_CUSTOMER_CHILD_ID) headers['X-Frankie-CustomerChildID'] = env.FRANKIE_CUSTOMER_CHILD_ID;
const stamp = String(process.hrtime.bigint()).slice(-8);

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { _raw: text.slice(0, 1500) }; }
  return { status: res.status, data };
}
const save = (n, o) => writeFileSync(`${OUT}/${n}.json`, JSON.stringify(o, null, 2));

const person = (suffix) => ({
  customerReference: `cr-verify-${suffix}`,
  name: { givenName: 'Quillon', familyName: `Braxmoor${suffix}` },
  dateOfBirth: { dateOfBirth: '1974-03-14' },
  addresses: [{ country: 'AUS', addressType: 'RESIDENTIAL', streetNumber: '19', streetName: 'Wattletree', streetType: 'Road', town: 'Armadale', state: 'VIC', postalCode: '3143' }],
});

const CHECKS = [
  { type: 'name', source: 'LegacyVendorAlpha', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'dob', source: 'LegacyVendorAlpha', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'address', source: 'LegacyVendorBeta', result: 'PASS', index: 0, date: '2024-06-01T00:00:00.000Z', service: 'beta-idv' },
  { type: 'name', source: 'LegacyVendorBeta', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'beta-idv' },
];
const extraData = () => {
  const k = [];
  CHECKS.forEach((c, i) => { for (const [a, v] of Object.entries(c)) k.push({ kvpKey: `check.${i}.${a}`, kvpValue: String(v) }); });
  return k;
};

function summarise(tag, data) {
  const cs = data.checkSummary || data.entityResult?.checkSummary || {};
  const kyc = data.checkEntityResults?.kyc || data.entityResult?.checkEntityResults?.kyc;
  console.log(`  [${tag}] resultState:`, cs.resultState, '| risk:', cs.risk?.riskLevel ?? cs.riskLevel);
  console.log(`  [${tag}] checkCounts:`, JSON.stringify(cs.checkCounts || {}));
  if (kyc) {
    console.log(`  [${tag}] kyc.verified:`, JSON.stringify({
      name: kyc.nameMatch?.length ?? kyc.name?.length,
      address: kyc.addressMatch?.length ?? kyc.address?.length,
      dob: kyc.dobMatch?.length ?? kyc.dob?.length,
    }));
  }
  const blob = JSON.stringify(data);
  const hits = ['LegacyVendorAlpha', 'LegacyVendorBeta', 'alpha-idv', 'beta-idv'].filter((s) => blob.includes(s));
  console.log(`  [${tag}] imported markers echoed in result:`, hits.length ? JSON.stringify(hits) : 'NONE');
  return { resultState: cs.resultState, checkCounts: cs.checkCounts, importedMarkers: hits };
}

const out = {};

// Control: same person, NO import.
console.log('\n' + '='.repeat(72) + '\nCONTROL: V1 create+verify, no imported results\n' + '='.repeat(72));
const ctlCreate = await call('POST', `${V1}/entity`, person(stamp + 'C'));
const ctlId = ctlCreate.data.entity?.entityId ?? ctlCreate.data.entityId;
console.log('create:', ctlCreate.status, ctlId);
const ctlVerify = await call('POST', `${V1}/entity/${ctlId}/verify/profile/full`, { entity: { entityId: ctlId } });
save('control-verify', ctlVerify);
console.log('verify:', ctlVerify.status);
out.control = ctlVerify.status < 400 ? summarise('control', ctlVerify.data) : { error: ctlVerify.data };
if (ctlVerify.status >= 400) console.log('  err:', JSON.stringify(ctlVerify.data).slice(0, 500));

// Imported: same person WITH CHECK_RESULTS.
console.log('\n' + '='.repeat(72) + '\nIMPORTED: V1 create+verify, WITH imported CHECK_RESULTS\n' + '='.repeat(72));
const impEntity = { ...person(stamp + 'I'), identityDocs: [{ idType: 'CHECK_RESULTS', country: 'AUS', extraData: extraData() }] };
const impCreate = await call('POST', `${V1}/entity`, impEntity);
const impId = impCreate.data.entity?.entityId ?? impCreate.data.entityId;
console.log('create:', impCreate.status, impId);
const impVerify = await call('POST', `${V1}/entity/${impId}/verify/profile/full`, { entity: { entityId: impId } });
save('imported-verify', impVerify);
console.log('verify:', impVerify.status);
out.imported = impVerify.status < 400 ? summarise('imported', impVerify.data) : { error: impVerify.data };
if (impVerify.status >= 400) console.log('  err:', JSON.stringify(impVerify.data).slice(0, 500));

// Is the CHECK_RESULTS doc now locked (docs say it locks once a check has used it)?
console.log('\n--- is the CHECK_RESULTS doc locked after the check? (docs say it should be) ---');
const relock = await call('POST', `${V1}/entity/${impId}`, {
  entity: { entityId: impId, identityDocs: [{ idType: 'CHECK_RESULTS', country: 'AUS', extraData: extraData() }] },
});
save('relock-attempt', relock);
console.log('  update-with-CHECK_RESULTS-after-check status:', relock.status, '|', relock.data.errorMsg || '(ok)');
out.lockAfterCheck = { status: relock.status, errorMsg: relock.data.errorMsg };

// Cross-surface visibility.
console.log('\n' + '='.repeat(72) + '\nCROSS-SURFACE: can V2 see a V1 entity, and vice versa?\n' + '='.repeat(72));
const v2SeesV1 = await call('GET', `${host}/v2/individuals/${impId}`);
save('v2-sees-v1', v2SeesV1);
console.log('  GET /v2/individuals/<v1 entityId>:', v2SeesV1.status, v2SeesV1.data.errorMsg || '');
const v2New = await call('POST', `${host}/v2/individuals`, {
  individual: {
    name: { givenName: 'Quillon', familyName: `Braxmoor${stamp}X` },
    dateOfBirth: { year: '1974', month: '03', day: '14' },
    consents: [{ type: 'GENERAL' }],
  },
});
const v2Id = v2New.data.individual?.entityId;
console.log('  created V2 entity:', v2New.status, v2Id);
const v1SeesV2 = await call('GET', `${V1}/entity/${v2Id}/full`);
save('v1-sees-v2', v1SeesV2);
console.log('  GET /compliance/v1.2/entity/<v2 entityId>/full:', v1SeesV2.status, v1SeesV2.data.errorMsg || '');
out.crossSurface = {
  v1EntityId: impId,
  v2EntityId: v2Id,
  v2SeesV1: v2SeesV1.status,
  v1SeesV2: v1SeesV2.status,
};

save('_summary', out);
console.log('\n' + '='.repeat(72) + '\nSUMMARY\n' + '='.repeat(72));
console.log(JSON.stringify(out, null, 2));
