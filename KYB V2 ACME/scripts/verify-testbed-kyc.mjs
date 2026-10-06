#!/usr/bin/env node

/**
 * Verify the claim "these testbed businesses come with individuals that pass KYC".
 *
 * The testbed workbook never tested this — it was inferred from the individuals'
 * naming convention. This script actually runs it against the tenant:
 *
 *   1. Run the ownership workflow on the business   POST /v2/organizations/workflows/{wf}/execute
 *   2. Read who it associated                       GET  /v2/organizations/{id}/relationships
 *   3. Fetch each individual                        GET  /v2/individuals/{id}
 *      -> do they even carry a DOB / address? KYC needs those to match.
 *   4. Run the KYC workflow on each                 POST /v2/individuals/{id}/.../execute
 *   5. Report PASS / FAIL / REFER / UNCHECKED per person, per business.
 *
 * Usage:
 *   node scripts/verify-testbed-kyc.mjs --abn 94622225156
 *   node scripts/verify-testbed-kyc.mjs --abn 94622225156,36008054108,81619147189
 *   node scripts/verify-testbed-kyc.mjs --from-list 5      # first 5 of the extracted list
 *   node scripts/verify-testbed-kyc.mjs --abn ... --cleanup
 *
 * Flags:
 *   --abn a,b,c        ABNs to test (comma separated)
 *   --from-list N      take the first N ABNs from the extracted testbed list
 *   --kyc-workflow     individual workflow   (default AUS-Basic2V-TwoPlus)
 *   --kyb-workflow     ownership workflow    (default GLB-Organization-Ownership)
 *   --out <dir>        where to write the JSON transcript
 *   --cleanup          delete every entity this script created when done
 *   --dry-run          print the plan and exit
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const TESTBED_DIR = join(process.env.HOME, 'Documents', 'FrankieOne Testbed');

// ─── env ──────────────────────────────────────────────────────────

function loadEnvFile(path) {
  try {
    for (const rawLine of readFileSync(path, 'utf8').split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    /* no .env.local — fall back to the ambient environment */
  }
}

loadEnvFile(join(PROJECT_ROOT, '.env.local'));
loadEnvFile(join(PROJECT_ROOT, '.env'));

const API_BASE = process.env.FRANKIE_API_V2_BASE_URL || 'https://api.uat.frankie.one';
const CUSTOMER_ID = process.env.FRANKIE_CUSTOMER_ID || '';
const API_KEY = process.env.FRANKIE_API_KEY || '';
const CHILD_ID = process.env.FRANKIE_CUSTOMER_CHILD_ID || '';

function headers() {
  const h = {
    'Content-Type': 'application/json',
    'X-Frankie-CustomerID': CUSTOMER_ID,
    api_key: API_KEY,
  };
  if (CHILD_ID) h['X-Frankie-CustomerChildID'] = CHILD_ID;
  return h;
}

// ─── args ─────────────────────────────────────────────────────────

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[a.slice(2)] = true;
  else { args[a.slice(2)] = next; i++; }
}

const KYB_WORKFLOW = args['kyb-workflow'] || process.env.FRANKIE_KYB_WORKFLOW_NAME || 'GLB-Organization-Ownership';
const KYC_WORKFLOW = args['kyc-workflow'] || process.env.FRANKIE_WORKFLOW_NAME || 'AUS-Basic2V-TwoPlus';
const OUT_DIR = args.out || join(TESTBED_DIR, 'verification');

// ─── targets ──────────────────────────────────────────────────────

