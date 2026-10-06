// Local backend for the Bank Demo App.
// Keeps FrankieOne UAT credentials on the Mac; the iPhone app only talks to this server.
//
//   node server.mjs                    # Presales Hub, Daon flow, port 4580
//   DEMO_ACCOUNT=sales-demo-v2 FLOW=idv node server.mjs
//
// Endpoints
//   GET  /api/health
//   POST /api/applicants                 create a V2 individual from the sign-up form
//   POST /api/applicants/:id/verify-link hosted IDV URL for that individual
//   GET  /api/applicants/:id/result      latest workflow outcome (done:false until it lands)

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadUatAccount } from '/Users/frankieone/.config/frankieone/uat-creds.mjs';

const PORT = Number(process.env.PORT || 4580);
// The embedded page needs HTTPS (a secure context) for camera access in the WebView.
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 4581);
const BFF_URL = process.env.BFF_URL || 'https://backend.kycaml.uat.frankiefinancial.io';
const here = fileURLToPath(new URL('.', import.meta.url));
const ACCOUNT = process.env.DEMO_ACCOUNT || 'presales-hub';
const FLOW = process.env.FLOW || 'idv_daon';
const account = loadUatAccount(ACCOUNT);

// entityId -> time the verify link was issued, so we only report workflows run after it.
const linkIssuedAt = new Map();

function frankieHeaders() {
  const headers = {
    'Content-Type': 'application/json',
    'X-Frankie-CustomerID': account.customerId,
    'X-Frankie-Channel': 'bank-demo-app',
    api_key: account.apiKey,
  };
  if (account.customerChildId) headers['X-Frankie-CustomerChildID'] = account.customerChildId;
  return headers;
}

