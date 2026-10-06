import { useEffect } from 'react';
import useOneSDK from './useOneSDK';

const OneSDKFlow = () => {
  const config = {
    mode: 'development',
    recipe: {
      ocr: {
        provideReviewScreen: false,
        provider: { name: 'incode' },
      },
      biometrics: {
        provider: { name: 'incode' },
      },
      form: {
        provider: {
          name: 'react',
          googleApiKey: import.meta.env.VITE_GOOGLE_PLACES_API_KEY,
        },
      },
    },
  };

  const { oneSDKInstance, error, loading } = useOneSDK({ config });

  const initOneSDK = () => {
    oneSDKInstance.on('*', console.log);

    const idv = oneSDKInstance.flow('idv');

    const welcome = oneSDKInstance.component('form', {
      name: 'WELCOME',
      type: 'ocr',
    });

    const consent = oneSDKInstance.component('form', {
      name: 'CONSENT',
      type: 'ocr',
    });

    const review = oneSDKInstance.component('form', {
      name: 'REVIEW',
      type: 'ocr',
      verify: true,
    });

    const formResult = oneSDKInstance.component('form', {
      name: 'RESULT',
      type: 'manual',
      state: 'SUCCESS',
      title: { label: 'Complete' },
      descriptions: [{ label: 'Process is now complete.' }],
      cta: { label: 'Done' },
    });

    welcome.mount('#onesdk-container');

    welcome.on('form:welcome:ready', () => {
      consent.mount('#onesdk-container');
    });

    consent.on('form:consent:ready', async () => {
      idv.mount('#onesdk-container');
    });

    idv.on('results', ({ checkStatus }) => {
      if (checkStatus) {
        review.mount('#onesdk-container');
      }
    });

    review.on('form:review:ready', async () => {
      formResult.mount('#onesdk-container');
    });
  };

  useEffect(() => {
    if (oneSDKInstance) {
      initOneSDK();
    }
  }, [oneSDKInstance]);

  if (error) {
    return <div>Error: {error}</div>;
  }

  return loading ? (
    <div>Loading...</div>
  ) : (
    <div id="onesdk-container" className="onesdk-container"></div>
  );
};

export default OneSDKFlow;
