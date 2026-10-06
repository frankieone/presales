/**
 * Probe: can previous/external pass results still be imported onto an entity in the V2 API?
 *
 * V1 mechanism (docs/v1/kyc/kyc-data/*): a special identityDoc with idType CHECK_RESULTS
 * whose extraData KVPs carry the imported check results, either as multiple
 * "check.<n>.<attr>" KVPs or a single "checks" KVP of type raw.json.base64.
 *
 * V2 still lists CHECK_RESULTS in the document type enum and replaces extraData with
 * customAttributes, so this script tests whether the mechanism is still wired up.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const OUT = process.env.OUT_DIR || './.check-results-probe';
mkdirSync(OUT, { recursive: true });

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}
const base = env.FRANKIE_API_BASE_URL || 'https://api.uat.frankie.one';
const headers = {
  'Content-Type': 'application/json',
  'X-Frankie-CustomerID': env.FRANKIE_CUSTOMER_ID,
  api_key: env.FRANKIE_API_KEY,
};
if (env.FRANKIE_CUSTOMER_CHILD_ID) headers['X-Frankie-CustomerChildID'] = env.FRANKIE_CUSTOMER_CHILD_ID;

const WORKFLOW = process.env.WORKFLOW || 'AUS-Basic2V-TwoPlus';
const SERVICE = 'KYC';
const stamp = process.env.STAMP || String(process.hrtime.bigint()).slice(-8);

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  const text = await res.text();
  try { data = JSON.parse(text); } catch { data = { _raw: text }; }
  return { status: res.status, data };
}

function save(name, obj) {
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(obj, null, 2));
}

// --- Entity that cannot verify on its own, so any PASS must come from the import ---
function baseIndividual(suffix) {
  return {
    name: { givenName: 'Quillon', familyName: `Braxmoor${suffix}` },
    dateOfBirth: { year: '1974', month: '03', day: '14' },
    addresses: [
      {
        type: 'RESIDENTIAL',
        streetNumber: '19',
        streetName: 'Wattletree',
        streetType: 'Road',
        locality: 'Armadale',
        subdivision: 'VIC',
        postalCode: '3143',
        country: 'AUS',
      },
    ],
    consents: [{ type: 'GENERAL' }, { type: 'DOCS' }],
  };
}

// Check results to import: name + dob + address, all PASS, from an external source.
const IMPORTED_CHECKS = [
  { type: 'name', source: 'LegacyKYCVendor', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'legacy-idv' },
  { type: 'dob', source: 'LegacyKYCVendor', result: 'PASS', date: '2024-06-01T00:00:00.000Z', service: 'legacy-idv' },
  { type: 'address', source: 'LegacyKYCVendor', result: 'PASS', index: 0, date: '2024-06-01T00:00:00.000Z', service: 'legacy-idv' },
];

const singleKvpDoc = () => ({
  type: 'CHECK_RESULTS',
  country: 'AUS',
  customAttributes: {
    checks: {
      type: 'raw.json.base64',
      value: Buffer.from(JSON.stringify(IMPORTED_CHECKS)).toString('base64'),
    },
  },
});

const multiKvpDoc = () => {
  const attrs = {};
  IMPORTED_CHECKS.forEach((c, i) => {
    for (const [k, v] of Object.entries(c)) {
      attrs[`check.${i}.${k}`] = { type: 'STRING', value: String(v) };
    }
  });
  return { type: 'CHECK_RESULTS', country: 'AUS', customAttributes: attrs };
};

// Deliberately invalid: bogus check type. V1 docs say malformed CHECK_RESULTS must fail
// the create request, so a rejection here proves the validation is still live.
const malformedDoc = () => ({
  type: 'CHECK_RESULTS',
  country: 'AUS',
  customAttributes: {
    checks: {
      type: 'raw.json.base64',
      value: Buffer.from(JSON.stringify([{ type: 'not_a_real_check_type', source: 'x' }])).toString('base64'),
    },
  },
});

const results = [];

async function runCase(label, { doc, bucket, runWorkflow = true }) {
  console.log(`\n${'='.repeat(70)}\n${label}\n${'='.repeat(70)}`);
  const individual = baseIndividual(stamp);
  if (doc) individual.documents = { [bucket]: [doc] };

  const create = await call('POST', '/v2/individuals', { individual });
  save(`${label.replace(/[^a-z0-9]+/gi, '-')}-create`, create);
  console.log('create status:', create.status);

  const entityId = create.data.individual?.entityId;
  if (create.status >= 400 || !entityId) {
    console.log('  errorMsg:', create.data.errorMsg || create.data.message);
    console.log('  details :', JSON.stringify(create.data.details || create.data.errors || {}).slice(0, 800));
    results.push({ label, createStatus: create.status, accepted: false, error: create.data.errorMsg || create.data.message });
    return;
  }
  console.log('  entityId:', entityId);

  // Did the CHECK_RESULTS document persist, and with its KVPs intact?
  const read = await call('GET', `/v2/individuals/${entityId}?level=base64`);
  save(`${label.replace(/[^a-z0-9]+/gi, '-')}-read`, read);
  const allDocs = Object.values(read.data.individual?.documents || {}).flat();
  const crDocs = allDocs.filter((d) => d.type === 'CHECK_RESULTS');
  console.log(`  documents on entity: ${allDocs.length}, CHECK_RESULTS: ${crDocs.length}`);
  for (const d of crDocs) {
    console.log('    documentId:', d.documentId);
    console.log('    customAttributes:', JSON.stringify(d.customAttributes || null));
  }

  let workflow = null;
  if (runWorkflow) {
    const exec = await call('POST', `/v2/individuals/${entityId}/serviceprofiles/${SERVICE}/workflows/${WORKFLOW}/execute`, {});
    save(`${label.replace(/[^a-z0-9]+/gi, '-')}-exec`, exec);
    console.log('  workflow exec status:', exec.status);
    await new Promise((r) => setTimeout(r, 12000));

    const after = await call('GET', `/v2/individuals/${entityId}`);
    save(`${label.replace(/[^a-z0-9]+/gi, '-')}-after`, after);
    for (const sp of after.data.serviceProfiles || []) {
      for (const ws of sp.workflowSummaries || []) {
        workflow = {
          name: ws.workflowName,
          state: ws.workflowExecutionState,
          status: ws.status,
          risk: ws.riskAssessment?.riskLevel,
          issues: (ws.issues || []).map((i) => i.type || i),
        };
        console.log('  workflow:', ws.workflowName, '|', ws.workflowExecutionState, '|', ws.status);
        console.log('  issues  :', JSON.stringify(workflow.issues));
        // Look for evidence the imported results were consumed as verifications.
        const steps = JSON.stringify(ws.workflowResultData || ws.steps || {});
        if (steps.includes('LegacyKYCVendor')) console.log('  >>> imported source LegacyKYCVendor APPEARS in workflow result data');
      }
    }
  }
  results.push({ label, createStatus: create.status, accepted: true, entityId, checkResultsDocsPersisted: crDocs.length, workflow });
}

console.log('base:', base, '| customer:', env.FRANKIE_CUSTOMER_ID, '| child:', env.FRANKIE_CUSTOMER_CHILD_ID || 'none');
console.log('workflow:', WORKFLOW, '| stamp:', stamp);

// 1. Baseline: unverifiable entity, no import. Establishes what "no import" looks like.
await runCase('1-baseline-no-import', { doc: null });

// 2. Does the API reject a malformed CHECK_RESULTS payload? Proves validation is live.
await runCase('2-malformed-check-results', { doc: malformedDoc(), bucket: 'IDENTITY', runWorkflow: false });

// 3. Single-KVP (base64 JSON) import.
await runCase('3-single-kvp-identity', { doc: singleKvpDoc(), bucket: 'IDENTITY' });

// 4. Multiple-KVP import.
await runCase('4-multi-kvp-identity', { doc: multiKvpDoc(), bucket: 'IDENTITY' });

// 5. Same doc filed under OTHER, in case IDENTITY is the wrong bucket in V2.
await runCase('5-single-kvp-other', { doc: singleKvpDoc(), bucket: 'OTHER', runWorkflow: false });

save('_summary', results);
console.log(`\n${'='.repeat(70)}\nSUMMARY\n${'='.repeat(70)}`);
console.log(JSON.stringify(results, null, 2));
console.log(`\nRaw responses in ${OUT}/`);
