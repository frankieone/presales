/**
 * Journey drop-off tracking.
 *
 * The single most common reason a customer insists on embedded over hosted:
 * they need to know exactly which screen an applicant abandoned on.
 *
 * ---------------------------------------------------------------------------
 * HOW THIS WORKS, AND THE CAVEAT THAT COMES WITH IT
 * ---------------------------------------------------------------------------
 * `journey()` deliberately hides its screens — the host gets one `JourneyResult`
 * at the end and no per-screen callbacks. The per-screen events (`form:welcome:ready`
 * and friends) are emitted on form component instances the journey creates
 * internally and never hands out, so `oneSdk.on('form:welcome:ready', …)` never
 * fires for a journey.
 *
 * What DOES reach the host is the `telemetry` stream, and every screen
 * transition is mirrored onto it via the SDK's own `FormTelemetryDict`:
 *
 *   FORM:WELCOME:LOADED   screen rendered   -> step entered
 *   FORM:WELCOME:READY    CTA clicked       -> step completed
 *   FORM:WELCOME:FAILED   screen errored    -> step failed
 *
 * So the funnel is derived from `telemetry`. Verified against OneSDK 1.10.0.
 *
 * ⚠️  The published docs say telemetry is "used internally by FrankieOne for
 * diagnostic and troubleshooting purposes… not intended for use in your
 * application logic or analytics." Today it is nonetheless the only channel
 * that exposes screen-level progress to a journey host. That makes this
 * mapping accurate but UNSUPPORTED — event names could change without being
 * treated as a breaking change. Ask the IDV team for a supported public step
 * event before a customer builds reporting on it.
 *
 * Everything below is a pure function of the event stream, so when a supported
 * contract does land, only STEP_EVENTS needs rewiring.
 */

/** Ordered steps of an idv/ocr journey, as the applicant meets them. */
export const JOURNEY_STEPS = [
  { key: 'START', label: 'Start', optional: true },
  { key: 'WELCOME', label: 'Welcome', optional: true },
  { key: 'CONSENT', label: 'Consent', optional: true },
  { key: 'DOCUMENT', label: 'Document select', optional: true },
  /**
   * The gap between the applicant finishing consent and the vendor's camera
   * actually appearing. The journey covers it with the `captureLoader` screen.
   *
   * It gets its own step because it is a real place to lose people — the vendor
   * SDK is a large download and this is the slowest moment in the flow on a
   * phone. Without it, anyone who bailed while the vendor loaded fell into a
   * blind spot: CONSENT was already completed and CAPTURE had not begun, so no
   * step was open and the drop-off could not be attributed to anything.
   */
  { key: 'PREPARING', label: 'Loading vendor', optional: false },
  { key: 'CAPTURE', label: 'Capture (vendor)', optional: false },
  { key: 'REVIEW', label: 'Review', optional: true },
  { key: 'VERIFYING', label: 'Verifying', optional: false },
  { key: 'RESULT', label: 'Result', optional: true },
];

/**
 * telemetry eventName -> what it means for the funnel.
 * `enter` marks a step started, `exit` marks it completed, `fail` marks it
 * errored, `friction` records a stumble that did not end the step.
 */
