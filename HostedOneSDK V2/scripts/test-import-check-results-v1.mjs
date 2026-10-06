/**
 * Part 2 of the CHECK_RESULTS probe.
 *
 * The V1 docs say FrankieOne CONVERTS multiple "check.<n>.<attr>" KVPs into the single
 * "checks" raw.json.base64 KVP on ingest, and REJECTS malformed check results outright.
 * Either behaviour appearing is proof the import logic actually ran; neither appearing
 * means the CHECK_RESULTS document was just stored as an inert blob.
 *
 * Tests:
 *   A. Create via V1 /entity with documented extraData CHECK_RESULTS -> did it convert?
 *   B. Create via V1 with a malformed CHECK_RESULTS -> did it reject?
 *   C. Run a V2 workflow on the V1-created entity -> are imported results honoured?
 *   D. Read the V2-created entities through V1 -> did customAttributes become extraData?
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const OUT = process.env.OUT_DIR || './.check-results-probe-v1';
mkdirSync(OUT, { recursive: true });

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}
const host = (env.FRANKIE_API_BASE_URL || 'https://api.uat.frankie.one').replace(/\/$/, '');
const V1 = `${host}/compliance/v1.2`;
const headers = {
  'Content-Type': 'application/json',
  'X-Frankie-CustomerID': env.FRANKIE_CUSTOMER_ID,
  api_key: env.FRANKIE_API_KEY,
};
if (env.FRANKIE_CUSTOMER_CHILD_ID) headers['X-Frankie-CustomerChildID'] = env.FRANKIE_CUSTOMER_CHILD_ID;

const WORKFLOW = process.env.WORKFLOW || 'AUS-Basic2V-TwoPlus';
const stamp = String(process.hrtime.bigint()).slice(-8);

async function call(method, url, body) {
  const res = await fetch(url, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { _raw: text.slice(0, 2000) }; }
  return { status: res.status, data };
}
const save = (n, o) => writeFileSync(`${OUT}/${n}.json`, JSON.stringify(o, null, 2));

// Two distinct external sources, since "TwoPlus" wants two independent verifications.
const CHECKS_MULTI = [
  { type: 'name', source: 'LegacyVendorAlpha', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'dob', source: 'LegacyVendorAlpha', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'alpha-idv' },
  { type: 'address', source: 'LegacyVendorBeta', result: 'PASS', index: 0, date: '2024-06-01T00:00:00.000Z', service: 'beta-idv' },
  { type: 'name', source: 'LegacyVendorBeta', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'beta-idv' },
];

function extraDataMulti(checks) {
  const kvps = [];
  checks.forEach((c, i) => {
    for (const [k, v] of Object.entries(c)) kvps.push({ kvpKey: `check.${i}.${k}`, kvpValue: String(v) });
  });
  return kvps;
}

function v1Entity(suffix, extraData) {
  const e = {
    customerReference: `checkresults-probe-${suffix}`,
    name: { givenName: 'Quillon', familyName: `Braxmoor${suffix}` },
    dateOfBirth: { dateOfBirth: '1974-03-14' },
    addresses: [
      {
        country: 'AUS',
        addressType: 'RESIDENTIAL',
        streetNumber: '19',
        streetName: 'Wattletree',
        streetType: 'Road',
        town: 'Armadale',
        state: 'VIC',
        postalCode: '3143',
      },
    ],
  };
  if (extraData) e.identityDocs = [{ idType: 'CHECK_RESULTS', country: 'AUS', extraData }];
  return e;
}

function reportDocs(label, docs) {
  const cr = (docs || []).filter((d) => d.idType === 'CHECK_RESULTS');
  console.log(`  ${label}: ${(docs || []).length} docs, ${cr.length} CHECK_RESULTS`);
  for (const d of cr) {
    const keys = (d.extraData || []).map((k) => k.kvpKey);
    const single = (d.extraData || []).find((k) => k.kvpKey === 'checks');
    console.log('    documentId :', d.documentId);
    console.log('    kvpKeys    :', JSON.stringify(keys));
    if (single) {
      console.log('    >>> CONVERTED to single "checks" KVP, type:', single.kvpType);
      try {
        console.log('    >>> decoded:', Buffer.from(single.kvpValue, 'base64').toString('utf8').replace(/\s+/g, ' '));
      } catch { /* not base64 */ }
    } else {
      console.log('    >>> NO single "checks" KVP present — no conversion happened');
    }
  }
  return cr;
}

const summary = {};

// ---------- A: documented V1 multi-KVP import ----------
console.log('\n' + '='.repeat(72) + '\nA. V1 create with documented CHECK_RESULTS extraData\n' + '='.repeat(72));
const a = await call('POST', `${V1}/entity`, v1Entity(stamp, extraDataMulti(CHECKS_MULTI)));
save('A-v1-create', a);
console.log('status:', a.status);
if (a.status >= 400) {
  console.log('  errorMsg:', a.data.errorMsg || a.data.message);
  console.log('  details :', JSON.stringify(a.data.details || a.data).slice(0, 1000));
}
const aId = a.data.entityId || a.data.entity?.entityId;
console.log('entityId:', aId);
const aDocs = reportDocs('in create response', a.data.identityDocs || a.data.entity?.identityDocs);
summary.A = { status: a.status, entityId: aId, converted: aDocs.some((d) => (d.extraData || []).some((k) => k.kvpKey === 'checks')) };

