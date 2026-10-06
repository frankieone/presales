/**
 * Meridian's step-up policy for the typed-in (eKYC) scenario. Ordinary
 * application code — FrankieOne never sees it.
 *
 * Two kinds of signal feed it: the outcome of the typed-in document check, and
 * the answers the applicant gave in Meridian's own forms afterwards. Only an
 * embedded flow can put Meridian's forms between the two SDK steps.
 *
 * Why the step-up is an ID scan + selfie and not a selfie alone: a face match
 * compares the selfie with the photo on an ID document. Typed-in details carry
 * no photo, so the step-up has to capture the document as well.
 */

export const STEP_UP_RULES = [
  {
    id: 'doc-declined',
    label: 'Typed-in document check did not pass',
    weight: 60,
    test: ({ ekycOutcome }) => ekycOutcome === 'declined',
  },
  {
    id: 'doc-pending',
    label: 'Typed-in document check needs review',
    weight: 40,
    test: ({ ekycOutcome }) => ekycOutcome === 'pending',
  },
  {
    id: 'premium',
    label: 'Premium account requested',
    weight: 35,
    test: ({ premiumProduct }) => premiumProduct === true,
  },
  {
    id: 'high-deposits',
    label: 'Expected deposits over $20,000 a month',
    weight: 25,
    test: ({ monthlyDeposits }) => monthlyDeposits === 'over-20k',
  },
  {
    id: 'funds-other',
    label: 'Source of funds is “other”',
    weight: 20,
    test: ({ sourceOfFunds }) => sourceOfFunds === 'other',
  },
];

/** Score at or above which Meridian asks for an ID scan and selfie. */
export const STEP_UP_THRESHOLD = 35;

export function assessStepUp(signals) {
  const triggered = STEP_UP_RULES.filter((r) => {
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
    needsStepUp: score >= STEP_UP_THRESHOLD,
  };
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Compare what the applicant typed in step 1 with what the ID scan read.
 * A field with nothing on either side is reported as `null` (not compared),
 * never as a pass.
 */
export function crossCheck(typed, scanned) {
  const row = (label, a, b) => ({
    label,
    typed: a || '—',
    scanned: b || '—',
    match: a && b ? norm(a) === norm(b) : null,
  });
  return [
    row('Family name', typed?.familyName, scanned?.familyName),
    row('Date of birth', typed?.dateOfBirth, scanned?.dateOfBirth),
    row('Document number', typed?.idNumber, scanned?.idNumber),
  ];
}
