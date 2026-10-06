import { useCallback, useMemo, useRef, useState } from 'react';
import { JourneyName } from '@frankieone/one-sdk';
import useOneSDK from './useOneSDK';
import { BRAND } from './brand';
import { STEP_UP_THRESHOLD, assessStepUp, crossCheck } from './stepUpRules';

const IDV_PROVIDER = import.meta.env.VITE_FRANKIE_IDV_PROVIDER || 'daon';

const PRODUCTS = [
  { id: 'everyday', name: 'Everyday Account', premium: false },
  { id: 'premium', name: 'Premium Account', premium: true },
];

const DEPOSITS = [
  { id: 'under-5k', label: 'Under $5,000' },
  { id: '5k-20k', label: '$5,000 – $20,000' },
  { id: 'over-20k', label: 'Over $20,000' },
];

const FUNDS = [
  { id: 'salary', label: 'Salary or wages' },
  { id: 'business', label: 'Business income' },
  { id: 'savings', label: 'Savings or investments' },
  { id: 'other', label: 'Other' },
];

/**
 * Presenter-only. `simulate` settles a journey from a fixture with no vendor or
 * backend — the step-up's camera capture cannot run in a desktop browser, so
 * this is how you walk a customer through both branches on a laptop.
 */
const SIMULATE_EKYC = [
  { value: '', label: 'Real check (type testbed details)' },
  { value: 'success/verified', label: 'Simulate: passed' },
  { value: 'pending/manual_review', label: 'Simulate: needs review' },
  { value: 'declined/checks_failed', label: 'Simulate: failed' },
];
const SIMULATE_IDV = [
  { value: '', label: 'Real capture (needs a phone camera)' },
  { value: 'success/verified', label: 'Simulate: passed' },
  { value: 'declined/checks_failed', label: 'Simulate: failed' },
];

/** BRAND's consent mentions a selfie; step 1 here takes typed details only. */
const EKYC_CONSENT = {
  ...BRAND.copy.consent,
  descriptions: [
    { label: 'We check the ID details you type against official records. If we need more, we’ll ask for a photo of your ID and a short selfie. Your data is encrypted and never used for marketing.' },
  ],
};

const STEPS = [
  { key: 'identity', label: 'Your ID' },
  { key: 'details', label: 'About you' },
  { key: 'stepup', label: 'Extra check' },
  { key: 'done', label: 'Done' },
];

const STEP_FOR = { assessing: 'stepup', verifying: 'stepup' };