const STEP_EVENTS = {
  // --- form screens -------------------------------------------------------
  'FORM:START:LOADED': { step: 'START', kind: 'enter' },
  'FORM:START:READY': { step: 'START', kind: 'exit' },
  'FORM:START:FAILED': { step: 'START', kind: 'fail' },

  'FORM:WELCOME:LOADED': { step: 'WELCOME', kind: 'enter' },
  'FORM:WELCOME:READY': { step: 'WELCOME', kind: 'exit' },
  'FORM:WELCOME:FAILED': { step: 'WELCOME', kind: 'fail' },

  'FORM:CONSENT:LOADED': { step: 'CONSENT', kind: 'enter' },
  'FORM:CONSENT:READY': { step: 'CONSENT', kind: 'exit' },
  'FORM:CONSENT:FAILED': { step: 'CONSENT', kind: 'fail' },

  'FORM:DOCUMENT:LOADED': { step: 'DOCUMENT', kind: 'enter' },
  'FORM:DOCUMENT:READY': { step: 'DOCUMENT', kind: 'exit' },
  'FORM:DOCUMENT:FAILED': { step: 'DOCUMENT', kind: 'fail' },
  'FORM:DOCUMENT:BACK': { step: 'DOCUMENT', kind: 'friction', note: 'went back' },

  'FORM:REVIEW:LOADED': { step: 'REVIEW', kind: 'enter' },
  'FORM:REVIEW:READY': { step: 'REVIEW', kind: 'exit' },
  'FORM:REVIEW:FAILED': { step: 'REVIEW', kind: 'fail' },
  'FORM:REVIEW:PARTIAL': { step: 'REVIEW', kind: 'friction', note: 'data correction needed' },

  'FORM:RESULT:LOADED': { step: 'RESULT', kind: 'enter' },
  'FORM:RESULT:READY': { step: 'RESULT', kind: 'exit' },
  'FORM:RESULT:TIMEOUT': { step: 'RESULT', kind: 'fail', note: 'timed out' },

  // --- vendor load, then capture (idv + ocr) ------------------------------
  'IDV:SESSION_DATA_GENERATED': { step: 'PREPARING', kind: 'enter' },
  'OCR:SESSION_DATA_GENERATED': { step: 'PREPARING', kind: 'enter' },
  // The vendor is on screen: the loading gap is over and capture has begun.
  'IDV:MOUNT': [
    { step: 'PREPARING', kind: 'exit' },
    { step: 'CAPTURE', kind: 'enter' },
  ],
  'OCR:MOUNT': [
    { step: 'PREPARING', kind: 'exit' },
    { step: 'CAPTURE', kind: 'enter' },
  ],
  // A vendor that never loads fails PREPARING, not CAPTURE — there was no
  // camera for the applicant to abandon.
  'IDV:VENDOR_FAILED_LOADING': { step: 'PREPARING', kind: 'fail', note: 'vendor failed to load' },
  'OCR:VENDOR_FAILED_LOADING': { step: 'PREPARING', kind: 'fail', note: 'vendor failed to load' },
  'IDV:MOUNT:ERROR': { step: 'PREPARING', kind: 'fail', note: 'vendor failed to mount' },
  'OCR:MOUNT:ERROR': { step: 'PREPARING', kind: 'fail', note: 'vendor failed to mount' },

  'IDV:DETECTION_SUCCESS': { step: 'CAPTURE', kind: 'exit' },
  'IDV:RESULTS': { step: 'CAPTURE', kind: 'exit' },
  'OCR:RESULTS': { step: 'CAPTURE', kind: 'exit' },
  'IDV:DETECTION_FAILED': { step: 'CAPTURE', kind: 'friction', note: 'capture retry' },
  'IDV:INPUT_REQUIRED': { step: 'CAPTURE', kind: 'friction', note: 'vendor asked again' },
  'OCR:INPUT_REQUIRED': { step: 'CAPTURE', kind: 'friction', note: 'vendor asked again' },
  'IDV:INTERRUPTED': { step: 'CAPTURE', kind: 'fail', note: 'interrupted' },
  'OCR:INTERRUPTED': { step: 'CAPTURE', kind: 'fail', note: 'interrupted' },

  // --- submit / verification ---------------------------------------------
  /**
   * `SUBMIT` is emitted TWICE in an idv run and means something different each
   * time, so it is the one event that maps two ways:
   *
   *   1. right after CONSENT — the entity is saved before the vendor is handed
   *      the applicant. This is the START of the vendor-loading gap.
   *   2. after capture/review — the one that actually precedes verification.
   *
   * Treating the first as "verifying" put the applicant on the Verifying step
   * before they had even seen a camera, and made every mid-capture drop-off
   * report as a drop-off at Verifying.
   *
   * Using it to open PREPARING matters more than it looks: when the vendor
   * fails outright, `IDV:SESSION_DATA_GENERATED` never fires at all and this
   * is the ONLY signal that the applicant left the forms behind. Without it
   * a vendor-load failure leaves no step open and the drop-off is
   * unattributable. `isVerificationSubmit()` decides which of the two it is.
   */
  SUBMIT: [
    { step: 'PREPARING', kind: 'enter', onlyBeforeVerify: true },
    { step: 'VERIFYING', kind: 'enter', gated: true },
  ],
};

/** telemetry payloads arrive as a bare string or `{ eventName, data }`. */
const nameOf = (payload) =>
  typeof payload === 'string' ? payload : payload?.eventName || null;

const blankStep = (def) => ({
  key: def.key,
  label: def.label,
  optional: def.optional,
  host: !!def.host,
  status: 'not_reached', // not_reached | entered | completed | failed | abandoned
  enteredAt: null,
  exitedAt: null,
  dwellMs: null,
  friction: [],
});

/**
 * Build the funnel for a run, splicing in any screens the HOST owns.
 *
 * This matters for the capture-only pattern: with every `with*` screen off,
 * the journey emits telemetry for CAPTURE and nothing else, so a drop-off on
 * the host's own welcome or consent screen is invisible to the SDK. The host
 * has to report those itself — `hostSteps` is how they join the same funnel.
 *
 * @param {{key:string,label:string,before?:string}[]} hostSteps
 *   `before` names the journey step this screen sits in front of; omitted
 *   means it goes at the end (e.g. a host-owned result screen).
 */
