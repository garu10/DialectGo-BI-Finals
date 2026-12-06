import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, title, subtitle, onClose, maxWidth = 540, children }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title-heading"
      onClick={onClose}
    >
      <div
        className="modal-content"
        style={{ maxWidth, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="modal-title-heading" className="modal-title">{title}</h2>
            {subtitle && (
              <p style={{ marginTop: 4, fontSize: '0.82rem', color: 'var(--text-muted)' }}>{subtitle}</p>
            )}
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