async function frankie(method, path, body) {
  const res = await fetch(`${account.baseUrl}${path}`, {
    method,
    headers: frankieHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

function individualFromForm(f) {
  const [year, month, day] = String(f.dateOfBirth || '').split('-');
  const individual = {
    name: { givenName: f.givenName, middleName: f.middleName || '', familyName: f.familyName },
    dateOfBirth: { year, month, day },
    addresses: [{
      type: 'RESIDENTIAL',
      unitNumber: f.unitNumber || undefined,
      streetNumber: f.streetNumber,
      streetName: f.streetName,
      streetType: f.streetType,
      locality: f.locality,
      subdivision: f.subdivision,
      postalCode: f.postalCode,
      country: 'AUS',
    }],
    consents: [{ type: 'GENERAL' }, { type: 'DOCS' }, { type: 'CREDITHEADER' }],
  };
  if (f.mobile) individual.phoneNumbers = [{ type: 'MOBILE', number: f.mobile, isPreferred: true }];
  if (f.email) individual.emailAddresses = [{ type: 'PERSONAL', email: f.email, isPreferred: true }];
  return individual;
}

function summarise(entity, since) {
  const profile = entity?.serviceProfiles?.[0];
  const summaries = (profile?.workflowSummaries || [])
    .filter((s) => s.endedAt && (!since || new Date(s.endedAt) >= since))
    .sort((a, b) => new Date(b.endedAt) - new Date(a.endedAt));
  const latest = summaries[0];
  const name = entity?.individual?.name;
  if (!latest) return { done: false, name };
  const risk = latest.riskAssessment || {};
  return {
    done: true,
    name,
    workflow: profile.currentWorkflowName,
    status: latest.status,
    riskLevel: risk.riskLevel,
    riskScore: risk.riskScore,
    stepsPassed: latest.steps?.passed || [],
    stepsFailed: latest.steps?.failed || [],
    issues: (latest.issues || []).map((i) => ({ category: i.category, issue: i.issue, severity: i.severity })),
    factors: (risk.riskFactors || []).map((f) => ({ description: f.description, value: f.value, score: f.score })),
  };
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

// OneSDK session token bound to an existing entity (for the embedded flow).
async function oneSdkSession(entityId) {
  const auth = Buffer.from([account.customerId, account.customerChildId, account.apiKey].filter(Boolean).join(':')).toString('base64');
  const res = await fetch(`${BFF_URL}/auth/v2/machine-session`, {
    method: 'POST',
    headers: { authorization: `machine ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ permissions: { preset: 'one-sdk', reference: `bank-demo-${Date.now()}`, entityId } }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

// On some accounts (Embedded Native, 23 Nov 2026) the workflow that should run when IDV
// completes never starts. With RUN_WORKFLOW set, the backend does what a bank's backend
// could: process the latest IDV capture, then run the workflow. Once per entity.
const RUN_WORKFLOW = process.env.RUN_WORKFLOW || '';
const finalising = new Map();
function finalise(entityId) {
  if (!finalising.has(entityId)) {
    finalising.set(entityId, (async () => {
      const p = await frankie('POST', `/v2/individuals/${entityId}/actions/idv/process`, {});
      console.log(`  idv/process ${p.status} ${p.data?.status || p.data?.errorMsg || ''}`);
      const w = await frankie('POST', `/v2/individuals/${entityId}/serviceprofiles/KYC/workflows/${RUN_WORKFLOW}/execute`, {});
      console.log(`  ${RUN_WORKFLOW} ${w.status} ${w.data?.workflowResult?.status || w.data?.errorMsg || ''}`);
    })().catch((e) => console.error('finalise failed', e)));
  }
  return finalising.get(entityId);
}

const handler = async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const parts = url.pathname.split('/').filter(Boolean); // ['api', 'applicants', id, action]
  console.log(`${new Date().toISOString()} ${req.method} ${url.pathname}`);

  try {
    if (req.method === 'GET' && url.pathname === '/embed') {
      const page = fs.readFileSync(`${here}embed.html`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(page);
    }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, { ok: true, account: ACCOUNT, flow: FLOW });
    }

    if (req.method === 'POST' && url.pathname === '/api/applicants') {
      const form = await readJson(req);
      const r = await frankie('POST', '/v2/individuals', { individual: individualFromForm(form) });
      const entityId = r.data?.individual?.entityId;
      if (!r.ok || !entityId) return send(res, r.status || 502, { error: r.data?.errorMsg || 'create failed', detail: r.data });
      return send(res, 201, { entityId });
    }

    if (parts[0] === 'api' && parts[1] === 'applicants' && parts[2]) {
      const entityId = parts[2];

      if (req.method === 'POST' && parts[3] === 'verify-link') {
        const r = await frankie('POST', '/v2/individuals/hostedUrl', {
          entityId,
          consent: true,
          oneSDKFlowId: FLOW,
          sendSMS: false,
        });
        if (!r.ok || !r.data?.url) return send(res, r.status || 502, { error: r.data?.errorMsg || 'link failed', detail: r.data });
        linkIssuedAt.set(entityId, new Date());
        return send(res, 200, { url: r.data.url, urlExpiry: r.data.urlExpiry });
      }

      if (req.method === 'POST' && parts[3] === 'session') {
        const r = await oneSdkSession(entityId);
        if (!r.ok || !r.data?.token) return send(res, r.status || 502, { error: 'session failed', detail: r.data });
        linkIssuedAt.set(entityId, new Date());
        return send(res, 200, r.data);
      }

      if (req.method === 'GET' && parts[3] === 'result') {
        const r = await frankie('GET', `/v2/individuals/${entityId}`);
        if (!r.ok) return send(res, r.status, { error: r.data?.errorMsg || 'lookup failed' });
        const summary = summarise(r.data, linkIssuedAt.get(entityId));
        if (summary.done || !RUN_WORKFLOW) return send(res, 200, summary);
        // Capture is finished (the app only asks after it is) but no workflow has run.
        await finalise(entityId);
        const again = await frankie('GET', `/v2/individuals/${entityId}`);
        return send(res, 200, summarise(again.data, linkIssuedAt.get(entityId)));
      }
    }

    send(res, 404, { error: 'not found' });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: String(err.message || err) });
  }
};

const lan = Object.values(os.networkInterfaces()).flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);

http.createServer(handler).listen(PORT, '0.0.0.0', () => {
  console.log(`Bank demo backend on port ${PORT} (account ${ACCOUNT}, flow ${FLOW})`);
  for (const ip of lan) console.log(`  iPhone server URL: http://${ip}:${PORT}`);
});

// Self-signed cert from server/certs (gitignored). The iOS app trusts it only for the demo server host.
const certDir = `${here}certs/`;
if (fs.existsSync(`${certDir}cert.pem`)) {
  https.createServer({ key: fs.readFileSync(`${certDir}key.pem`), cert: fs.readFileSync(`${certDir}cert.pem`) }, handler)
    .listen(HTTPS_PORT, '0.0.0.0', () => console.log(`  Embedded page: https://<ip>:${HTTPS_PORT}/embed`));
}
