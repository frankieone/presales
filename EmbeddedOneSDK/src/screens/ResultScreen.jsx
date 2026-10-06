const ResultScreen = ({ success, entityId }) => {
  return (
    <div className="card">
      <div className={`result-icon ${success ? 'success' : 'failed'}`}>
        {success ? '✓' : '✗'}
      </div>
      <h2 className="result-title">
        {success ? 'Verification complete' : 'Verification unsuccessful'}
      </h2>
      <p className="result-subtitle">
        {success
          ? 'Your identity has been verified successfully. You can now proceed with your application.'
          : 'We were unable to verify your identity at this time. Please contact our support team for assistance.'}
      </p>

      {entityId && (
        <div className="review-section">
          <div className="review-section-title">Reference</div>
          <div className="result-detail-row">
            <span className="result-detail-label">Entity ID</span>
            <span className="result-detail-value" style={{ fontSize: 12, fontFamily: 'monospace' }}>
              {entityId}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResultScreen;
