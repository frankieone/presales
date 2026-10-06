/**
 * Part 4: do imported CHECK_RESULTS actually COUNT toward a KYC check?
 * Runs the V1 "two_plus" (2+2) check on an identical unverifiable person, with and
 * without imported PASS results. If the import is honoured the two runs must differ.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const OUT = './.check-results-probe-twoplus';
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
const RESULT_LEVEL = process.env.RESULT_LEVEL || 'summary';

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { _raw: text.slice(0, 1500) }; }
  return { status: res.status, data };
}
const save = (n, o) => writeFileSync(`${OUT}/${n}.json`, JSON.stringify(o, null, 2));

const person = (suffix) => ({
  customerReference: `cr-2plus-${suffix}`,
  name: { givenName: 'Quillon', familyName: `Braxmoor${suffix}` },
  dateOfBirth: { dateOfBirth: '1974-03-14' },
  addresses: [{ country: 'AUS', addressType: 'RESIDENTIAL', streetNumber: '19', streetName: 'Wattletree', streetType: 'Road', town: 'Armadale', state: 'VIC', postalCode: '3143' }],
});

// Enough imported PASSes from two independent sources to satisfy a 2+2 on paper.
const CHECKS = [
  { type: 'name', source: 'LegacyVendorAlpha', result: 'PASS', date: '2025-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'dob', source: 'LegacyVendorAlpha', result: 'PASS', date: '2025-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'address', source: 'LegacyVendorAlpha', result: 'PASS', index: 0, date: '2025-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'name', source: 'LegacyVendorBeta', result: 'PASS', date: '2025-06-01T00:00:00.000Z', service: 'beta-idv' },
  { type: 'dob', source: 'LegacyVendorBeta', result: 'PASS', date: '2025-06-01T00:00:00.000Z', service: 'beta-idv' },
  { type: 'address', source: 'LegacyVendorBeta', result: 'PASS', index: 0, date: '2025-06-01T00:00:00.000Z', service: 'beta-idv' },
];
const extraData = () => {
  const k = [];
  CHECKS.forEach((c, i) => { for (const [a, v] of Object.entries(c)) k.push({ kvpKey: `check.${i}.${a}`, kvpValue: String(v) }); });
  return k;
};

function report(tag, data) {
  const cs = data.checkSummary || {};
  const kyc = data.checkEntityResults?.kyc || {};
  const counts = {};
  for (const key of ['name', 'address', 'dateOfBirth', 'dob', 'government_id']) {
    if (kyc[key]) counts[key] = Array.isArray(kyc[key]) ? kyc[key].length : typeof kyc[key];
  }
  console.log(`  [${tag}] checkStatus :`, cs.checkStatus, '| result:', cs.checkResult ?? cs.resultState);
  console.log(`  [${tag}] issues     :`, JSON.stringify(cs.issues || cs.alertList || []));
  console.log(`  [${tag}] kycCounts  :`, JSON.stringify(counts));
  const blob = JSON.stringify(data);
  const markers = ['LegacyVendorAlpha', 'LegacyVendorBeta', 'alpha-idv', 'beta-idv'].filter((s) => blob.includes(s));
  console.log(`  [${tag}] imported markers echoed:`, markers.length ? JSON.stringify(markers) : 'NONE');
  // Dig for per-source match detail wherever it lives.
  const srcMatches = [];
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (o.source || o.checkSource) srcMatches.push({ source: o.source || o.checkSource, state: o.state || o.result || o.matchState });
    Object.values(o).forEach(walk);
  };
  walk(data);
  const uniq = [...new Set(srcMatches.map((m) => `${m.source}:${m.state}`))].slice(0, 25);
  console.log(`  [${tag}] sources seen:`, JSON.stringify(uniq));
  return { checkStatus: cs.checkStatus, checkResult: cs.checkResult ?? cs.resultState, kycCounts: counts, importedMarkers: markers, sources: uniq };
}

async function scenario(label, withImport) {
  console.log('\n' + '='.repeat(72) + `\n${label}\n` + '='.repeat(72));
  const suffix = stamp + (withImport ? 'I' : 'C');
  const ent = person(suffix);
  if (withImport) ent.identityDocs = [{ idType: 'CHECK_RESULTS', country: 'AUS', extraData: extraData() }];
  const c = await call('POST', `${V1}/entity`, ent);
  const id = c.data.entity?.entityId;
  console.log('create:', c.status, id);
  if (!id) { console.log('  body:', JSON.stringify(c.data).slice(0, 500)); return { label, error: c.data }; }

  const v = await call('POST', `${V1}/entity/${id}/verify/two_plus/${RESULT_LEVEL}?force=true`, { entity: { entityId: id } });
  save(`${withImport ? 'imported' : 'control'}-verify`, v);
  console.log('verify:', v.status);
  if (v.status >= 400) {
    console.log('  err:', JSON.stringify(v.data).slice(0, 600));
    return { label, entityId: id, verifyStatus: v.status, error: v.data.errorMsg, issues: v.data.issues };
  }
  return { label, entityId: id, verifyStatus: v.status, ...report(withImport ? 'imported' : 'control', v.data) };
}

const out = {};
out.control = await scenario('CONTROL: two_plus, NO imported results', false);
out.imported = await scenario('IMPORTED: two_plus, WITH imported CHECK_RESULTS', true);

save('_summary', out);
console.log('\n' + '='.repeat(72) + '\nSUMMARY\n' + '='.repeat(72));
console.log(JSON.stringify(out, null, 2));
const differ = JSON.stringify(out.control?.kycCounts) !== JSON.stringify(out.imported?.kycCounts)
  || out.control?.checkResult !== out.imported?.checkResult
  || (out.imported?.importedMarkers || []).length > 0;
console.log('\nDID THE IMPORT CHANGE THE OUTCOME?', differ ? 'YES' : 'NO');
