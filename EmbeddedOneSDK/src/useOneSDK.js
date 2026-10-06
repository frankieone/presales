import OneSDK from '@frankieone/one-sdk';
import { useEffect, useRef, useState } from 'react';

const CUSTOMER_ID = import.meta.env.VITE_FRANKIE_CUSTOMER_ID;
const API_KEY = import.meta.env.VITE_FRANKIE_API_KEY;
const CHILD_ID = import.meta.env.VITE_FRANKIE_CUSTOMER_CHILD_ID;
const BFF_URL = import.meta.env.VITE_FRANKIE_BFF_URL;

const useOneSDK = ({ config }) => {
  const [oneSDKInstance, setOneSDKInstance] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const initializedRef = useRef(false);

  const generateToken = async () => {
    if (!CUSTOMER_ID || !API_KEY || !BFF_URL) {
      setError('Missing environment variables. Copy env.example to .env.local and fill in your credentials.');
      return null;
    }

    const authToken = btoa([CUSTOMER_ID, CHILD_ID, API_KEY].filter(Boolean).join(':'));
    try {
      const tokenResponse = await fetch(`${BFF_URL}/auth/v2/machine-session`, {
        method: 'POST',
        headers: {
          authorization: `machine ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          permissions: {
            preset: 'one-sdk',
            reference: `demo-${new Date().toISOString()}`,
          },
        }),
      });

      if (!tokenResponse.ok) {
        setError(`Token request failed: ${tokenResponse.status} ${tokenResponse.statusText}`);
        return null;
      }

      return await tokenResponse.json();
    } catch (err) {
      setError(err.message);
      return null;
    }
  };

  const generateOneSDKInstance = async () => {
    setLoading(true);

    const tokenSession = await generateToken();
    if (!tokenSession) {
      setLoading(false);
      return;
    }

    const SDKConfig = config || {
      mode: 'development',
      recipe: {
        form: {
          provider: { name: 'react' },
        },
      },
    };

    const { session, ...rest } = SDKConfig;

    try {
      const oneSDKInit = await OneSDK({
        session: { ...session, ...tokenSession },
        ...rest,
      });
      setOneSDKInstance(oneSDKInit);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initializedRef.current) {
      generateOneSDKInstance();
      initializedRef.current = true;
    }
  }, [config]);

  return { oneSDKInstance, error, loading };
};

export default useOneSDK;
