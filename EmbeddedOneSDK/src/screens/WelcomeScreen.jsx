const WelcomeScreen = ({ onStart }) => {
  return (
    <div className="card">
      <div className="welcome-icon">🪪</div>
      <h1 className="welcome-title">Verify your identity</h1>
      <p className="welcome-subtitle">
        We need to confirm your identity before we can proceed. This process is
        quick, secure, and your data is protected at every step.
      </p>

      <ul className="welcome-steps">
        <li className="welcome-step">
          <span className="welcome-step-number">1</span>
          <span className="welcome-step-text">
            <strong>Scan your ID document</strong> — use your camera to capture
            your passport or driver's licence
          </span>
        </li>
        <li className="welcome-step">
          <span className="welcome-step-number">2</span>
          <span className="welcome-step-text">
            <strong>Review your details</strong> — confirm the information we
            extracted is correct
          </span>
        </li>
        <li className="welcome-step">
          <span className="welcome-step-number">3</span>
          <span className="welcome-step-text">
            <strong>Take a selfie</strong> — a quick photo to match against your
            document
          </span>
        </li>
      </ul>

      <button className="btn-primary" onClick={onStart}>
        Get started
      </button>
    </div>
  );
};

export default WelcomeScreen;
