#!/usr/bin/env node

/**
 * Inquire on two entities to show what OCR, document, and selfie data
 * is returned via the FrankieOne v1.2 API.
 *
 * Usage: node scripts/inquire-entities.mjs
 *
 * Reads credentials from .env.local
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Config ──

const envContent = fs.readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8');
const env = {};
for (const line of envContent.split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
}

const API_BASE = (env.FRANKIE_API_BASE_URL || env.APIENDPOINT || 'https://api.kycaml.uat.frankiefinancial.io')
  .replace(/\/?$/, '')
  .replace(/\/compliance\/v1\.2\/?$/, '') + '/compliance/v1.2';

const CUSTOMER_ID = env.UATPARENTID || env.FRANKIE_CUSTOMER_ID || '';
const API_KEY = env.PARENTAPIKEY || env.FRANKIE_API_KEY || '';
const CHILD_ID = env.FRANKIE_CUSTOMER_CHILD_ID || '';

// ── Entities to inquire ──

const ENTITIES = [
  { entityId: '9d40aff1-66c5-2eff-1448-885b93d5d2fc', label: 'Passport holder' },
  { entityId: '8b62357d-217e-bb3e-839a-2e44c1218595', label: "Driver's Licence holder" },
];

// ── API helpers ──

function headers() {
  const h = {
    'Content-Type': 'application/json',
    'X-Frankie-CustomerID': CUSTOMER_ID,
    'api_key': API_KEY,
  };
  if (CHILD_ID) h['X-Frankie-CustomerChildID'] = CHILD_ID;
  return h;
}

async function getEntity(entityId) {
  const url = `${API_BASE}/entity/${entityId}`;
  console.log(`  GET ${url}`);
  const res = await fetch(url, { headers: headers() });
  return { data: await res.json(), status: res.status };
}

// ── Display helpers ──

function printSection(title) {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  ${title}`);
  console.log(`${'─'.repeat(60)}`);
}

function printSubSection(title) {
  console.log(`\n  ┌─ ${title}`);
}

function printField(label, value) {
  if (value !== undefined && value !== null && value !== '' && value !== '0001-01-01') {
    console.log(`  │  ${label}: ${value}`);
  }
}

// ── Main ──

async function inquireEntity({ entityId, label }) {
  printSection(`${label}  —  ${entityId}`);

  const { data: v1Data, status } = await getEntity(entityId);
  if (status !== 200) {
    console.log(`  ERROR: entity fetch returned ${status}`);
    console.log(`  ${JSON.stringify(v1Data)}`);
    return;
  }

  const entity = v1Data?.entity || v1Data;

  // Entity basic info
  printSubSection('Entity Info');
  printField('Entity ID', entity.entityId);
  printField('Entity Type', entity.entityType);

  const name = entity.name || {};
  printField('Given Name', name.givenName);
  printField('Middle Name', name.middleName);
  printField('Family Name', name.familyName);
  printField('Display Name', name.displayName);

  const dob = entity.dateOfBirth || {};
  printField('Date of Birth', dob.dateOfBirth || dob.normalised);

  if (entity.addresses?.length) {
    printSubSection('Addresses');
    for (const addr of entity.addresses) {
      printField('Street', addr.streetName || addr.longForm);
      printField('Town/City', addr.town || addr.suburb);
      printField('State', addr.state);
      printField('Postcode', addr.postalCode);
      printField('Country', addr.country);
    }
  }

  // Identity documents (includes OCR data in extraData)
  if (entity.identityDocs?.length) {
    for (const doc of entity.identityDocs) {
      // Skip MSISDN (phone number) — not relevant for OCR demo
      if (doc.idType === 'MSISDN') continue;

      printSubSection(`Document: ${doc.idType}${doc.idSubType ? ` (${doc.idSubType})` : ''}`);
      printField('ID Type', doc.idType);
      printField('ID Sub-Type', doc.idSubType);
      printField('ID Number', doc.idNumber);
      printField('Country', doc.country);
      printField('Region', doc.region);
      printField('Expiry', doc.idExpiry);

      // OCR + check data stored in extraData key-value pairs
      if (doc.extraData?.length) {
        // Group extraData by prefix for cleaner output
        const ocrFields = [];
        const reportFields = [];
        const otherFields = [];

        for (const kvp of doc.extraData) {
          if (kvp.kvpKey.startsWith('ocr_scanned_')) {
            ocrFields.push(kvp);
          } else if (kvp.kvpKey.startsWith('report.')) {
            reportFields.push(kvp);
          } else {
            otherFields.push(kvp);
          }
        }

        if (ocrFields.length) {
          printSubSection(`OCR Scanned Fields (${doc.idType})`);
          for (const kvp of ocrFields) {
            printField(kvp.kvpKey.replace('ocr_scanned_', ''), kvp.kvpValue);
          }
        }

        if (reportFields.length) {
          printSubSection(`Validation Report (${doc.idType}${doc.idSubType ? ' - ' + doc.idSubType : ''})`);
          for (const kvp of reportFields) {
            printField(kvp.kvpKey.replace('report.', ''), kvp.kvpValue);
          }
        }

        if (otherFields.length) {
          printSubSection(`Metadata (${doc.idType}${doc.idSubType ? ' - ' + doc.idSubType : ''})`);
          for (const kvp of otherFields) {
            // Skip OCR confidence scores for cleaner output
            if (kvp.kvpKey.endsWith('_ocr_data_confidence')) continue;
            printField(kvp.kvpKey, kvp.kvpValue);
          }
        }
      }

      // Document scans
      if (doc.docScan?.length) {
        printSubSection(`Scans (${doc.idType}${doc.idSubType ? ' - ' + doc.idSubType : ''})`);
        for (const scan of doc.docScan) {
          const parts = [scan.scanSide && `side=${scan.scanSide}`, scan.scanMIME, scan.scanFilename].filter(Boolean);
          console.log(`  │  ${parts.join('  |  ')}`);
        }
      }
    }
  }

  // Entity-level extra data
  if (entity.extraData?.length) {
    printSubSection('Entity-Level Extra Data');
    for (const kvp of entity.extraData) {
      printField(kvp.kvpKey, kvp.kvpValue);
    }
  }
}

async function main() {
  console.log('=== FrankieOne Entity & Document Inquiry (v1.2) ===');
  console.log(`API:      ${API_BASE}`);
  console.log(`Customer: ${CUSTOMER_ID}`);
  console.log(`Child:    ${CHILD_ID || '(none)'}`);

  for (const entity of ENTITIES) {
    await inquireEntity(entity);
  }

  console.log(`\n${'═'.repeat(60)}`);
  console.log('  Inquiry complete');
  console.log(`${'═'.repeat(60)}`);
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