// The KYB workbook names people but has none of their KYC details. Those live
// in a SECOND testbed (KYC_Testbed_data.xlsx -> kyc-individuals.json): DOB,
// address and an identity document. Without them an ownership-discovered person
// is just a name, and KYC has nothing to match on.
function loadKycDatabase() {
  const p = join(TESTBED_DIR, 'kyc-individuals.json');
  if (!existsSync(p)) {
    console.warn(`!! ${p} missing — run extract.py; enrichment disabled`);
    return new Map();
  }
  // Index under every name form the sheet offers. 29 of the 504 rows have a
  // Display Name that disagrees with First+Family ("FRANK TESTFIFTEEN" is filed
  // under first name MARY), so keying on one form alone silently loses them.
  const byName = new Map();
  for (const person of JSON.parse(readFileSync(p, 'utf8'))) {
    const keys = [
      person.displayName,
      [person.givenName, person.familyName].filter(Boolean).join(' '),
      [person.givenName, person.middleName, person.familyName].filter(Boolean).join(' '),
    ];
    for (const k of keys) {
      const key = (k || '').replace(/\s+/g, ' ').trim().toUpperCase();
      if (key && !byName.has(key)) byName.set(key, person);
    }
  }
  return byName;
}

const KYC_DB = loadKycDatabase();

/** Look a discovered individual up in the KYC testbed by name. */
function lookupKycDetails(displayName) {
  if (!displayName) return null;
  const key = displayName.replace(/\s+/g, ' ').trim().toUpperCase();
  return KYC_DB.get(key) || null;
}

// The KYC testbed spells document types in British English; the v2 API only
// accepts the US spelling and rejects the whole PATCH with
// "invalid document type" otherwise. Everything else passes through unchanged.
const DOC_TYPE_MAP = { DRIVERS_LICENCE: 'DRIVERS_LICENSE' };

/** Turn a KYC-testbed record into a v2 individual PATCH payload. */
function kycPatchPayload(person) {
  const [year, month, day] = (person.dateOfBirth || '').split('-');
  const a = person.address || {};
  const d = person.document || {};

  const payload = {
    name: {
      givenName: person.givenName,
      familyName: person.familyName,
      ...(person.middleName ? { middleName: person.middleName } : {}),
    },
    consents: [
      { type: 'GENERAL', granted: true },
      { type: 'DOCS', granted: true },
      { type: 'CREDITHEADER', granted: true },
    ],
  };

  if (year && month && day) payload.dateOfBirth = { year, month, day };

  if (a.streetName) {
    payload.addresses = [{
      type: 'RESIDENTIAL',
      ...(a.unitNumber ? { unitNumber: a.unitNumber } : {}),
      streetNumber: a.streetNumber,
      streetName: a.streetName,
      streetType: a.streetType,
      locality: a.town,
      subdivision: a.state,
      postalCode: a.postalCode,
      country: a.country || 'AUS',
    }];
  }

  if (d.type && d.number) {
    payload.documents = {
      IDENTITY: [{
        type: DOC_TYPE_MAP[d.type] || d.type,
        country: d.country || 'AUS',
        primaryIdentifier: d.number,
        ...(d.region ? { subdivision: d.region } : {}),
        ...(d.subType ? { subtype: d.subType } : {}),
        ...(d.documentNumber
          ? { supplementaryData: { type: DOC_TYPE_MAP[d.type] || d.type, documentNumber: d.documentNumber } }
          : {}),
      }],
    };
  }

  return payload;
}

function loadExtractedList() {
  const p = join(TESTBED_DIR, 'kyb-ownership-structures.json');
  if (!existsSync(p)) return [];
  return JSON.parse(readFileSync(p, 'utf8'));
}

const list = loadExtractedList();
let targets = [];

if (args.abn && args.abn !== true) {
  targets = String(args.abn).split(',').map((s) => s.trim()).filter(Boolean)
    .map((abn) => list.find((x) => x.abn === abn) || { abn, name: '(not in extracted list)', individuals: [] });
} else if (args['from-list']) {
  const n = Number(args['from-list']) || 5;
  targets = list.slice(0, n);
} else {
  console.error('Need --abn <a,b,c> or --from-list <N>');
  process.exit(1);
}

// ─── http ─────────────────────────────────────────────────────────

const calls = [];

