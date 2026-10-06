import { JourneyName } from '@frankieone/one-sdk';
import { BRAND } from './brand';

/**
 * The three configurations worth showing a customer, in increasing order of
 * "how much of the UI do you want to own?".
 *
 * Every one of these is the SAME single `journey()` call. The only thing that
 * changes is the options object — which is the whole point of the pitch.
 */

export const PRESETS = [
  {
    id: 'full',
    label: 'Full journey',
    tagline: 'Hosted-equivalent, running in your page',
    blurb:
      'Every screen on, branded and reworded in your own code. Closest thing to Hosted, except the flow runs inside your app and you change the config yourself instead of raising a request.',
    audience: 'The default. Most customers should land here.',
    journey: JourneyName.IDV,
    ownsChrome: false,
    build: () => ({
      withWelcome: true,
      withConsent: true,
      withReview: true,
      // withResult defaults to true — the journey shows the ending.
      style: BRAND.style,
      welcome: BRAND.copy.welcome,
      consent: BRAND.copy.consent,
      review: BRAND.copy.review,
      captureLoader: BRAND.copy.captureLoader,
      verifying: BRAND.copy.verifying,
      result: BRAND.copy.result,
      maxAttempts: 3,
    }),
  },

  {
    id: 'capture-only',
    label: 'Capture only',
    tagline: 'You own every screen except the camera',
    blurb:
      'All optional screens off and withResult:false, so the journey mounts nothing but the vendor capture step. Your own welcome, consent and result screens sit around it and you render the outcome yourself.',
    audience: 'Customers with a design system they will not bend.',
    journey: JourneyName.IDV,
    ownsChrome: true,
    /**
     * With every journey screen off, the SDK emits telemetry for CAPTURE only —
     * so a drop-off on our own welcome or consent would be invisible. We declare
     * them here and report them ourselves, and they land in the same funnel.
     */
    hostSteps: [
      { key: 'HOST_WELCOME', label: 'Welcome (yours)', before: 'PREPARING' },
      { key: 'HOST_CONSENT', label: 'Consent (yours)', before: 'PREPARING' },
      { key: 'HOST_RESULT', label: 'Result (yours)' },
    ],
    build: () => ({
      withStart: false,
      withWelcome: false,
      withConsent: false,
      withReview: false,
      withResult: false, // host owns the ending; container is emptied on settle
      style: BRAND.style,
      captureLoader: BRAND.copy.captureLoader,
      verifying: BRAND.copy.verifying,
      maxAttempts: 3,
    }),
  },

  {
    id: 'capture-verify-later',
    label: 'Capture, verify later',
    tagline: 'Collect now, decide on your own schedule',
    blurb:
      'triggerVerificationOnSubmit:false captures and saves the data against the entity but never submits it for a check. Settles success / captured so you can run verification server-side when it suits you.',
    audience: 'Batch onboarding, or where a human decides before any check runs.',
    journey: JourneyName.IDV,
    ownsChrome: false,
    build: () => ({
      withWelcome: true,
      withConsent: true,
      withReview: true,
      triggerVerificationOnSubmit: false,
      style: BRAND.style,
      welcome: BRAND.copy.welcome,
      consent: BRAND.copy.consent,
      review: BRAND.copy.review,
      captureLoader: BRAND.copy.captureLoader,
      // `verifying` is deliberately omitted: with triggerVerificationOnSubmit
      // false there is no submit to cover, so that screen never renders.
      result: BRAND.copy.result,
      maxAttempts: 3,
    }),
  },
];

export const getPreset = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];

/**
 * Fixtures for driving an outcome without a camera, a document or a backend
 * decision. Development only — `simulate` mounts no screen at all.
 */
export const SIMULATIONS = [
  { value: '', label: 'Off — run the real flow' },
  { value: 'success/verified', label: 'success / verified' },
  { value: 'success/captured', label: 'success / captured' },
  { value: 'pending/manual_review', label: 'pending / manual_review' },
  { value: 'declined/checks_failed', label: 'declined / checks_failed' },
  { value: 'declined/blocklisted', label: 'declined / blocklisted' },
  { value: 'declined/duplicate', label: 'declined / duplicate' },
  { value: 'abandoned/user_exited', label: 'abandoned / user_exited' },
  { value: 'error/vendor_load_failed', label: 'error / vendor_load_failed' },
  { value: 'error/session_expired', label: 'error / session_expired' },
];

/** What the host app should do with each outcome — straight from the docs. */
export const OUTCOME_GUIDANCE = {
  'success/verified': { tone: 'pass', action: 'Grant access — automated checks passed.' },
  'success/verified_manually': { tone: 'pass', action: 'Grant access — a human reviewer approved.' },
  'success/captured': {
    tone: 'warn',
    action: 'Do NOT grant access. Data captured but no check ran — verify server-side first.',
  },
  pending: { tone: 'warn', action: 'Wait for the webhook or poll. Do not grant access.' },
  declined: { tone: 'fail', action: 'Deny, and route to your own remediation path.' },
  abandoned: { tone: 'warn', action: 'Offer to resume — nothing was decided.' },
  error: { tone: 'fail', action: 'Check `recoverable` and `error.code` before offering a retry.' },
};

export const guidanceFor = (result) => {
  if (!result) return null;
  return (
    OUTCOME_GUIDANCE[`${result.outcome}/${result.reason}`] ||
    OUTCOME_GUIDANCE[result.outcome] ||
    null
  );
};
