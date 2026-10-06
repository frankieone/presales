import { useState } from 'react';

const ConsentScreen = ({ onConsent }) => {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="card">
      <h2 className="welcome-title">Before we begin</h2>
      <p className="welcome-subtitle">
        To verify your identity, we need your consent to collect and process the
        following information.
      </p>

      <div className="consent-items">
        <div className="consent-item">
          <span className="consent-item-icon">📄</span>
          <div>
            <strong>Identity document</strong>
            <p>We'll capture and process your passport or driver's licence to extract your personal details.</p>
          </div>
        </div>
        <div className="consent-item">
          <span className="consent-item-icon">🤳</span>
          <div>
            <strong>Facial verification</strong>
            <p>A selfie will be taken to confirm you match the photo on your identity document.</p>
          </div>
        </div>
        <div className="consent-item">
          <span className="consent-item-icon">🔒</span>
          <div>
            <strong>Data handling</strong>
            <p>Your information is encrypted, stored securely, and only used for identity verification purposes.</p>
          </div>
        </div>
      </div>

      <label className="consent-checkbox">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        <span>
          I consent to the collection and processing of my personal information
          for identity verification purposes.
        </span>
      </label>

      <button
        className="btn-primary"
        disabled={!agreed}
        onClick={onConsent}
        style={{ opacity: agreed ? 1 : 0.5, cursor: agreed ? 'pointer' : 'not-allowed' }}
      >
        I agree — continue
      </button>
    </div>
  );
};

export default ConsentScreen;