async function call(method, path, body) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    method,
    headers: headers(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  calls.push({ method, path, status: res.status });
  return { data, status: res.status };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The ownership workflow routinely runs well past 20s, so be patient (default
// ~2min). Note the execution-result body carries no entityId — callers must
// keep the one from the original 202.
async function pollExecution(kind, entityId, serviceName, workflowName, executionId, tries = 60) {
  const base = kind === 'org' ? 'organizations' : 'individuals';
  const wf = encodeURIComponent(workflowName);
  let last = null;
  for (let i = 0; i < tries; i++) {
    await sleep(2000);
    const { data, status } = await call(
      'GET',
      `/v2/${base}/${entityId}/serviceprofiles/${serviceName}/workflows/${wf}/executions/${executionId}`,
    );
    if (status !== 200) continue;
    last = data;
    const state = (data?.workflowResult?.status || data?.workflowResult?.result || data?.status || '').toUpperCase();
    if (state && !['IN_PROGRESS', 'PENDING', 'RUNNING', 'QUEUED'].includes(state)) return { data, status };
  }
  return { data: { ...(last || {}), timedOut: true }, status: 408 };
}

// ─── result parsing ───────────────────────────────────────────────
// Mirrors src/app/api/kyc/verify/route.ts so the verdicts match what the app shows.

function verdictOf(data) {
  const workflowResult = data?.workflowResult || {};
  const serviceProfile = data?.serviceProfile || data?.serviceProfiles?.[0] || {};
  const summary = serviceProfile.workflowSummaries?.[0] || {};
  const raw = (workflowResult.result || workflowResult.status || summary.status || '').toUpperCase();

  let verdict = 'ERROR';
  if (['PASS', 'CLEAR', 'ACCEPT'].includes(raw)) verdict = 'PASS';
  else if (['FAIL', 'REJECT', 'NO_MATCH'].includes(raw)) verdict = 'FAIL';
  else if (['REFER', 'MANUAL', 'REVIEW'].includes(raw)) verdict = 'REFER';
  else if (raw === 'UNCHECKED') verdict = 'UNCHECKED';

  const steps = workflowResult.steps || summary.steps || {};
  const risk = workflowResult.riskAssessment || summary.riskAssessment || {};

  // The overall verdict is not the question we are asking. AUS-Basic2V-TwoPlus
  // also runs IDV, which needs a verified identity document — nobody discovered
  // through an ownership lookup has one, so the overall result is FAIL for
  // everyone and tells us nothing. The control (James A Testone, a persona known
  // to verify) fails overall in exactly the same way. What actually distinguishes
  // a person who verifies from one who does not is the KYC step.
  const passed = steps.passed || [];
  const failed = steps.failed || [];
  const kycStep = passed.includes('KYC') ? 'PASS'
    : failed.includes('KYC') ? 'FAIL'
    : 'NOT_RUN';

  return {
    verdict,
    kycStep,
    raw,
    riskLevel: risk.riskLevel || risk.workflowRiskLevel || null,
    passed: steps.passed || [],
    failed: steps.failed || [],
    incomplete: steps.incomplete || [],
    issues: (workflowResult.issues || summary.issues || []).map(
      (i) => `${i.category || ''}:${i.issue || ''}(${i.severity || ''})`,
    ),
  };
}

// What does this individual actually carry? KYC can't match on a bare name.
function describeIndividual(ind) {
  const name = ind?.name || {};
  const dob = ind?.dateOfBirth || {};
  const addr = (ind?.addresses || [])[0] || {};
  const docs = ind?.documents || {};
  const docCount = Object.values(docs).reduce(
    (n, v) => n + (Array.isArray(v) ? v.length : 0),
    0,
  );
  // v2 dates come as {normalized, unstructured, year, month, day}.
  const dobText = dob.normalized || dob.unstructured || dob.dateOfBirth
    || (dob.year ? `${dob.year}-${dob.month || '??'}-${dob.day || '??'}` : null);
  return {
    displayName: name.displayName || [name.givenName, name.familyName].filter(Boolean).join(' '),
    hasDob: Boolean(dobText),
    dob: dobText,
    hasAddress: Boolean(addr.streetName || addr.streetAddress || addr.town || addr.postalCode),
    address: addr.longForm || [addr.streetNumber, addr.streetName, addr.town, addr.state, addr.postalCode]
      .filter(Boolean).join(' ') || null,
    documentCount: docCount,
  };
}

// ─── main ─────────────────────────────────────────────────────────

const created = { orgs: [], individuals: [] };

async function verifyBusiness(target) {
  const { abn, name } = target;
  console.log(`\n${'='.repeat(70)}\n${name}  —  ABN ${abn}\n${'='.repeat(70)}`);

  const record = { abn, expectedName: name, expectedIndividuals: target.individuals || [] };

  // 1. ownership workflow
  console.log(`[1] ownership workflow: ${KYB_WORKFLOW}`);
  let { data, status } = await call(
    'POST',
    `/v2/organizations/workflows/${encodeURIComponent(KYB_WORKFLOW)}/execute`,
    { organization: { details: { registrationDetails: [{ number: abn, type: 'ABN', country: 'AUS' }] } } },
  );

  // Hold on to the entityId from the 202 — the execution-result body drops it.
  let orgEntityId = data?.entityId || data?.organization?.entityId;

  if (status === 202 && data?.entityId && data?.workflowExecutionId) {
    console.log(`    202 accepted (entity ${data.entityId}) — polling…`);
    ({ data, status } = await pollExecution(
      'org', data.entityId, data.serviceName || 'DEFAULT', KYB_WORKFLOW, data.workflowExecutionId,
    ));
    if (status === 408) console.log('    still IN_PROGRESS at timeout — reading relationships anyway');
  }
  orgEntityId = orgEntityId || data?.entityId || data?.organization?.entityId;
  record.orgStatus = status;
  record.orgEntityId = orgEntityId;
  record.orgName = data?.organization?.name?.name || data?.organization?.details?.name?.name || null;

  // A 408 just means the workflow outran our patience; the entity still exists
  // and may already have relationships, so only give up when we have no id.
  if (!orgEntityId) {
    console.log(`    FAILED ${status}: ${JSON.stringify(data).slice(0, 220)}`);
    record.error = data?.errorMsg || data?.errorCode || `HTTP ${status}`;
    return record;
  }
  record.orgEntityId = orgEntityId;
  record.workflowTimedOut = status === 408;
  created.orgs.push(orgEntityId);
  console.log(`    org entity ${orgEntityId}  (${record.orgName || 'unnamed'})`);

  // 2. who did it find?
  // NOT /relationships — that endpoint only returns manually-added links and is
  // empty for lookup-discovered people. The ownership workflow writes its
  // results onto the organization itself: officials / shareholders /
  // ultimateBeneficialOwners are arrays of {entityId, role…}, and
  // linkedIndividuals is an OBJECT keyed by entityId holding each person's full
  // record (names, addresses, dates of birth) inline.
  console.log('[2] ownership collections on the organization');
  const org = (await call('GET', `/v2/organizations/${orgEntityId}`)).data?.organization || {};
  const linked = org.linkedIndividuals || {};

  const roleMap = new Map();
  const noteRole = (entityId, role) => {
    if (!entityId) return;
    if (!roleMap.has(entityId)) roleMap.set(entityId, new Set());
    roleMap.get(entityId).add(role);
  };
  for (const o of org.officials || []) {
    noteRole(o.entityId, o.role?.description || o.role?.code || o.officialType || 'OFFICIAL');
  }
  for (const s of org.shareholders || []) noteRole(s.entityId, 'Shareholder');
  for (const u of org.ultimateBeneficialOwners || []) {
    noteRole(u.entityId, `UBO ${u.percentageOwned?.total ?? '?'}%`);
  }
  for (const entityId of Object.keys(linked)) noteRole(entityId, 'Linked');

  record.counts = {
    officials: (org.officials || []).length,
    shareholders: (org.shareholders || []).length,
    ubos: (org.ultimateBeneficialOwners || []).length,
    linkedIndividuals: Object.keys(linked).length,
  };
  console.log(`    officials=${record.counts.officials} shareholders=${record.counts.shareholders} ` +
    `ubos=${record.counts.ubos} linked=${record.counts.linkedIndividuals}`);

  const people = [...roleMap.keys()];
  record.individualCount = people.length;

  if (people.length === 0) {
    console.log('    no individuals returned — nothing to KYC');
    record.individuals = [];
    return record;
  }

  // 3 + 4. inspect each person, then run KYC on them
  record.individuals = [];
  for (const entityId of people) {
    // linkedIndividuals carries the full record inline. Separately, check whether
    // the id is addressable as a standalone individual — some ownership-discovered
    // people are not, and KYC simply cannot be executed against those.
    const fetched = await call('GET', `/v2/individuals/${entityId}`);
    const addressable = fetched.status === 200;
    const source = linked[entityId] || fetched.data?.individual;
    const profile = describeIndividual(source);
    const roles = [...(roleMap.get(entityId) || [])].join('/');

    console.log(`\n    — ${profile.displayName || entityId}  [${roles || 'no role'}]`);
    console.log(`      dob: ${profile.dob || 'MISSING'}   address: ${profile.hasAddress ? 'yes' : 'MISSING'}   docs: ${profile.documentCount}`);

    if (!addressable) {
      console.log(`      => NOT_ADDRESSABLE (GET /v2/individuals/${entityId} -> ${fetched.status}; cannot run KYC)`);
      record.individuals.push({
        entityId, roles, ...profile, addressable: false,
        kyc: { verdict: 'NOT_ADDRESSABLE', raw: `GET ${fetched.status}` },
      });
      continue;
    }

    // Enrich from the KYC testbed before checking. The ownership lookup hands
    // back a name and sometimes an address, but rarely a DOB and almost never a
    // document — so checking the entity as-discovered tests nothing.
    const details = lookupKycDetails(profile.displayName);
    let enriched = false;
    if (details && !args['no-enrich']) {
      const patch = await call('PATCH', `/v2/individuals/${entityId}`,
        { individual: kycPatchPayload(details) });
      enriched = patch.status === 200 || patch.status === 201;
      console.log(`      enrich from KYC testbed: ${enriched ? 'ok' : `FAILED ${patch.status}`}` +
        `  (dob ${details.dateOfBirth || '-'}, ${details.document?.type || 'no doc'}` +
        `${details.pepFlags && details.pepFlags !== 'CLEAR' ? `, flags ${details.pepFlags}` : ''})`);
    } else if (!details) {
      console.log('      not in the KYC testbed — checking as discovered');
    }

    console.log(`      running ${KYC_WORKFLOW}…`);
    let kyc = await call(
      'POST',
      `/v2/individuals/${entityId}/serviceprofiles/DEFAULT/workflows/${encodeURIComponent(KYC_WORKFLOW)}/execute`,
      {},
    );
    if (kyc.status === 202 && kyc.data?.workflowExecutionId) {
      kyc = await pollExecution('individual', entityId, kyc.data.serviceName || 'DEFAULT', KYC_WORKFLOW, kyc.data.workflowExecutionId);
    }

    let outcome;
    if (kyc.status !== 200 && kyc.status !== 201) {
      outcome = {
        verdict: 'ERROR',
        raw: `HTTP ${kyc.status}`,
        error: kyc.data?.errorMsg || kyc.data?.errorCode || null,
      };
      console.log(`      => ERROR ${kyc.status} ${outcome.error || ''}`);
    } else {
      outcome = verdictOf(kyc.data);
      console.log(`      => KYC step: ${outcome.kycStep}   (overall ${outcome.verdict}` +
        `${outcome.riskLevel ? `, risk ${outcome.riskLevel}` : ''})`);
      if (outcome.failed.length) console.log(`         failed: ${outcome.failed.join(', ')}`);
      if (outcome.incomplete.length) console.log(`         incomplete: ${outcome.incomplete.join(', ')}`);
      if (outcome.issues.length) console.log(`         issues: ${outcome.issues.join(', ')}`);
    }

    record.individuals.push({
      entityId, roles, ...profile, addressable: true,
      inKycDb: Boolean(details), enriched, pepFlags: details?.pepFlags || null,
      kyc: outcome,
    });
  }

  return record;
}

async function cleanup() {
  console.log(`\ncleaning up ${created.individuals.length} individuals, ${created.orgs.length} orgs`);
  for (const id of created.individuals) await call('DELETE', `/v2/individuals/${id}`);
  for (const id of created.orgs) await call('DELETE', `/v2/organizations/${id}`);
}

async function main() {
  console.log(`API      ${API_BASE}`);
  console.log(`customer ${CUSTOMER_ID || '(missing)'}${CHILD_ID ? ` child ${CHILD_ID}` : ''}`);
  console.log(`KYB      ${KYB_WORKFLOW}`);
  console.log(`KYC      ${KYC_WORKFLOW}`);
  console.log(`targets  ${targets.map((t) => t.abn).join(', ')}`);

  if (args['dry-run']) return;
  if (!CUSTOMER_ID || !API_KEY) {
    console.error('\nMissing FRANKIE_CUSTOMER_ID / FRANKIE_API_KEY — check .env.local');
    process.exit(1);
  }

  const results = [];
  for (const t of targets) {
    try {
      results.push(await verifyBusiness(t));
    } catch (err) {
      console.error(`  ${t.abn} threw: ${err.message}`);
      results.push({ abn: t.abn, error: err.message });
    }
  }

  // ─── summary ───
  console.log(`\n\n${'='.repeat(70)}\nSUMMARY\n${'='.repeat(70)}`);
  const tally = {};
  let withPeople = 0;
  let peopleTotal = 0;
  let withDob = 0;
  for (const r of results) {
    const people = r.individuals || [];
    if (people.length) withPeople++;
    peopleTotal += people.length;
    withDob += people.filter((p) => p.hasDob).length;
    const verdicts = people.map((p) => p.kyc.kycStep || p.kyc.verdict);
    for (const v of verdicts) tally[v] = (tally[v] || 0) + 1;
    console.log(
      `${(r.abn || '').padEnd(13)} ${(r.orgName || r.expectedName || '').slice(0, 38).padEnd(38)} ` +
      `${String(people.length).padStart(2)} ppl  ${verdicts.join(',') || (r.error ? `ERR ${r.error}` : 'none')}`,
    );
  }
  console.log(`\nbusinesses tested      ${results.length}`);
  console.log(`returned individuals   ${withPeople}`);
  const inDb = results.flatMap((r) => r.individuals || []).filter((p) => p.inKycDb).length;
  console.log(`individuals total      ${peopleTotal}  (${withDob} carried a DOB pre-enrichment)`);
  console.log(`found in KYC testbed   ${inDb} / ${peopleTotal}`);
  console.log(`KYC step outcomes      ${Object.entries(tally).map(([k, v]) => `${k}=${v}`).join('  ') || 'none'}`);
  console.log(`  (overall workflow verdict is FAIL for everyone — IDV needs a document; see kyc-control.mjs)`);
  console.log(`api calls              ${calls.length}`);

  if (args.cleanup) await cleanup();

  mkdirSync(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const out = join(OUT_DIR, `verify-${stamp}.json`);
  writeFileSync(out, JSON.stringify({
    api: API_BASE, kybWorkflow: KYB_WORKFLOW, kycWorkflow: KYC_WORKFLOW,
    ranAt: new Date().toISOString(), results, calls,
  }, null, 2));
  console.log(`\ntranscript -> ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
