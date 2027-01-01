import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  title: string;
  /** For a few lines or a short form. */
  narrow?: boolean;
  /** For things that stand side by side. */
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** A window over the app. Its content only exists while it is open. */
export function Dialog({ open, title, narrow, wide, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className={narrow ? 'narrow' : wide ? 'wide' : undefined}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <div className="content">
          <header>
            <h2 id={id}>{title}</h2>
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              <X size={16} />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