const buildSteps = (hostSteps = []) => {
  const out = JOURNEY_STEPS.map(blankStep);
  for (const hs of hostSteps) {
    const step = blankStep({ ...hs, host: true, optional: false });
    const at = hs.before ? out.findIndex((s) => s.key === hs.before) : -1;
    if (at === -1) out.push(step);
    else out.splice(at, 0, step);
  }
  return out;
};

/**
 * @param {(event: {name: string, props: object}) => void} [sink]
 *   Where analytics events go. Swap for GA4 `gtag`, Segment `analytics.track`,
 *   Amplitude, or your own collector — the shape is deliberately vendor-neutral.
 * @param {() => void} [onChange] called whenever the funnel mutates, for UI.
 */
export function createJourneyTracker({ sink = () => {}, onChange = () => {} } = {}) {
  let steps = JOURNEY_STEPS.map(blankStep);
  let runStart = null;
  let firstPaintMs = null;
  let current = null;
  let timeline = [];
  let settled = null;
  let meta = {};
  let bound = false;

  const emit = (name, props) => {
    const event = { name, props: { ...meta, ...props } };
    timeline.push({ ...event, at: Date.now() });
    try {
      sink(event);
    } catch (e) {
      /* a broken sink must never break the flow */
    }
  };

  const byKey = (key) => steps.find((s) => s.key === key);
  const sinceStart = (t) => (runStart ? t - runStart : null);

  /**
   * True once the applicant is past capture, which is what separates the
   * verification SUBMIT from the entity SUBMIT that fires after consent.
   */
  const isVerificationSubmit = () => {
    const capture = byKey('CAPTURE');
    const review = byKey('REVIEW');
    return capture?.status === 'completed' || review?.status === 'completed';
  };

  const handleTelemetry = (payload) => {
    if (!runStart) return; // ignore anything outside a run
    const name = nameOf(payload);
    if (!name) return;
    const now = Date.now();

    if (name === 'JOURNEY:READY' && firstPaintMs === null) {
      firstPaintMs = sinceStart(now);
      emit('journey_first_paint', { elapsedMs: firstPaintMs });
      onChange();
      return;
    }

    const mappings = STEP_EVENTS[name];
    if (!mappings) return;

    // One event can move two steps at once (IDV:MOUNT ends the vendor load and
    // begins capture), so a mapping may be a list.
    for (const mapping of Array.isArray(mappings) ? mappings : [mappings]) {
      applyMapping(mapping, now);
    }
    onChange();
  };

  const applyMapping = (mapping, now) => {
    // The two faces of SUBMIT — see its entry in STEP_EVENTS.
    if (mapping.gated && !isVerificationSubmit()) return;
    if (mapping.onlyBeforeVerify && isVerificationSubmit()) return;

    const step = byKey(mapping.step);
    if (!step) return;

    if (mapping.kind === 'enter') {
      /**
       * Already on this step — keep the original entry time.
       *
       * Several events can mark the same arrival: PREPARING opens on the
       * pre-capture SUBMIT and again on IDV:SESSION_DATA_GENERATED. Letting
       * the second one restart the clock reported the vendor load as ~1ms
       * instead of the ~800ms it actually took, which would hide the slowest
       * moment in the flow — exactly the thing this is meant to measure.
       *
       * A genuine retry re-enters from 'completed' or 'failed', so it still
       * restarts the clock and keeps its friction log.
       */
      if (step.status === 'entered') return;
      step.status = 'entered';
      step.enteredAt = now;
      step.exitedAt = null;
      step.dwellMs = null;
      current = step.key;
      emit('journey_step_entered', {
        step: step.key,
        stepIndex: steps.indexOf(step),
        sinceStartMs: sinceStart(now),
      });
    } else if (mapping.kind === 'exit') {
      if (step.status === 'completed') return; // ignore duplicate exits
      step.status = 'completed';
      step.exitedAt = now;
      step.dwellMs = step.enteredAt ? now - step.enteredAt : null;
      emit('journey_step_completed', {
        step: step.key,
        stepIndex: steps.indexOf(step),
        dwellMs: step.dwellMs,
        sinceStartMs: sinceStart(now),
      });
    } else if (mapping.kind === 'fail') {
      step.status = 'failed';
      step.exitedAt = now;
      step.dwellMs = step.enteredAt ? now - step.enteredAt : null;
      emit('journey_step_failed', {
        step: step.key,
        reason: mapping.note,
        dwellMs: step.dwellMs,
      });
    } else if (mapping.kind === 'friction') {
      step.friction.push({ note: mapping.note, at: now });
      emit('journey_friction', { step: step.key, kind: mapping.note });
    }
  };

  return {
    /**
     * Record entry to a screen the HOST owns. Emits the same
     * `journey_step_entered` event an SDK screen does, so a host screen and a
     * journey screen are indistinguishable downstream — which is the point.
     */
    enterHostStep(key) {
      if (!runStart) return;
      const step = steps.find((s) => s.key === key);
      if (!step) return;
      const now = Date.now();
      step.status = 'entered';
      step.enteredAt = now;
      step.exitedAt = null;
      step.dwellMs = null;
      current = key;
      emit('journey_step_entered', {
        step: key,
        stepIndex: steps.indexOf(step),
        host: true,
        sinceStartMs: sinceStart(now),
      });
      onChange();
    },

    /** Record that a host-owned screen was completed. */
    completeHostStep(key) {
      if (!runStart) return;
      const step = steps.find((s) => s.key === key);
      if (!step || step.status === 'completed') return;
      const now = Date.now();
      step.status = 'completed';
      step.exitedAt = now;
      step.dwellMs = step.enteredAt ? now - step.enteredAt : null;
      emit('journey_step_completed', {
        step: key,
        stepIndex: steps.indexOf(step),
        host: true,
        dwellMs: step.dwellMs,
        sinceStartMs: sinceStart(now),
      });
      onChange();
    },

    /** Subscribe once to the SDK's telemetry stream. */
    attach(oneSdk) {
      if (bound || !oneSdk) return;
      bound = true;
      oneSdk.on('telemetry', handleTelemetry);
    },

    beginRun(runMeta = {}) {
      const { hostSteps, ...rest } = runMeta;
      steps = buildSteps(hostSteps);
      runStart = Date.now();
      firstPaintMs = null;
      current = null;
      timeline = [];
      settled = null;
      meta = rest;
      emit('journey_started', {});
      onChange();
    },

    /**
     * Close the run off against the JourneyResult.
     *
     * Drop-off is the last step the applicant entered but never completed.
     * An `abandoned` or `error` outcome means they did not reach the end, so
     * that step is where you lost them.
     */
    endRun(result) {
      if (!runStart) return null;
      const now = Date.now();
      const totalMs = now - runStart;
      settled = result;

      const didNotFinish = result?.outcome === 'abandoned' || result?.outcome === 'error';
      // The step they were actually ON is the one entered most recently —
      // NOT the last one in flow order. Steps do not always open in order:
      // the journey can have an earlier step still open while a later one
      // starts, so ordering by array index reports the wrong screen.
      const stuck = steps
        .filter((s) => s.status === 'entered' && s.enteredAt)
        .sort((a, b) => b.enteredAt - a.enteredAt)[0];

      let dropOff = null;
      if (didNotFinish && stuck) {
        stuck.status = 'abandoned';
        stuck.dwellMs = stuck.enteredAt ? now - stuck.enteredAt : null;
        dropOff = { step: stuck.key, label: stuck.label, dwellMs: stuck.dwellMs };
        emit('journey_abandoned', {
          step: stuck.key,
          stepIndex: steps.indexOf(stuck),
          host: stuck.host,
          dwellMs: stuck.dwellMs,
          sinceStartMs: totalMs,
          outcome: result?.outcome,
          reason: result?.reason,
        });
      }

      emit('journey_completed', {
        outcome: result?.outcome,
        reason: result?.reason,
        totalMs,
        firstPaintMs,
        stepsCompleted: steps.filter((s) => s.status === 'completed').length,
        stepsReached: steps.filter((s) => s.status !== 'not_reached').length,
        frictionCount: steps.reduce((n, s) => n + s.friction.length, 0),
        dropOffStep: dropOff?.step || null,
      });

      runStart = null;
      current = null;
      onChange();
      return { dropOff, totalMs };
    },

    snapshot() {
      const now = Date.now();
      return {
        steps: steps.map((s) => ({
          ...s,
          // live dwell for the step currently on screen
          dwellMs:
            s.dwellMs ?? (s.status === 'entered' && s.enteredAt ? now - s.enteredAt : null),
        })),
        current,
        firstPaintMs,
        totalMs: runStart ? now - runStart : settled ? null : null,
        running: !!runStart,
        timeline,
        dropOff:
          steps.find((s) => s.status === 'abandoned')
            ? {
                step: steps.find((s) => s.status === 'abandoned').key,
                label: steps.find((s) => s.status === 'abandoned').label,
                dwellMs: steps.find((s) => s.status === 'abandoned').dwellMs,
              }
            : null,
      };
    },
  };
}

/**
 * Default sink — logs in a shape you can paste into GA4 / Segment.
 * Replace with the real collector in a customer integration.
 */
export const consoleSink = ({ name, props }) => {
  // eslint-disable-next-line no-console
  console.log(`[analytics] ${name}`, props);
};
