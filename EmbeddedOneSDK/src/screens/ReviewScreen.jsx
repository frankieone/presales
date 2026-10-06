const ReviewScreen = ({ documentData, onConfirm, onRetake }) => {
  const ocrResult = documentData?.ocrResult || {};

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const docType = documentData?.idType || 'Document';
  const docLabel =
    docType === 'PASSPORT'
      ? 'Passport'
      : docType === 'DRIVERS_LICENCE'
        ? "Driver's Licence"
        : docType.replace(/_/g, ' ');

  return (
    <div className="card">
      <h2 className="review-title">Check your details</h2>
      <p className="review-subtitle">
        We extracted the following information from your {docLabel.toLowerCase()}.
        Please confirm everything looks correct.
      </p>

      <div className="review-section">
        <div className="review-section-title">Personal Information</div>
        {ocrResult.fullName && (
          <div className="review-field">
            <span className="review-field-label">Full name</span>
            <span className="review-field-value">{ocrResult.fullName}</span>
          </div>
        )}
        {(ocrResult.givenName || ocrResult.familyName) && !ocrResult.fullName && (
          <div className="review-field">
            <span className="review-field-label">Name</span>
            <span className="review-field-value">
              {[ocrResult.givenName, ocrResult.middleName, ocrResult.familyName]
                .filter(Boolean)
                .join(' ')}
            </span>
          </div>
        )}
        {ocrResult.dateOfBirth && (
          <div className="review-field">
            <span className="review-field-label">Date of birth</span>
            <span className="review-field-value">
              {formatDate(ocrResult.dateOfBirth)}
            </span>
          </div>
        )}
        {ocrResult.gender && (
          <div className="review-field">
            <span className="review-field-label">Gender</span>
            <span className="review-field-value">{ocrResult.gender}</span>
          </div>
        )}
      </div>

      <div className="review-section">
        <div className="review-section-title">{docLabel} Details</div>
        {ocrResult.documentNumber && (
          <div className="review-field">
            <span className="review-field-label">Document number</span>
            <span className="review-field-value">
              {ocrResult.documentNumber}
            </span>
          </div>
        )}
        {documentData?.idNumber && !ocrResult.documentNumber && (
          <div className="review-field">
            <span className="review-field-label">ID number</span>
            <span className="review-field-value">{documentData.idNumber}</span>
          </div>
        )}
        {(ocrResult.expiryDate || documentData?.idExpiry) && (
          <div className="review-field">
            <span className="review-field-label">Expiry date</span>
            <span className="review-field-value">
              {formatDate(ocrResult.expiryDate || documentData?.idExpiry)}
            </span>
          </div>
        )}
        {documentData?.country && (
          <div className="review-field">
            <span className="review-field-label">Country</span>
            <span className="review-field-value">{documentData.country}</span>
          </div>
        )}
      </div>

      <div className="review-buttons">
        <button className="btn-secondary" onClick={onRetake}>
          Retake
        </button>
        <button className="btn-primary" onClick={onConfirm}>
          Looks correct — continue
        </button>
      </div>
    </div>
  );
};

export default ReviewScreen;
