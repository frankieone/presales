// LOCAL ONLY. Snapshot for the demo's injected "Why are customers failing?" chart (stop src-trend), from the
// FrankieOne V2 API on Ask Frankie (UAT). For every failed onboarding run, counts which issues it raised (a failed KYC
// run usually raises several at once: not found, name, date of birth, ID). Writes fail-reasons.json, which build.js
// bakes into the bookmark, so re-run it (then node build.js) before a demo to refresh the numbers. Prints no keys.
// Usage: node fail-reasons.mjs [account]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadUatAccount } from '/Users/frankieone/.config/frankieone/uat-creds.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const a = loadUatAccount(process.argv[2] || 'ask-frankie-v2');
const base = a.baseUrl.replace(/\/$/, '');
const h = { api_key: a.apiKey, 'X-Frankie-CustomerID': a.customerId, 'Content-Type': 'application/json' };
if (a.customerChildId) h['X-Frankie-CustomerChildID'] = a.customerChildId;

// Plain-English labels, in the order to show ties (the data-source story first).
const LABELS = [
  ['KYC, NOT_FOUND', 'Not found in the data source'],
  ['KYC, NO_GOVID_MATCH', 'Government ID didn\'t match'],
  ['KYC, NO_NAME_MATCH', 'Name didn\'t match'],
  ['KYC, NO_DOB_MATCH', 'Date of birth didn\'t match'],
  ['KYC, NO_ADDRESS_MATCH', 'Address didn\'t match'],
  ['BAD_DATA, BAD_DATA_ID', 'ID details incomplete'],
  ['RISK, RISK_THRESHOLD_HIGH', 'Risk score too high'],
  ['RISK, RISK_THRESHOLD_UNACCEPTABLE', 'Risk unacceptable'],
  ['DOCUMENT, VISUAL_AUTHENTICITY', 'Document looked tampered with'],
  ['BLOCKLISTED, MATCHED_INTERNAL', 'On your blocklist'],
  ['BIOMETRICS, LIVENESS_DETECTION', 'Liveness check failed'],
];
const rank = Object.fromEntries(LABELS.map(([k], i) => [k, i]));

const profiles = [];
for (let page = 1; page <= 50; page++) {
  const r = await fetch(`${base}/v2/search/serviceprofiles?limit=100&page=${page}`, { method: 'POST', headers: h, body: '{}' });
  if (!r.ok) { console.error('search', r.status); process.exit(1); }
  const j = await r.json();
  const got = (j.matches || []).flat().map(m => m.serviceProfile).filter(Boolean); // matches comes back nested
  profiles.push(...got);
  if (!got.length || profiles.length >= (j.meta?.total || 0)) break;
}
const counts = {};
let runs = 0, failedRuns = 0;
for (const sp of profiles) for (const w of sp.workflowSummaries || []) {
  if (sp.entityType !== 'INDIVIDUAL' || !w.endedAt) continue;
  runs++;
  if (!/FAIL/i.test(w.result || w.status || '')) continue;
  failedRuns++;
  for (const k of new Set((w.issues || []).map(i => `${i.category}, ${i.issue}`))) counts[k] = (counts[k] || 0) + 1;
}
const rows = Object.entries(counts).filter(([k]) => k in rank)
  .sort((x, y) => y[1] - x[1] || rank[x[0]] - rank[y[0]]).slice(0, 8)
  .map(([k, n]) => [LABELS[rank[k]][1], k, n]);
const out = { asOf: new Date().toISOString(), runs, failedRuns, rows };
fs.writeFileSync(path.join(dir, 'fail-reasons.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`${runs} individual runs, ${failedRuns} failed`);
rows.forEach(([l, k, n]) => console.log(String(n).padStart(4), k.padEnd(34), l));
