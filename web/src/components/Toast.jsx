import { CheckCircle, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 1200,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '12px 16px',
        borderRadius: 12,
        background: isError ? '#FEF2F2' : '#F0FDF4',
        border: `1px solid ${isError ? 'var(--danger-border)' : 'var(--success-border)'}`,
        color: isError ? 'var(--danger)' : 'var(--success)',
        boxShadow: 'var(--shadow-md)',
        fontSize: '0.86rem',
        fontWeight: 600,
        maxWidth: 420,
      }}
    >
      {isError ? <AlertCircle size={17} /> : <CheckCircle size={17} />}
      <span style={{ flex: 1 }}>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex' }}
      >
        <X size={15} />
      </button>
    </div>
  );
}

