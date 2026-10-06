import { useCallback, useMemo, useRef, useState } from 'react';
import { JourneyName } from '@frankieone/one-sdk';
import useOneSDK from './useOneSDK';
import { BRAND } from './brand';
import {
  BIOMETRIC_CHECK_COST_AUD,
  BIOMETRIC_THRESHOLD,
  assessRisk,
  ageFrom,
  daysUntil,
  namesMatch,
} from './riskRules';

const IDV_PROVIDER = import.meta.env.VITE_FRANKIE_IDV_PROVIDER || 'daon';

const PRODUCTS = [
  {
    id: 'everyday',
    name: 'Everyday Account',
    blurb: 'No monthly fee. Visa debit card. Apple Pay and Google Pay.',
    premium: false,
  },
  {
    id: 'premium',
    name: 'Premium Account',
    blurb: 'Overdraft to $10,000, travel insurance, no international fees.',
    premium: true,
  },
];

/** Meridian's own application steps. Verification is one of them, not a detour. */
const STEPS = [
  { key: 'details', label: 'About you' },
  { key: 'product', label: 'Your account' },
  { key: 'identity', label: 'Identity' },
  { key: 'approved', label: 'Done' },
];

const AccountOpening = () => {
  const [step, setStep] = useState('details');
  const [applicant, setApplicant] = useState({
    givenName: '',
    familyName: '',
    email: '',
  });
  const [product, setProduct] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [failure, setFailure] = useState(null);
  const [biometricsRan, setBiometricsRan] = useState(false);

  const journeyRef = useRef(null);
  const captureElRef = useRef(null);
  const selfieElRef = useRef(null);

  const config = useMemo(
    () => ({
      mode: 'development',
      recipe: {
        ocr: { maxDocumentCount: 3 },
        idv: { provider: { name: IDV_PROVIDER } },
        form: { provider: { name: 'react' } },
      },
    }),
    [],
  );

  const { oneSDKInstance, error, loading } = useOneSDK({ config });

  const stepIndex = STEPS.findIndex(
    (s) => s.key === (step === 'assessing' || step === 'selfie' ? 'identity' : step),
  );

  /**
   * Step 3 of Meridian's application.
   *
   * The OCR journey captures the licence and settles WITHOUT running a check
   * (`triggerVerificationOnSubmit: false`). That is what leaves room for
   * Meridian's own decision before any biometric spend.
   */
  const startIdentity = useCallback(async () => {
    if (!oneSDKInstance || !captureElRef.current) return;
    setStep('identity');

    const handle = oneSDKInstance.journey(JourneyName.OCR, {
      container: captureElRef.current,
      withConsent: true,
      withReview: true,
      withResult: false, // Meridian renders its own outcome
      triggerVerificationOnSubmit: false,
      style: BRAND.style,
      consent: BRAND.copy.consent,
      review: BRAND.copy.review,
      captureLoader: BRAND.copy.captureLoader,
    });
    journeyRef.current = handle;

    const captured = await handle.start();

    if (captured.outcome !== 'success') {
      setFailure(captured);
      setStep('failed');
      return;
    }

    // --- Meridian's decision, in Meridian's code ---
    setStep('assessing');
    const individual = oneSDKInstance.individual();
    const read = (f) => {
      try {
        return individual.access(f)?.getValue?.() ?? null;
      } catch {
        return null;
      }
    };

    const documentName = read('name')?.displayName || read('name')?.familyName || null;
    const signals = {
      age: ageFrom(read('dateOfBirth')),
      documentExpiryDays: daysUntil(read('idExpiry')),
      nameMatches: namesMatch(documentName, applicant),
      premiumProduct: product?.premium === true,
    };

    const result = assessRisk(signals);
    setAssessment({ ...result, signals });

    if (!result.needsBiometrics) {
      setStep('approved');
      return;
    }

    // Elevated risk only: now spend money on a biometric check.
    setStep('selfie');
    const biometrics = oneSDKInstance.component('biometrics');
    biometrics.on('results', () => {
      setBiometricsRan(true);
      setStep('approved');
    });
    biometrics.on('error', (e) => {
      setFailure({ outcome: 'error', reason: 'biometrics', message: e?.message });
      setStep('failed');
    });
    biometrics.mount(selfieElRef.current);
  }, [oneSDKInstance, applicant, product]);

  const restart = () => {
    journeyRef.current?.destroy?.();
    setStep('details');
    setApplicant({ givenName: '', familyName: '', email: '' });
    setProduct(null);
    setAssessment(null);
    setFailure(null);
    setBiometricsRan(false);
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

  const detailsValid =
    applicant.givenName.trim() && applicant.familyName.trim() && applicant.email.includes('@');

  return (
    <div className="bank">
      {/* Meridian's chrome — stays put through verification, because the
          verification runs inside this page rather than in an iframe. */}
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

        {/* ---- Step 1 ---- */}
        {step === 'details' && (
          <div className="bank-card">
            <h2>Open your account</h2>
            <p className="bank-sub">Takes about three minutes.</p>
            <label className="bank-field">
              <span>Given name</span>
              <input
                value={applicant.givenName}
                onChange={(e) => setApplicant({ ...applicant, givenName: e.target.value })}
                placeholder="Jane"
              />
            </label>
            <label className="bank-field">
              <span>Family name</span>
              <input
                value={applicant.familyName}
                onChange={(e) => setApplicant({ ...applicant, familyName: e.target.value })}
                placeholder="Citizen"
              />
            </label>
            <label className="bank-field">
              <span>Email</span>
              <input
                value={applicant.email}
                onChange={(e) => setApplicant({ ...applicant, email: e.target.value })}
                placeholder="jane@example.com"
              />
            </label>
            <button
              className="btn-primary"
              disabled={!detailsValid}
              style={{ opacity: detailsValid ? 1 : 0.5 }}
              onClick={() => setStep('product')}
            >
              Continue
            </button>
          </div>
        )}

        {/* ---- Step 2 ---- */}
        {step === 'product' && (
          <div className="bank-card">
            <h2>Choose your account</h2>
            <p className="bank-sub">You can change this later.</p>
            {PRODUCTS.map((p) => (
              <button
                key={p.id}
                className={`product${product?.id === p.id ? ' selected' : ''}`}
                onClick={() => setProduct(p)}
              >
                <span className="product-name">{p.name}</span>
                <span className="product-blurb">{p.blurb}</span>
              </button>
            ))}
            <button
              className="btn-primary"
              disabled={!product}
              style={{ opacity: product ? 1 : 0.5 }}
              onClick={startIdentity}
            >
              Continue
            </button>
          </div>
        )}

        {/* ---- Step 3: the SDK, inside Meridian's card ---- */}
        <div
          className="bank-card sdk"
          style={{
            display: step === 'identity' ? 'block' : 'none',
            minHeight: step === 'identity' ? 440 : 0,
          }}
        >
          <h2>Verify your identity</h2>
          <p className="bank-sub">
            We need to see your driver&apos;s licence or passport.
          </p>
          <div ref={captureElRef} />
        </div>

        {step === 'assessing' && (
          <div className="bank-card">
            <div className="spinner" />
            <h2>Checking your details</h2>
            <p className="bank-sub">One moment.</p>
          </div>
        )}

        {/* ---- Step 4: selfie, ONLY when the score demands it ---- */}
        <div
          className="bank-card sdk"
          style={{
            display: step === 'selfie' ? 'block' : 'none',
            minHeight: step === 'selfie' ? 440 : 0,
          }}
        >
          <h2>One more check</h2>
          <p className="bank-sub">
            Please take a quick selfie so we can match it to your licence.
          </p>
          <div ref={selfieElRef} />
        </div>

        {/* ---- Done ---- */}
        {step === 'approved' && (
          <div className="bank-card">
            <div className="result-icon success">✓</div>
            <h2>Your account is open</h2>
            <p className="bank-sub">
              Welcome to {BRAND.shortName}, {applicant.givenName}. Your {product?.name} is
              ready and your card is on its way.
            </p>

            {/* Meridian's own audit trail of what it decided and why. */}
            <div className="audit">
              <div className="audit-row">
                <span>Risk score</span>
                <span>
                  {assessment?.score} / threshold {BIOMETRIC_THRESHOLD}
                </span>
              </div>
              <div className="audit-row">
                <span>Biometric check</span>
                <span className={biometricsRan ? 'ran' : 'skipped'}>
                  {biometricsRan
                    ? 'Run'
                    : `Not run — $${BIOMETRIC_CHECK_COST_AUD.toFixed(2)} not spent`}
                </span>
              </div>
              {assessment?.triggered?.length > 0 && (
                <div className="audit-row">
                  <span>Triggered</span>
                  <span>{assessment.triggered.join(', ')}</span>
                </div>
              )}
              <div className="audit-row">
                <span>Steps asked of the applicant</span>
                <span>{biometricsRan ? '4 (licence + selfie)' : '3 (licence only)'}</span>
              </div>
            </div>

            <button className="btn-secondary" onClick={restart}>
              Run another application
            </button>
          </div>
        )}

        {step === 'failed' && (
          <div className="bank-card">
            <div className="result-icon failed">✕</div>
            <h2>We couldn&apos;t verify you online</h2>
            <p className="bank-sub">
              Nothing is wrong with your application — call us on 13 00 00 and we&apos;ll
              finish it another way.
            </p>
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

export default AccountOpening;
