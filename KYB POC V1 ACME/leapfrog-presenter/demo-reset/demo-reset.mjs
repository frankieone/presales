// Leapfrog demo reset (LOCAL ONLY: never commit; the presales repo is public).
// Gives the next demo a fresh Diane Nicholson on Ask FrankieOne (UAT), and sends the capture link.
//
//   node demo-reset.mjs reset [--phone 04…]  Re-seed Diane (Booth Corporation lifecycle): fresh, unresolved AML
//                                            alerts. Deletes the old Diane, Jane, Sarah and Booth first.
//   node demo-reset.mjs link [--phone 04…]   Text the ID + selfie link (idv_daon_device) to Diane's mobile
//   node demo-reset.mjs status               The current Diane: runs, open AML alerts, mobile
//
// Diane's entity ID changes on every reset, so everything finds her by name (the newest DIANE NICHOLSON).
// Credentials come from ~/.config/frankieone/uat-accounts.env (account ask-frankie-v2). The key is never printed.
import { spawn } from 'node:child_process';
import { loadUatAccount } from '/Users/frankieone/.config/frankieone/uat-creds.mjs';

const ACCOUNT = 'ask-frankie-v2';
const MONITORING = 'Basic-Monitoring-CA';
const CAPTURE_FLOW = 'idv_daon_device';
const SEEDER_DIR = '/Users/frankieone/SOW/sandbox-seeder-handover';

const args = process.argv.slice(2);
const cmd = args[0] || 'status';
const opt = name => { const k = args.indexOf(name); return k >= 0 ? args[k + 1] : undefined; };

