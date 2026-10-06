/**
 * Part 5: V2 has a native-looking alternative to CHECK_RESULTS import:
 *   document.isExternallyVerified — "Indicator that this document has been externally
 *   verified outside of Frankie system."
 * Does setting it change a V2 workflow outcome? Compared against an identical baseline.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const OUT = './.check-results-probe-extverified';
mkdirSync(OUT, { recursive: true });
const env = {};
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}
const host = (env.FRANKIE_API_BASE_URL || 'https://api.uat.frankie.one').replace(/\/$/, '');
const headers = { 'Content-Type': 'application/json', 'X-Frankie-CustomerID': env.FRANKIE_CUSTOMER_ID, api_key: env.FRANKIE_API_KEY };
if (env.FRANKIE_CUSTOMER_CHILD_ID) headers['X-Frankie-CustomerChildID'] = env.FRANKIE_CUSTOMER_CHILD_ID;
const WORKFLOW = process.env.WORKFLOW || 'AUS-Basic2V-TwoPlus';
const stamp = String(process.hrtime.bigint()).slice(-8);

async function call(method, path, body) {
  const res = await fetch(host + path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { _raw: text.slice(0, 1500) }; }
  return { status: res.status, data };
}
const save = (n, o) => writeFileSync(`${OUT}/${n}.json`, JSON.stringify(o, null, 2));

// A real UAT-verifiable-shaped licence, so the only variable is isExternallyVerified.
const doc = (externallyVerified) => ({
  type: 'DRIVERS_LICENSE',
  country: 'AUS',
  class: 'IDENTITY',
  primaryIdentifier: '0123456789',
  subdivision: 'VIC',
  ...(externallyVerified === undefined ? {} : { isExternallyVerified: externallyVerified }),
});

const individual = (suffix, externallyVerified) => ({
  name: { givenName: 'Quillon', familyName: `Braxmoor${suffix}` },
  dateOfBirth: { year: '1974', month: '03', day: '14' },
  addresses: [{ type: 'RESIDENTIAL', streetNumber: '19', streetName: 'Wattletree', streetType: 'Road', locality: 'Armadale', subdivision: 'VIC', postalCode: '3143', country: 'AUS' }],
  documents: { IDENTITY: [doc(externallyVerified)] },
  consents: [{ type: 'GENERAL' }, { type: 'DOCS' }],
});

async function scenario(label, externallyVerified) {
  console.log('\n' + '='.repeat(72) + `\n${label}\n` + '='.repeat(72));
  const suffix = stamp + (externallyVerified ? 'E' : 'N');
  const c = await call('POST', '/v2/individuals', { individual: individual(suffix, externallyVerified) });
  save(`${label.replace(/[^a-z0-9]+/gi, '-')}-create`, c);
  const id = c.data.individual?.entityId;
  console.log('create:', c.status, id);
  if (!id) { console.log('  body:', JSON.stringify(c.data).slice(0, 600)); return { label, error: c.data }; }

  // Did the flag persist?
  const read = await call('GET', `/v2/individuals/${id}`);
  save(`${label.replace(/[^a-z0-9]+/gi, '-')}-read`, read);
  const docs = Object.values(read.data.individual?.documents || {}).flat();
  const persisted = docs.map((d) => ({ type: d.type, isExternallyVerified: d.isExternallyVerified }));
  console.log('  persisted docs:', JSON.stringify(persisted));

  const exec = await call('POST', `/v2/individuals/${id}/serviceprofiles/KYC/workflows/${WORKFLOW}/execute`, {});
  console.log('  exec:', exec.status);
  await new Promise((r) => setTimeout(r, 12000));
  const after = await call('GET', `/v2/individuals/${id}`);
  save(`${label.replace(/[^a-z0-9]+/gi, '-')}-after`, after);
  let ws = null;
  for (const sp of after.data.serviceProfiles || []) for (const w of sp.workflowSummaries || []) ws = w;
  const res = {
    label, entityId: id, persisted,
    state: ws?.workflowExecutionState, status: ws?.status,
    risk: ws?.riskAssessment?.riskLevel,
    issues: (ws?.issues || []).map((i) => i.issue || i.type),
  };
  console.log('  workflow:', res.state, '|', res.status, '| issues:', JSON.stringify(res.issues));
  return res;
}

const out = {};
out.noFlag = await scenario('BASELINE: no isExternallyVerified', undefined);
out.flagged = await scenario('FLAGGED: isExternallyVerified = true', true);

save('_summary', out);
console.log('\n' + '='.repeat(72) + '\nSUMMARY\n' + '='.repeat(72));
console.log(JSON.stringify(out, null, 2));
console.log('\nflag persisted on read?', JSON.stringify(out.flagged?.persisted));
console.log('did the flag change the workflow outcome?',
  out.noFlag?.status !== out.flagged?.status || JSON.stringify(out.noFlag?.issues) !== JSON.stringify(out.flagged?.issues) ? 'YES' : 'NO');
