import { useEffect } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

/**
 * Accessible modal dialog foundation for Phase 2+.
 */
export function Modal({ isOpen, onClose, title, children }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-primary/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg rounded-card-lg border border-border-primary bg-surface-primary p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-border-primary pb-4">
          <h2 id="modal-title" className="font-display text-xl font-bold text-text-primary">
            {title}
          </h2>
          <IconButton icon={X} label="Close modal" onClick={onClose} />
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
