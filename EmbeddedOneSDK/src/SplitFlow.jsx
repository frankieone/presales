import { useEffect, useRef, useState, useCallback } from 'react';
import useOneSDK from './useOneSDK';
import WelcomeScreen from './screens/WelcomeScreen';
import ConsentScreen from './screens/ConsentScreen';
import ReviewScreen from './screens/ReviewScreen';
import ResultScreen from './screens/ResultScreen';

const STEPS = ['welcome', 'consent', 'document', 'ocr', 'review', 'biometrics', 'result'];

const SplitFlow = () => {
  const [step, setStep] = useState('welcome');
  const [documentData, setDocumentData] = useState(null);
  const [resultData, setResultData] = useState({ success: false, entityId: null });
  const initRef = useRef(false);
  const ocrRef = useRef(null);
  const biometricsRef = useRef(null);

  const config = {
    mode: 'development',
    recipe: {
      ocr: {
        maxDocumentCount: 3,
        provider: { name: 'daon' },
      },
      form: {
        provider: { name: 'react' },
      },
    },
  };

  const { oneSDKInstance, error, loading } = useOneSDK({ config });

  const sdkVisible = ['document', 'ocr', 'biometrics'].includes(step);

  const progressIndex = STEPS.indexOf(step);

  const mountDocumentForm = useCallback(() => {
    if (!oneSDKInstance) return;
    const sdk = oneSDKInstance;
    const container = '#sdk-container';

    const documentForm = sdk.component('form', { name: 'DOCUMENT', showPreps: true });
    documentForm.mount(container);

    documentForm.on('form:document:ready', ({ inputInfo }) => {
      console.log('Document selected:', inputInfo.documentType);
      setStep('ocr');

      const ocr = sdk.component('ocr', {
        documents: [{ type: inputInfo.documentType, countries: ['AUS'] }],
      });
      ocrRef.current = ocr;
      ocr.mount(container);

      ocr.on('results', ({ document }) => {
        if (document) {
          console.log('OCR results:', document);
          setDocumentData(document);
          setStep('review');
        }
      });

      ocr.on('error', (err) => console.error('OCR error:', err));
    });
  }, [oneSDKInstance]);

  const mountBiometrics = useCallback(() => {
    if (!oneSDKInstance) return;
    const sdk = oneSDKInstance;
    const container = '#sdk-container';

    const biometrics = sdk.component('biometrics');
    biometricsRef.current = biometrics;
    biometrics.mount(container);

    biometrics.on('results', (result) => {
      console.log('Biometrics results:', result);
      setResultData({ success: true, entityId: result?.entityId || null });
      setStep('result');
    });

    biometrics.on('error', (err) => {
      console.error('Biometrics error:', err);
      setResultData({ success: false, entityId: null });
      setStep('result');
    });
  }, [oneSDKInstance]);

  useEffect(() => {
    if (!oneSDKInstance || initRef.current) return;
    initRef.current = true;

    // Log all SDK events for debugging / analytics demo
    oneSDKInstance.on('*', (event) => console.log('SDK event:', event));
  }, [oneSDKInstance]);

  const handleStart = () => setStep('consent');

  const handleConsent = () => {
    setStep('document');
    // Small delay to ensure container is visible before mounting
    setTimeout(() => mountDocumentForm(), 50);
  };

  const handleReviewConfirm = () => {
    setStep('biometrics');
    setTimeout(() => mountBiometrics(), 50);
  };

  const handleRetake = () => {
    setStep('document');
    setTimeout(() => mountDocumentForm(), 50);
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span className="loading-text">Initialising verification...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <h3>Something went wrong</h3>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <>
      <header className="app-header">
        <div className="app-header-logo">ID</div>
        <span className="app-header-title">Identity Verification</span>
      </header>

      <div className="app-content">
        {/* Progress bar */}
        <div className="progress-bar">
          {STEPS.map((s, i) => (
            <div
              key={s}
              className={`progress-step${i < progressIndex ? ' completed' : ''}${i === progressIndex ? ' active' : ''}`}
            />
          ))}
        </div>

        {/* Custom screens — shown when SDK container is hidden */}
        {step === 'welcome' && <WelcomeScreen onStart={handleStart} />}
        {step === 'consent' && <ConsentScreen onConsent={handleConsent} />}
        {step === 'review' && (
          <ReviewScreen
            documentData={documentData}
            onConfirm={handleReviewConfirm}
            onRetake={handleRetake}
          />
        )}
        {step === 'result' && (
          <ResultScreen
            success={resultData.success}
            entityId={resultData.entityId}
          />
        )}

        {/* SDK container — always in DOM, hidden when custom screens are active */}
        <div
          id="sdk-container"
          className="sdk-container"
          style={{
            visibility: sdkVisible ? 'visible' : 'hidden',
            height: sdkVisible ? 'auto' : 0,
            overflow: sdkVisible ? 'visible' : 'hidden',
          }}
        />
      </div>
    </>
  );
};

export default SplitFlow;
