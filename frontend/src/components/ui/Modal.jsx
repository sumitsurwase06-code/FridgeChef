import { useId, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

export function Modal({ isOpen, onClose, title, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [isOpen]);

  if (!isOpen) return null;
  return (
    <dialog
      ref={dialog}
      className="ui-dialog w-[calc(100%-2rem)] max-w-lg"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border-primary bg-bg-secondary px-5 py-3">
        <h2 id={titleId} className="break-words">{title}</h2>
        <IconButton icon={X} label="Close modal" onClick={onClose} />
      </header>
      <div className="ui-panel">{children}</div>
    </dialog>
  );
}
