import { useEffect, useId, useRef } from 'react';

// Доступне модальне вікно на нативному <dialog>: фокус лишається всередині,
// Esc закриває, решта сторінки недоступна для читачів екрана, фокус повертається назад.
export default function Modal({ open, onClose, title, children, className = '', wide = false }) {
  const dialogRef = useRef(null);
  const openRef = useRef(open);
  const titleId = useId();

  useEffect(() => {
    openRef.current = open;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    document.documentElement.classList.toggle('has-modal', Boolean(document.querySelector('dialog[open]')));
  }, [open]);

  // Подія close приходить і коли вікно закрив код (бо open став false).
  // Повідомляємо батька лише тоді, коли вікно закрила людина (Esc, хрестик, клік по фону).
  const handleClose = () => {
    document.documentElement.classList.toggle('has-modal', Boolean(document.querySelector('dialog[open]')));
    if (openRef.current) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`modal ${wide ? 'modal-wide' : ''} ${className}`}
      aria-labelledby={titleId}
      onClose={handleClose}
      onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}
    >
      {open && (
        <div className="modal-body">
          <header className="modal-header">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-btn" onClick={() => dialogRef.current.close()} aria-label="Закрити">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
