import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useOneSDK from './useOneSDK';
import { BRAND } from './brand';
import { PRESETS, SIMULATIONS, getPreset, guidanceFor } from './journeyPresets';
import { createJourneyTracker, consoleSink } from './analytics';
import FunnelPanel from './screens/FunnelPanel';
import WelcomeScreen from './screens/WelcomeScreen';
import ConsentScreen from './screens/ConsentScreen';

const IDV_PROVIDER = import.meta.env.VITE_FRANKIE_IDV_PROVIDER || 'daon';

/** Renders the options object as the code a customer would actually paste. */
const renderSnippet = (preset, options) => {
  const body = JSON.stringify(options, null, 2)
    .split('\n')
    .slice(1, -1)
    .map((line) => line.replace(/^  /, '    '))
    .map((line) => line.replace(/"([A-Za-z_$][\w$]*)":/g, '$1:'))
    .join('\n');

  return `const result = await oneSdk
  .journey('${preset.journey}', {
    container: document.getElementById('verify'),
${body}
  })
  .start();`;
};

const JourneyFlow = () => {
  const [presetId, setPresetId] = useState('full');
  const [simulate, setSimulate] = useState('');
  const [phase, setPhase] = useState('config');
  const [result, setResult] = useState(null);
  const [events, setEvents] = useState([]);

  const containerRef = useRef(null);
  const handleRef = useRef(null);
  const eventsBoundRef = useRef(false);

  // --- drop-off analytics ------------------------------------------------
  const [, forceRender] = useState(0);
  const [analyticsLog, setAnalyticsLog] = useState([]);
  const trackerRef = useRef(null);
  if (!trackerRef.current) {
    trackerRef.current = createJourneyTracker({
      sink: (event) => {
        consoleSink(event);
        setAnalyticsLog((prev) => [...prev.slice(-60), { ...event, at: Date.now() }]);
      },
      onChange: () => forceRender((n) => n + 1),
    });
  }
  const tracker = trackerRef.current;

  const preset = getPreset(presetId);

  // Recipe is read at init, not per journey. `idv.provider.name` is required
  // for journey('idv'); `form` is required by every journey.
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

  const options = useMemo(() => {
    const built = preset.build();
    return simulate ? { ...built, simulate } : built;
  }, [preset, simulate]);

  const snippet = useMemo(() => renderSnippet(preset, options), [preset, options]);

  // Custom analytics hook — one of the four reasons a customer picks embedded.
  useEffect(() => {
    if (!oneSDKInstance || eventsBoundRef.current) return;
    eventsBoundRef.current = true;
    tracker.attach(oneSDKInstance);
    oneSDKInstance.on('*', (ev) => {
      const name = ev?.eventName || String(ev);
      setEvents((prev) => [...prev.slice(-40), { name, at: Date.now() }]);
    });
  }, [oneSDKInstance, tracker]);

  // Keep the on-screen dwell timer ticking while a step is open.
  useEffect(() => {
    if (phase !== 'running') return undefined;
    const id = setInterval(() => forceRender((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [phase]);

  const runJourney = useCallback(async () => {
    if (!oneSDKInstance || !containerRef.current) return;

    const began = Date.now();
    // For host-owned chrome the run already began on our welcome screen.
    if (!preset.ownsChrome) {
      tracker.beginRun({ flow: preset.journey, preset: preset.id });
    }

    // This is the entire integration. Everything above is demo chrome.
    const handle = oneSDKInstance.journey(preset.journey, {
      container: containerRef.current,
      ...options,
    });
    handleRef.current = handle;

    // start() settles exactly once and never rejects — no try/catch needed
    // for the happy path. journey() itself can throw pre-flight, above.
    const settled = await handle.start();

    // Our own ending screen counts as a step — but only when the journey
    // actually reached an ending we render. On abandoned/error the applicant
    // never got here, and recording it would steal the drop-off attribution
    // from the step they really left on.
    const reachedAnEnding =
      settled?.outcome === 'success' ||
      settled?.outcome === 'pending' ||
      settled?.outcome === 'declined';
    if (preset.ownsChrome && reachedAnEnding) {
      tracker.enterHostStep('HOST_RESULT');
      tracker.completeHostStep('HOST_RESULT');
    }
    tracker.endRun(settled);
    setResult({ ...settled, elapsedMs: Date.now() - began });
    setPhase('done');
  }, [oneSDKInstance, preset, options, tracker]);

  useEffect(() => {
    if (phase === 'running') runJourney();
  }, [phase, runJourney]);

  const begin = () => {
    setResult(null);
    setEvents([]);
    setAnalyticsLog([]);
    if (preset.ownsChrome) {
      // The funnel starts at OUR first screen, not at the journey call.
      tracker.beginRun({
        flow: preset.journey,
        preset: preset.id,
        hostSteps: preset.hostSteps,
      });
      tracker.enterHostStep('HOST_WELCOME');
      setPhase('chrome-welcome');
    } else {
      setPhase('running');
    }
  };

  const abandon = () => {
    // stop() settles the in-flight start() with abandoned / user_exited.
    handleRef.current?.stop();
  };

  const reset = () => {
    handleRef.current = null;
    setResult(null);
    setPhase('config');
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span className="loading-text">Initialising OneSDK…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <h3>Could not initialise OneSDK</h3>
        <p>{error}</p>
        <p className="hint">
          Check <code>.env.local</code> — the demo needs VITE_FRANKIE_CUSTOMER_ID,
          VITE_FRANKIE_API_KEY and VITE_FRANKIE_BFF_URL.
        </p>
      </div>
    );
  }

  const guidance = guidanceFor(result);

  return (
    <div className="journey-layout">
      {/* ---------------- Left: the configuration panel ---------------- */}
      <aside className="panel">
        <div className="panel-section">
          <h3 className="panel-title">Configuration</h3>
          <div className="preset-list">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                className={`preset${p.id === presetId ? ' selected' : ''}`}
                onClick={() => {
                  setPresetId(p.id);
                  reset();
                }}
                disabled={phase !== 'config' && phase !== 'done'}
              >
                <span className="preset-label">{p.label}</span>
                <span className="preset-tagline">{p.tagline}</span>
              </button>
            ))}
          </div>
          <p className="preset-blurb">{preset.blurb}</p>
          <p className="preset-audience">{preset.audience}</p>
        </div>

        <div className="panel-section">
          <label className="field-label" htmlFor="simulate">
            Simulate an outcome
          </label>
          <select
            id="simulate"
            className="select"
            value={simulate}
            onChange={(e) => {
              setSimulate(e.target.value);
              reset();
            }}
            disabled={phase !== 'config' && phase !== 'done'}
          >
            {SIMULATIONS.map((s) => (
              <option key={s.value || 'off'} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <p className="field-hint">
            Development only. Settles from a fixture — no vendor, no camera, no
            backend decision. Mounts no screen.
          </p>
        </div>

        <div className="panel-section">
          <h3 className="panel-title">The integration</h3>
          <pre className="code">{snippet}</pre>
          <p className="field-hint">
            That is the whole thing. OneSDK v1.10.0+, IDV provider{' '}
            <code>{IDV_PROVIDER}</code> set in the recipe at init.
          </p>
        </div>

        <FunnelPanel snapshot={tracker.snapshot()} analyticsLog={analyticsLog} />
      </aside>

      {/* ---------------- Right: the applicant's view ---------------- */}
      <main className="stage">
        <div className="stage-chrome">
          <span className="stage-brand">
            <span className="stage-brand-mark">{BRAND.initials}</span>
            {BRAND.name}
          </span>
          {phase === 'running' && (
            <button className="btn-link" onClick={abandon}>
              Abandon
            </button>
          )}
        </div>

        <div className="stage-body">
          {phase === 'config' && (
            <div className="card">
              <div className="welcome-icon">🪪</div>
              <h1 className="welcome-title">{preset.label}</h1>
              <p className="welcome-subtitle">{preset.blurb}</p>
              <button className="btn-primary" onClick={begin}>
                Run this journey
              </button>
            </div>
          )}

          {/* Capture-only: our screens, not the SDK's. */}
          {phase === 'chrome-welcome' && (
            <WelcomeScreen
              onStart={() => {
                tracker.completeHostStep('HOST_WELCOME');
                tracker.enterHostStep('HOST_CONSENT');
                setPhase('chrome-consent');
              }}
            />
          )}
          {phase === 'chrome-consent' && (
            <ConsentScreen
              onConsent={() => {
                tracker.completeHostStep('HOST_CONSENT');
                setPhase('running');
              }}
            />
          )}

          {/*
            The journey's own element. It must exist before journey() is called
            and stay dedicated to the journey — it is emptied on teardown.
          */}
          <div
            id="verify"
            ref={containerRef}
            className="verify-container"
            style={{ display: phase === 'running' ? 'block' : 'none' }}
          />

          {phase === 'done' && result && (
            <div className="card">
              <div className={`result-icon ${guidance?.tone === 'pass' ? 'success' : 'failed'}`}>
                {guidance?.tone === 'pass' ? '✓' : guidance?.tone === 'warn' ? '!' : '✗'}
              </div>
              <h2 className="result-title">
                {result.outcome} / {result.reason}
              </h2>
              {guidance && <p className="result-subtitle">{guidance.action}</p>}

              {preset.ownsChrome && (
                <p className="field-hint">
                  Rendered by this app, not the SDK — this preset runs with{' '}
                  <code>withResult: false</code>.
                </p>
              )}

              <div className="review-section">
                <div className="review-section-title">JourneyResult</div>
                <pre className="code">{JSON.stringify(result, null, 2)}</pre>
              </div>

              <button className="btn-primary" onClick={reset}>
                Run another
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default JourneyFlow;
