import { useState } from 'react';
import JourneyFlow from './JourneyFlow';
import SplitFlow from './SplitFlow';
import AccountOpening from './AccountOpening';
import StepUpFlow from './StepUpFlow';

const MODES = [
  {
    id: 'bank',
    label: 'Meridian Bank',
    note: 'Real use case — account opening with risk-based biometrics',
  },
  {
    id: 'stepup',
    label: 'Typed ID + step-up',
    note: 'Typed-in ID check → your forms → ID scan + selfie only when needed',
  },
  {
    id: 'journey',
    label: 'Embedded journey',
    note: 'v1.10.0+ · one call, configured in your code',
  },
  {
    id: 'classic',
    label: 'Classic embedded',
    note: 'Split flow — not yet covered by a journey',
  },
];

function App() {
  const [mode, setMode] = useState('bank');

  return (
    <>
      <header className="app-header">
        <div className="app-header-logo">F1</div>
        <span className="app-header-title">OneSDK — Embedded</span>
        <nav className="mode-switch">
          {MODES.map((m) => (
            <button
              key={m.id}
              className={`mode-tab${mode === m.id ? ' active' : ''}`}
              onClick={() => setMode(m.id)}
              title={m.note}
            >
              {m.label}
            </button>
          ))}
        </nav>
      </header>

      {mode === 'bank' && <AccountOpening />}
      {mode === 'stepup' && <StepUpFlow />}
      {mode === 'journey' && <JourneyFlow />}
      {mode === 'classic' && <SplitFlow />}
    </>
  );
}

export default App;
