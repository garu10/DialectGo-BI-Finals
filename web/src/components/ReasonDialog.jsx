import { useState } from 'react';
import Modal from './Modal';

function ReasonDialogBody({ subtitle, confirmLabel, loading, onSubmit, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);

  const handleConfirm = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError('Please enter at least 5 characters explaining the rejection reason.');
      return;
    }
    onSubmit(trimmed);
  };

  return (
    <>
      {subtitle && (
        <p style={{ marginTop: -10, marginBottom: 14, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          {subtitle}
        </p>
      )}
      {error && (
        <div className="info-box danger" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}
      <div className="form-group">
        <label className="form-label" htmlFor="rejection-reason-input">
          Rejection Reason *
        </label>
        <textarea
          id="rejection-reason-input"
          className="input"
          rows={3}
          maxLength={255}
          placeholder="Explain why this submission was rejected (5–255 chars)..."
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError(null);
          }}
        />
        <div style={{ textAlign: 'right', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
          {reason.length}/255
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={loading}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={handleConfirm} disabled={loading}>
          {loading ? 'Saving…' : confirmLabel}
        </button>
      </div>
    </>
  );
}

export default function ReasonDialog({
  isOpen,
  title,
  subtitle,
  confirmLabel = 'Reject',
  loading = false,
  onSubmit,
  onCancel,
}) {
  return (
    <Modal isOpen={isOpen} title={title} onClose={onCancel} maxWidth={460}>
      {isOpen && (
        <ReasonDialogBody
          subtitle={subtitle}
          confirmLabel={confirmLabel}
          loading={loading}
          onSubmit={onSubmit}
          onCancel={onCancel}
        />
      )}
    </Modal>
  );
}