// Re-read through V1 full, in case conversion is only visible on read.
if (aId) {
  const aFull = await call('GET', `${V1}/entity/${aId}/full`);
  save('A-v1-read-full', aFull);
  console.log('re-read status:', aFull.status);
  const d = reportDocs('on re-read', aFull.data.identityDocs || aFull.data.entity?.identityDocs);
  summary.A.convertedOnRead = d.some((x) => (x.extraData || []).some((k) => k.kvpKey === 'checks'));
}

// ---------- B: malformed via V1 (should be rejected per docs) ----------
console.log('\n' + '='.repeat(72) + '\nB. V1 create with MALFORMED CHECK_RESULTS (docs say this must fail)\n' + '='.repeat(72));
const b = await call('POST', `${V1}/entity`, v1Entity(stamp + 'M', [
  { kvpKey: 'check.0.type', kvpValue: 'not_a_real_check_type' },
  { kvpKey: 'check.0.source', kvpValue: 'x' },
]));
save('B-v1-malformed', b);
console.log('status:', b.status, b.status >= 400 ? '(REJECTED — validation is live)' : '(ACCEPTED — validation NOT running)');
console.log('  errorMsg:', b.data.errorMsg || b.data.message || '(none)');
summary.B = { status: b.status, rejected: b.status >= 400, errorMsg: b.data.errorMsg || b.data.message };

// ---------- C: run a V2 workflow on the V1-created entity ----------
if (aId) {
  console.log('\n' + '='.repeat(72) + `\nC. Run V2 workflow ${WORKFLOW} on the V1-imported entity\n` + '='.repeat(72));
  const exec = await call('POST', `${host}/v2/individuals/${aId}/serviceprofiles/KYC/workflows/${WORKFLOW}/execute`, {});
  save('C-v2-exec', exec);
  console.log('exec status:', exec.status);
  if (exec.status >= 400) console.log('  body:', JSON.stringify(exec.data).slice(0, 600));
  await new Promise((r) => setTimeout(r, 12000));
  const after = await call('GET', `${host}/v2/individuals/${aId}`);
  save('C-v2-after', after);
  for (const sp of after.data.serviceProfiles || []) {
    for (const ws of sp.workflowSummaries || []) {
      console.log('  workflow:', ws.workflowName, '|', ws.workflowExecutionState, '|', ws.status);
      console.log('  issues  :', JSON.stringify((ws.issues || []).map((i) => i.issue || i.type)));
      summary.C = { state: ws.workflowExecutionState, status: ws.status, issues: (ws.issues || []).map((i) => i.issue || i.type) };
    }
  }
  // Also run the V1 verify, which is what the V1 import docs were written against.
  const v1verify = await call('POST', `${V1}/entity/${aId}/verify/profile/full`, {});
  save('C-v1-verify', v1verify);
  console.log('  V1 verify/profile status:', v1verify.status);
  const cs = v1verify.data.checkSummary || v1verify.data.entityResult?.checkSummary;
  if (cs) {
    console.log('  V1 resultState :', cs.resultState);
    console.log('  V1 checkCounts :', JSON.stringify(cs.checkCounts || cs.counts || {}));
  }
  const blob = JSON.stringify(v1verify.data);
  for (const src of ['LegacyVendorAlpha', 'LegacyVendorBeta']) {
    console.log(`  imported source "${src}" in V1 verify result:`, blob.includes(src) ? 'YES' : 'no');
  }
  summary.C = { ...(summary.C || {}), v1ResultState: cs?.resultState, v1SourcesEchoed: ['LegacyVendorAlpha', 'LegacyVendorBeta'].filter((s) => blob.includes(s)) };
}

// ---------- D: read V2-created entities through V1 ----------
console.log('\n' + '='.repeat(72) + '\nD. Read the V2-created CHECK_RESULTS entities through V1\n' + '='.repeat(72));
let prior = [];
try { prior = JSON.parse(readFileSync('./.check-results-probe/_summary.json', 'utf8')); } catch { console.log('  (no prior V2 summary found)'); }
summary.D = [];
for (const p of prior.filter((x) => x.entityId && x.checkResultsDocsPersisted)) {
  const r = await call('GET', `${V1}/entity/${p.entityId}/full`);
  save(`D-${p.label}`, r);
  console.log(`\n  ${p.label} (${p.entityId}) status ${r.status}`);
  const d = reportDocs('via V1', r.data.identityDocs || r.data.entity?.identityDocs);
  summary.D.push({
    label: p.label,
    status: r.status,
    kvpKeys: d.flatMap((x) => (x.extraData || []).map((k) => k.kvpKey)),
  });
}

save('_summary', summary);
console.log('\n' + '='.repeat(72) + '\nSUMMARY\n' + '='.repeat(72));
console.log(JSON.stringify(summary, null, 2));
console.log(`\nRaw responses in ${OUT}/`);