const StepUpFlow = () => {
  const [step, setStep] = useState('start');
  const [simulate, setSimulate] = useState({ ekyc: '', idv: '' });
  const [ekyc, setEkyc] = useState(null);
  const [typed, setTyped] = useState(null);
  const [answers, setAnswers] = useState({ product: null, deposits: null, funds: null });
  const [assessment, setAssessment] = useState(null);
  const [idv, setIdv] = useState(null);
  const [checks, setChecks] = useState(null);
  const [failure, setFailure] = useState(null);

  const journeyRef = useRef(null);
  const ekycElRef = useRef(null);
  const idvElRef = useRef(null);

  const config = useMemo(
    () => ({
      mode: 'development',
      recipe: {
        idv: { provider: { name: IDV_PROVIDER } },
        form: { provider: { name: 'react' } },
      },
    }),
    [],
  );

  const { oneSDKInstance, error, loading } = useOneSDK({ config });

  /** Read one public accessor off the entity the SDK holds for this session. */
  const read = useCallback(
    (field) => {
      try {
        return oneSDKInstance.individual().access(field)?.getValue?.() ?? null;
      } catch {
        return null;
      }
    },
    [oneSDKInstance],
  );

  /**
   * Step 1: the applicant types their ID details. `journey('ekyc')` runs
   * personal details → ID form → review, and the review screen submits and
   * verifies itself. With `withResult: false` it settles straight back to us.
   */
  const startEkyc = useCallback(async () => {
    if (!oneSDKInstance || !ekycElRef.current) return;
    setStep('identity');

    const handle = oneSDKInstance.journey(JourneyName.EKYC, {
      container: ekycElRef.current,
      withConsent: true,
      withReview: true,
      withResult: false,
      style: BRAND.style,
      consent: EKYC_CONSENT,
      ...(simulate.ekyc && { simulate: simulate.ekyc }),
    });
    journeyRef.current = handle;
    const result = await handle.start();
    setEkyc(result);

    if (result.outcome === 'error' || result.outcome === 'abandoned') {
      setFailure({ stage: 'Typed-in document check', ...result });
      setStep('failed');
      return;
    }

    // Keep what was typed: the step-up later checks the scan against it.
    const name = read('name');
    const doc = (read('documents') || [])[0];
    setTyped({
      givenName: name?.givenName || '',
      familyName: name?.familyName || '',
      dateOfBirth: read('dateOfBirth') || doc?.dateOfBirth || '',
      idType: doc?.idType || '',
      idNumber: doc?.idNumber || '',
      region: doc?.region || '',
      documentId: doc?.documentId || null,
    });
    setStep('details');
  }, [oneSDKInstance, simulate.ekyc, read]);

  /** Step 3, only when Meridian's own rules say so: ID scan + selfie. */
  const startStepUp = useCallback(async () => {
    if (!oneSDKInstance || !idvElRef.current) return;
    setStep('verifying');

    const handle = oneSDKInstance.journey(JourneyName.IDV, {
      container: idvElRef.current,
      withWelcome: false,
      withConsent: false, // consent was given in step 1, on the same entity
      withReview: false,
      withResult: false,
      style: BRAND.style,
      captureLoader: BRAND.copy.captureLoader,
      verifying: BRAND.copy.verifying,
      ...(simulate.idv && { simulate: simulate.idv }),
    });
    journeyRef.current = handle;
    const result = await handle.start();
    setIdv(result);

    // The scanned document is the one that was not there after step 1.
    const docs = read('documents') || [];
    const scan = docs.find((d) => d?.documentId && d.documentId !== typed?.documentId);
    const ocr = scan?.ocrResult || {};
    setChecks(
      crossCheck(typed, {
        familyName: ocr.lastName || ocr.familyName || '',
        dateOfBirth: scan?.dateOfBirth || ocr.dateOfBirth || '',
        idNumber: scan?.idNumber || ocr.documentNumber || '',
      }),
    );
    setStep('done');
  }, [oneSDKInstance, simulate.idv, read, typed]);

  /** Step 2 submit: Meridian's decision, in Meridian's code. */
  const assess = () => {
    setStep('assessing');
    const result = assessStepUp({
      ekycOutcome: ekyc?.outcome,
      premiumProduct: answers.product?.premium === true,
      monthlyDeposits: answers.deposits,
      sourceOfFunds: answers.funds,
    });
    setAssessment(result);
    if (result.needsStepUp) startStepUp();
    else setStep('done');
  };

  const restart = () => {
    journeyRef.current?.destroy?.();
    setStep('start');
    setEkyc(null);
    setTyped(null);
    setAnswers({ product: null, deposits: null, funds: null });
    setAssessment(null);
    setIdv(null);
    setChecks(null);
    setFailure(null);
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span className="loading-text">Loading…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="error-screen">
        <h3>Could not start</h3>
        <p>{error}</p>
      </div>
    );
  }

  const stepIndex = STEPS.findIndex((s) => s.key === (STEP_FOR[step] || step));
  const answersValid = answers.product && answers.deposits && answers.funds;
  const approved =
    step === 'done' && (assessment?.needsStepUp ? idv?.outcome === 'success' : ekyc?.outcome !== 'declined');

  return (
    <div className="bank">
      <header className="bank-header">
        <span className="bank-mark">{BRAND.initials}</span>
        <span className="bank-name">{BRAND.name}</span>
        <span className="bank-help">Need help? 13 00 00</span>
      </header>

      <div className="bank-body">
        <ol className="bank-steps">
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              className={`bank-step${i < stepIndex ? ' done' : ''}${i === stepIndex ? ' current' : ''}`}
            >
              <span className="bank-step-dot">{i < stepIndex ? '✓' : i + 1}</span>
              <span>{s.label}</span>
            </li>
          ))}
        </ol>

        {step === 'start' && (
          <div className="bank-card">
            <h2>Open your account</h2>
            <p className="bank-sub">
              Start with your driver&apos;s licence or passport details — no photo needed. We
              only ask for a scan and a selfie if we need to.
            </p>
            <details className="demo-controls">
              <summary>Demo controls</summary>
              <label className="bank-field">
                <span>Typed-in document check</span>
                <select
                  value={simulate.ekyc}
                  onChange={(e) => setSimulate({ ...simulate, ekyc: e.target.value })}
                >
                  {SIMULATE_EKYC.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="bank-field">
                <span>ID scan + selfie (if triggered)</span>
                <select
                  value={simulate.idv}
                  onChange={(e) => setSimulate({ ...simulate, idv: e.target.value })}
                >
                  {SIMULATE_IDV.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
            </details>
            <button className="btn-primary" onClick={startEkyc}>
              Get started
            </button>
          </div>
        )}

        {/* ---- Step 1: typed-in ID details, inside Meridian's card ---- */}
        <div
          className="bank-card sdk"
          style={{
            display: step === 'identity' ? 'block' : 'none',
            minHeight: step === 'identity' ? 440 : 0,
          }}
        >
          <h2>Your ID details</h2>
          <p className="bank-sub">Type them exactly as they appear on your document.</p>
          <div ref={ekycElRef} />
        </div>

        {/* ---- Step 2: Meridian's own application forms ---- */}
        {step === 'details' && (
          <div className="bank-card">
            <h2>Thanks{typed?.givenName ? `, ${typed.givenName}` : ''}</h2>
            <p className="bank-sub">A few questions about how you&apos;ll use your account.</p>

            <div className="bank-field">
              <span>Account</span>
              {PRODUCTS.map((p) => (
                <button
                  key={p.id}
                  className={`product${answers.product?.id === p.id ? ' selected' : ''}`}
                  onClick={() => setAnswers({ ...answers, product: p })}
                >
                  <span className="product-name">{p.name}</span>
                </button>
              ))}
            </div>
            <label className="bank-field">
              <span>Expected deposits each month</span>
              <select
                value={answers.deposits || ''}
                onChange={(e) => setAnswers({ ...answers, deposits: e.target.value })}
              >
                <option value="" disabled>Choose one</option>
                {DEPOSITS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="bank-field">
              <span>Main source of funds</span>
              <select
                value={answers.funds || ''}
                onChange={(e) => setAnswers({ ...answers, funds: e.target.value })}
              >
                <option value="" disabled>Choose one</option>
                {FUNDS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
            <button
              className="btn-primary"
              disabled={!answersValid}
              style={{ opacity: answersValid ? 1 : 0.5 }}
              onClick={assess}
            >
              Continue
            </button>
          </div>
        )}

        {step === 'assessing' && (
          <div className="bank-card">
            <div className="spinner" />
            <h2>Checking your application</h2>
            <p className="bank-sub">One moment.</p>
          </div>
        )}

        {/* ---- Step 3: ID scan + selfie, ONLY when the rules demand it ---- */}
        <div
          className="bank-card sdk"
          style={{
            display: step === 'verifying' ? 'block' : 'none',
            minHeight: step === 'verifying' ? 440 : 0,
          }}
        >
          <h2>One more check</h2>
          <p className="bank-sub">
            Please scan the {typed?.idType === 'PASSPORT' ? 'passport' : 'licence'} you entered
            earlier, then take a quick selfie so we can match the two.
          </p>
          <div ref={idvElRef} />
        </div>

        {step === 'done' && (
          <div className="bank-card">
            <div className={`result-icon ${approved ? 'success' : 'failed'}`}>
              {approved ? '✓' : '✕'}
            </div>
            <h2>{approved ? 'Your account is open' : 'We need to talk to you'}</h2>
            <p className="bank-sub">
              {approved
                ? `Welcome to ${BRAND.shortName}. Your ${answers.product?.name} is ready.`
                : 'Your application is saved. Call us on 13 00 00 and we’ll finish it another way.'}
            </p>

            <div className="audit">
              <div className="audit-row">
                <span>Typed-in document check</span>
                <span>{ekyc?.outcome}{ekyc?.reason ? ` / ${ekyc.reason}` : ''}</span>
              </div>
              <div className="audit-row">
                <span>Risk score</span>
                <span>{assessment?.score} / threshold {STEP_UP_THRESHOLD}</span>
              </div>
              {assessment?.triggered?.length > 0 && (
                <div className="audit-row">
                  <span>Triggered</span>
                  <span>{assessment.triggered.join(', ')}</span>
                </div>
              )}
              <div className="audit-row">
                <span>ID scan + selfie</span>
                <span className={assessment?.needsStepUp ? 'ran' : 'skipped'}>
                  {assessment?.needsStepUp
                    ? `Run — ${idv?.outcome}${idv?.reason ? ` / ${idv.reason}` : ''}`
                    : 'Not needed'}
                </span>
              </div>
              <div className="audit-row">
                <span>Entity</span>
                <span>{idv?.ref?.entityId || ekyc?.ref?.entityId || '— (simulated)'}</span>
              </div>
            </div>

            {/* Simulated runs put no data on the entity, so there is nothing to compare. */}
            {checks?.some((c) => c.typed !== '—' || c.scanned !== '—') && (
              <table className="crosscheck">
                <thead>
                  <tr><th />
                    <th>Typed in step 1</th>
                    <th>Read from scan</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.label}>
                      <td>{c.label}</td>
                      <td>{c.typed}</td>
                      <td>{c.scanned}</td>
                      <td className={c.match === null ? 'na' : c.match ? 'ok' : 'bad'}>
                        {c.match === null ? '—' : c.match ? '✓' : '✕'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <button className="btn-secondary" onClick={restart}>
              Run another application
            </button>
          </div>
        )}

        {step === 'failed' && (
          <div className="bank-card">
            <div className="result-icon failed">✕</div>
            <h2>We couldn&apos;t verify you online</h2>
            <p className="bank-sub">Call us on 13 00 00 and we&apos;ll finish it another way.</p>
            <pre className="code">{JSON.stringify(failure, null, 2)}</pre>
            <button className="btn-secondary" onClick={restart}>
              Start again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default StepUpFlow;
