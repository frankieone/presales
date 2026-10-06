#!/usr/bin/env node

/**
 * Bulk-delete FrankieOne entities using the V1 API.
 *
 * Strategy:
 *   1. Parse the exported CSV into organisations and individuals.
 *   2. Sort individuals by "Date Last Updated" — keep 1,000 newest.
 *   3. Delete old individuals first (they may be org children — deleting
 *      children before parents ensures clean removal).
 *   4. Delete all organisations.
 *
 * Uses DELETE /entity/{entityId} from the V1 API.
 *
 * Usage:
 *   DRY_RUN=1  node scripts/bulk-delete-entities.mjs          # preview only
 *              node scripts/bulk-delete-entities.mjs          # live delete
 *   node scripts/bulk-delete-entities.mjs /path/to/export.csv  # custom CSV
 *
 * Reads credentials from acme-poc/.env.local
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Config (matches src/lib/constants.ts) ───────────────────────────────────

const envPath = path.join(__dirname, "..", ".env.local");
const envContent = fs.readFileSync(envPath, "utf8");
const env = {};
for (const line of envContent.split("\n")) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}

const _apiEndpoint =
  env.APIENDPOINT ||
  env.FRANKIE_API_BASE_URL ||
  "https://api.kycaml.uat.frankiefinancial.io";
const API_BASE = _apiEndpoint.includes("/compliance/v1.2")
  ? _apiEndpoint
  : `${_apiEndpoint}/compliance/v1.2`;

const CUSTOMER_ID = env.UATPARENTID || "";
const API_KEY = env.PARENTAPIKEY || "";

const DRY_RUN = process.env.DRY_RUN === "1";
const KEEP_INDIVIDUALS = 1000;
const BATCH_SIZE = 5;

const CSV_PATH =
  process.argv[2] ||
  path.resolve(
    "/Users/frankieone/Downloads/full-export-2026-06-23T01:11:03Z.csv"
  );

// ── API ─────────────────────────────────────────────────────────────────────

function getHeaders() {
  return {
    "Content-Type": "application/json",
    "X-Frankie-CustomerID": CUSTOMER_ID,
    api_key: API_KEY,
  };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function deleteEntity(entityId) {
  if (DRY_RUN) return { ok: true, status: 200 };

  const url = `${API_BASE}/entity/${entityId}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);

  try {
    const res = await fetch(url, {
      method: "DELETE",
      headers: getHeaders(),
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (res.status === 429) {
      await sleep(2000);
      return deleteEntity(entityId); // retry once
    }

    return { ok: res.status === 200 || res.status === 204, status: res.status };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, status: 0, error: e.message };
  }
}

// ── CSV parsing ─────────────────────────────────────────────────────────────

function parseCSV(text) {
  const rows = [];
  const lines = text.split("\n");
  if (lines.length === 0) return rows;

  function parseLine(line) {
    const fields = [];
    let i = 0;
    while (i <= line.length) {
      if (i === line.length) {
        fields.push("");
        break;
      }
      if (line[i] === '"') {
        let val = "";
        i++;
        while (i < line.length) {
          if (line[i] === '"' && line[i + 1] === '"') {
            val += '"';
            i += 2;
          } else if (line[i] === '"') {
            i++;
            break;
          } else {
            val += line[i];
            i++;
          }
        }
        if (line[i] === ",") i++;
        fields.push(val);
      } else {
        const next = line.indexOf(",", i);
        if (next === -1) {
          fields.push(line.slice(i));
          break;
        }
        fields.push(line.slice(i, next));
        i = next + 1;
      }
    }
    return fields;
  }

  const headerFields = parseLine(lines[0]);
  for (let r = 1; r < lines.length; r++) {
    const line = lines[r].trim();
    if (!line) continue;
    const vals = parseLine(line);
    const obj = {};
    for (let c = 0; c < headerFields.length; c++) {
      obj[headerFields[c]] = vals[c] || "";
    }
    rows.push(obj);
  }
  return rows;
}

// ── Batch delete ────────────────────────────────────────────────────────────

async function batchDelete(label, entityIds) {
  let deleted = 0;
  let failed = 0;

  for (let i = 0; i < entityIds.length; i += BATCH_SIZE) {
    const batch = entityIds.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map((id) => deleteEntity(id)));

    for (const r of results) {
      if (r.ok) deleted++;
      else failed++;
    }

    const done = Math.min(i + BATCH_SIZE, entityIds.length);
    if (done % 100 === 0 || done === entityIds.length) {
      console.log(
        `  [${label}] ${done}/${entityIds.length} — ${deleted} deleted, ${failed} failed`
      );
    }
  }

  return { deleted, failed };
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=".repeat(70));
  console.log("  FrankieOne Bulk Entity Delete (V1 API)");
  console.log(`  Mode: ${DRY_RUN ? "DRY RUN" : "LIVE"}`);
  console.log(`  API:  ${API_BASE}`);
  console.log(`  Customer: ${CUSTOMER_ID}`);
  console.log("=".repeat(70));

  const raw = fs.readFileSync(CSV_PATH, "utf8");
  const records = parseCSV(raw);
  console.log(`\nParsed ${records.length} rows from CSV`);

  const organisations = records.filter(
    (r) => r["Entity Type"] === "ORGANISATION"
  );
  const individuals = records.filter(
    (r) => r["Entity Type"] === "INDIVIDUAL"
  );

  console.log(`  Organisations: ${organisations.length}`);
  console.log(`  Individuals:   ${individuals.length}`);

  // Sort individuals by Date Last Updated descending (newest first)
  individuals.sort((a, b) => {
    const da = new Date(a["Date Last Updated"] || a["Date First Registered"] || 0);
    const db = new Date(b["Date Last Updated"] || b["Date First Registered"] || 0);
    return db - da;
  });

  const toKeep = individuals.slice(0, KEEP_INDIVIDUALS);
  const toDeleteIndividuals = individuals.slice(KEEP_INDIVIDUALS);

  console.log(`\n  Keeping ${toKeep.length} newest individuals`);
  if (toKeep.length > 0) {
    console.log(`  Cutoff: ${toKeep[toKeep.length - 1]["Date Last Updated"]}`);
  }
  console.log(`  Deleting ${toDeleteIndividuals.length} individuals`);
  console.log(`  Deleting ${organisations.length} organisations`);
  console.log();

  // Phase 1: Delete individuals first (children before parents)
  console.log("--- Phase 1: Deleting individuals ---");
  const indResult = await batchDelete(
    "Individuals",
    toDeleteIndividuals.map((r) => r["Entity ID"])
  );

  // Phase 2: Delete all organisations
  console.log("\n--- Phase 2: Deleting organisations ---");
  const orgResult = await batchDelete(
    "Orgs",
    organisations.map((r) => r["Entity ID"])
  );

  // Summary
  console.log("\n" + "=".repeat(70));
  console.log("  SUMMARY");
  console.log("=".repeat(70));
  console.log(`  Individuals deleted:  ${indResult.deleted}`);
  console.log(`  Individuals failed:   ${indResult.failed}`);
  console.log(`  Individuals kept:     ${toKeep.length}`);
  console.log(`  Orgs deleted:         ${orgResult.deleted}`);
  console.log(`  Orgs failed:          ${orgResult.failed}`);
  console.log(`  Total deleted:        ${indResult.deleted + orgResult.deleted}`);
  console.log("=".repeat(70));
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});