const a = loadUatAccount(ACCOUNT);
const base = a.baseUrl.replace(/\/$/, '');
const headers = { 'Content-Type': 'application/json', 'X-Frankie-CustomerID': a.customerId, api_key: a.apiKey };
if (a.customerChildId) headers['X-Frankie-CustomerChildID'] = a.customerChildId;
const api = async (method, p, body) => {
  const res = await fetch(base + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${typeof data === 'string' ? data.slice(0, 300) : JSON.stringify(data).slice(0, 300)}`);
  return data;
};

// The newest individual named exactly DIANE NICHOLSON.
const findDiane = async () => {
  const r = await api('POST', '/v2/search/serviceprofiles', {
    search: { type: 'FUZZY', terms: [{ term: 'DIANE', field: 'GIVEN_NAME' }, { term: 'NICHOLSON', field: 'FAMILY_NAME' }] },
    filters: { entityTypes: ['INDIVIDUAL'] },
  });
  const ids = [...new Set((r.matches || []).flat().map(m => m.serviceProfile?.entityId).filter(Boolean))];
  const found = [];
  for (const id of ids) {
    const d = await api('GET', `/v2/individuals/${id}`);
    const n = d.individual?.name || {};
    if ((n.givenName || '').toUpperCase() === 'DIANE' && (n.familyName || '').toUpperCase() === 'NICHOLSON' && !n.middleName) {
      found.push({ id, createdAt: d.individual.createdAt || '', d });
    }
  }
  // Prefer the seeded Diane (she has the monitoring run), newest first; stray test Dianes come last.
  const seeded = x => ((x.d.serviceProfiles || []).find(s => s.serviceName === 'DEFAULT')?.workflowSummaries || [])
    .some(w => w.workflowName === MONITORING);
  found.sort((x, y) => (seeded(y) - seeded(x)) || y.createdAt.localeCompare(x.createdAt));
  if (!found.length) throw new Error('No DIANE NICHOLSON on the account. Run: node demo-reset.mjs reset');
  return found[0];
};

// The AML matches on one of Diane's runs: how many, and how many are still open (not yet resolved).
const ONBOARDING = 'GLB-Advanced1V-OnePlus'; // the run Diane's ID + selfie capture creates; Level 2 resolves its matches
const amlAlerts = async (id, d, workflow) => {
  const sp = (d.serviceProfiles || []).find(s => s.serviceName === 'DEFAULT');
  const sum = (sp?.workflowSummaries || []).find(w => w.workflowName === workflow);
  if (!sum?.workflowExecutionId) return null;
  const ex = (await api('GET', `/v2/individuals/${id}/serviceprofiles/DEFAULT/workflows/${workflow}/executions/${sum.workflowExecutionId}`)).workflowResult || {};
  const aml = (ex.workflowStepResults || []).find(s => s.stepName === 'AML');
  const hits = (aml?.processResults || []).filter(p => p.class === 'AML' && p.result === 'HIT');
  return { status: ex.status, risk: `${ex.riskAssessment?.riskLevel} ${ex.riskAssessment?.riskScore}`, hits: hits.length, open: hits.filter(p => !p.manualStatus).length };
};

const setMobile = async (id, ind, phone) => {
  const number = phone.replace(/\s/g, '').replace(/^0/, '+61');
  const cur = (ind.phoneNumbers || [])[0];
  const entry = { number, country: 'AUS', type: cur?.type || 'MOBILE', ...(cur ? { phoneNumberId: cur.phoneNumberId } : {}) };
  await api('PATCH', `/v2/individuals/${id}`, { individual: { entityId: id, phoneNumbers: [entry] } });
  return number;
};

const runSeeder = () => new Promise((resolve, reject) => {
  const env = {
    ...process.env,
    FRANKIE_API_BASE_URL: base, FRANKIE_API_KEY: a.apiKey, FRANKIE_CUSTOMER_ID: a.customerId,
    FRANKIE_CUSTOMER_CHILD_ID: a.customerChildId || '', FRANKIE_SERVICE_PROFILE: 'DEFAULT',
    FRANKIE_WORKFLOW_NAME: 'AUS-Basic2V-TwoPlus', BOOTH_AML_WORKFLOW: 'GLB-AML-Basic',
    FRANKIE_DOCS_DIR: `${SEEDER_DIR}/scripts/presales-docs`, SEED_ONLY: 'booth',
  };
  const child = spawn(process.execPath, ['scripts/sandbox-seed-v2.mjs'], { cwd: SEEDER_DIR, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const keep = line => /\[(Phase|OK|WARN|ERROR|CLEANUP|DONE|RESOLVE|EVALUATE|OVERRIDE)\]|\[Phase|BOOTH/.test(line);
  const pipe = stream => { let buf = ''; stream.on('data', c => { buf += c; const lines = buf.split('\n'); buf = lines.pop(); lines.filter(keep).forEach(l => console.log('   ' + l.trim())); }); };
  pipe(child.stdout); pipe(child.stderr);
  child.on('close', code => code === 0 ? resolve() : reject(new Error(`seeder exited with ${code}`)));
});

const byHand = () => {
  console.log('\nBy hand, in the portal:');
  console.log('  • Risk policy: in the demo, edit Iran but press Reset changes (don\'t publish). If it was published, set it back');
  console.log('    (Risk and rules → Risk policy → Edit risk → Geographic Risk → View risk per country) and publish.');
  console.log('  • Workflows: archive any workflow Orchestrate created during the demo.');
  console.log('  • Reinstalling the bookmarks is NOT needed: they find Diane by name.');
};

if (cmd === 'reset') {
  console.log('Re-seeding Diane (Booth Corporation lifecycle) on Ask FrankieOne. This takes a few minutes…');
  await runSeeder();
  const { id, d } = await findDiane();
  console.log(`\nNew Diane: ${id}`);
  if (opt('--phone')) console.log(`  Mobile set to ${await setMobile(id, d.individual, opt('--phone'))}`);
  const m = await amlAlerts(id, d, MONITORING);
  if (m) console.log(`  ${MONITORING}: ${m.status}, ${m.risk}, ${m.open} open AML alert(s) of ${m.hits}`);
  console.log(`  ${ONBOARDING}: appears when you capture her ID + selfie in Level 1. Its AML matches are what Level 2 resolves.`);
  byHand();
} else if (cmd === 'link') {
  const { id, d } = await findDiane();
  if (opt('--phone')) console.log(`Mobile set to ${await setMobile(id, d.individual, opt('--phone'))}`);
  const r = await api('POST', '/v2/individuals/hostedUrl', { consent: true, oneSDKFlowId: CAPTURE_FLOW, entityId: id, sendSMS: true });
  const mobile = opt('--phone') || (d.individual.phoneNumbers || [])[0]?.number || '(none on record)';
  console.log(`Texted the ID + selfie link for Diane (${id}) to ${mobile}`);
  console.log(`Link (if the text doesn't arrive): ${r.url}`);
  console.log(`Expires: ${r.urlExpiry}`);
} else {
  const { id, d } = await findDiane();
  const ind = d.individual;
  const sp = (d.serviceProfiles || []).find(s => s.serviceName === 'DEFAULT');
  console.log(`${ind.name?.displayName?.replace(/\s+/g, ' ')} (${id}), created ${ind.createdAt}`);
  console.log(`  Mobile: ${(ind.phoneNumbers || []).map(p => p.number).join(', ') || 'none'}`);
  (sp?.workflowSummaries || []).forEach(w => console.log(`  ${w.workflowName}: ${w.status || ''} ${w.result || ''} ${w.riskAssessment?.riskLevel || ''}`.replace(/\s+/g, ' ')));
  for (const wf of [ONBOARDING, MONITORING]) {
    const m = await amlAlerts(id, d, wf);
    if (m) console.log(`  Open AML alerts on ${wf}: ${m.open} of ${m.hits} (${m.status}, ${m.risk})`);
  }
  const o = await amlAlerts(id, d, ONBOARDING);
  if (o && !o.open) console.log(`  ⚠ No open matches on ${ONBOARDING}: Level 2 has nothing to resolve. Reset: node demo-reset.mjs reset`);
}
