/**
 * Meridian's own risk policy. Ordinary application code — FrankieOne never
 * sees it, and changing it needs no request to anyone.
 *
 * This runs in the gap between document capture and the selfie, which is a gap
 * that only exists because the flow is embedded. In a hosted flow OCR and
 * biometrics are welded together and every applicant does both.
 */

/** Illustrative. Replace with the customer's real per-check pricing. */
export const BIOMETRIC_CHECK_COST_AUD = 2.5;

export const RISK_RULES = [
  {
    id: 'expiring-soon',
    label: 'Licence expires within 90 days',
    weight: 40,
    test: ({ documentExpiryDays }) =>
      documentExpiryDays !== null && documentExpiryDays < 90,
  },
  {
    id: 'young-applicant',
    label: 'Applicant under 21',
    weight: 20,
    test: ({ age }) => age !== null && age < 21,
  },
  {
    id: 'name-mismatch',
    label: 'Document name differs from the application',
    weight: 50,
    test: ({ nameMatches }) => nameMatches === false,
  },
  {
    id: 'high-value',
    label: 'Premium account requested',
    weight: 35,
    test: ({ premiumProduct }) => premiumProduct === true,
  },
];

/** Score at or above which Meridian pays for a biometric check. */
export const BIOMETRIC_THRESHOLD = 35;

export function assessRisk(signals) {
  const triggered = RISK_RULES.filter((r) => {
    try {
      return r.test(signals);
    } catch {
      return false;
    }
  });
  const score = triggered.reduce((n, r) => n + r.weight, 0);
  return {
    score,
    triggered: triggered.map((r) => r.label),
    needsBiometrics: score >= BIOMETRIC_THRESHOLD,
  };
}

export const daysUntil = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((d.getTime() - Date.now()) / 86400000);
};

export const ageFrom = (dobStr) => {
  if (!dobStr) return null;
  const d = new Date(dobStr);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor((Date.now() - d.getTime()) / (365.25 * 86400000));
};

/** Compare the document name against what the applicant typed. */
export const namesMatch = (documentName, applied) => {
  if (!documentName) return true; // nothing to contradict
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const doc = norm(documentName);
  return doc.includes(norm(applied.familyName)) || norm(applied.familyName).includes(doc);
};
