#!/usr/bin/env node

/**
 * Control for verify-testbed-kyc.mjs.
 *
 * That script found every ownership-discovered individual failing KYC with
 * KYC:NOT_FOUND + SYSTEM:SERVICE_ERROR. Two very different explanations:
 *
 *   (a) those particular people genuinely don't verify, or
 *   (b) KYC isn't working in this tenant at all.
 *
 * This tells them apart by running the SAME workflow in the SAME tenant on
 * James A Testone — the persona HostedOneSDK V2 uses and is known to verify
 * (full name + DOB + address + Medicare card). If Testone passes, (a). If he
 * fails the same way, (b) and the testbed result says nothing about the people.
 *
 * Usage: node scripts/kyc-control.mjs [--cleanup]
 */

import { readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

for (const f of ['.env.local', '.env']) {
  try {
    for (const rawLine of readFileSync(join(PROJECT_ROOT, f), 'utf8').split('\n')) {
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
  } catch { /* fall back to ambient env */ }
}

const API = process.env.FRANKIE_API_V2_BASE_URL || 'https://api.uat.frankie.one';
const WORKFLOW = process.env.FRANKIE_WORKFLOW_NAME || 'AUS-Basic2V-TwoPlus';
const H = {
  'Content-Type': 'application/json',
  'X-Frankie-CustomerID': process.env.FRANKIE_CUSTOMER_ID || '',
  api_key: process.env.FRANKIE_API_KEY || '',
};
if (process.env.FRANKIE_CUSTOMER_CHILD_ID) {
  H['X-Frankie-CustomerChildID'] = process.env.FRANKIE_CUSTOMER_CHILD_ID;
}

const cleanup = process.argv.includes('--cleanup');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Exactly the payload HostedOneSDK V2/test-workflow.mjs sends.
const INDIVIDUAL = {
  name: { givenName: 'James', middleName: 'A', familyName: 'Testone' },
  dateOfBirth: { year: '1950', month: '01', day: '01' },
  addresses: [{
    type: 'RESIDENTIAL', streetNumber: 'U 1/35', streetName: 'Conn', streetType: 'Street',
    locality: 'Ferntree Gully', subdivision: 'VIC', postalCode: '3156', country: 'AUS',
  }],
  documents: {
    IDENTITY: [{
      type: 'NATIONAL_HEALTH_ID', country: 'AUS', primaryIdentifier: '6603984391',
      subtype: 'G', subdivision: 'VIC',
      expiryDate: { year: '2030', month: '01', day: '01' },
      supplementaryData: { type: 'NATIONAL_HEALTH_ID', reference: '1', middleNameOnCard: 'A' },
    }],
  },
  consents: [{ type: 'GENERAL' }, { type: 'DOCS' }],
};

async function main() {
  console.log(`API      ${API}`);
  console.log(`workflow ${WORKFLOW}`);
  console.log(`control  James A Testone (1950-01-01, Medicare 6603984391)\n`);

  const createRes = await fetch(`${API}/v2/individuals`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ individual: INDIVIDUAL, workflowName: WORKFLOW }),
  });
  const created = await createRes.json();
  const entityId = created?.individual?.entityId;
  console.log(`create -> ${createRes.status}  entity ${entityId || '(none)'}`);
  if (!entityId) {
    console.log(JSON.stringify(created).slice(0, 500));
    process.exit(1);
  }

  let result = created;
  let execRes = await fetch(
    `${API}/v2/individuals/${entityId}/serviceprofiles/DEFAULT/workflows/${encodeURIComponent(WORKFLOW)}/execute`,
    { method: 'POST', headers: H, body: '{}' },
  );
  result = await execRes.json();
  console.log(`execute -> ${execRes.status}`);

  if (execRes.status === 202 && result.workflowExecutionId) {
    for (let i = 0; i < 40; i++) {
      await sleep(2000);
      const p = await fetch(
        `${API}/v2/individuals/${entityId}/serviceprofiles/${result.serviceName || 'DEFAULT'}/workflows/${encodeURIComponent(WORKFLOW)}/executions/${result.workflowExecutionId}`,
        { headers: H },
      );
      const pd = await p.json();
      const state = (pd?.workflowResult?.status || '').toUpperCase();
      if (state && !['IN_PROGRESS', 'PENDING', 'RUNNING', 'QUEUED'].includes(state)) { result = pd; break; }
      result = pd;
    }
  }

  const wr = result?.workflowResult || {};
  const sp = result?.serviceProfile || result?.serviceProfiles?.[0] || {};
  const sum = sp.workflowSummaries?.[0] || {};
  const steps = wr.steps || sum.steps || {};
  const risk = wr.riskAssessment || sum.riskAssessment || {};

  console.log(`\nresult      ${wr.result || wr.status || sum.status || '(none)'}`);
  console.log(`risk        ${risk.riskLevel || risk.workflowRiskLevel || '(none)'}`);
  console.log(`passed      ${(steps.passed || []).join(', ') || '-'}`);
  console.log(`failed      ${(steps.failed || []).join(', ') || '-'}`);
  console.log(`incomplete  ${(steps.incomplete || []).join(', ') || '-'}`);
  for (const i of wr.issues || sum.issues || []) {
    console.log(`issue       ${i.category}:${i.issue} (${i.severity})`);
  }

  const passedKyc = (steps.passed || []).includes('KYC');
  console.log(`\nVERDICT: ${passedKyc
    ? 'KYC works in this tenant — the testbed individuals genuinely fail.'
    : 'KYC fails for a known-good persona too — this is tenant-wide, not the people.'}`);

  if (cleanup) {
    const d = await fetch(`${API}/v2/individuals/${entityId}`, { method: 'DELETE', headers: H });
    console.log(`\ncleanup -> ${d.status}`);
  } else {
    console.log(`\nentity kept: ${entityId}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
