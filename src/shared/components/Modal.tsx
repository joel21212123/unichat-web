import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
  /** Si false, no cierra al click en backdrop ni con Escape */
  dismissable?: boolean;
  /** ID para aria-labelledby (apunta a un título dentro del modal) */
  labelledby?: string;
  /** ID para aria-describedby (apunta a una descripción dentro del modal) */
  describedby?: string;
}

const sizeMap: Record<NonNullable<ModalProps['size']>, string> = {
  sm:   'max-w-md',
  md:   'max-w-2xl',
  lg:   'max-w-4xl',
  xl:   'max-w-5xl',
  full: 'max-w-7xl',
};

/** Selectores para elementos focuseables */
const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal flotante con portal a document.body.
 * - Cierra con ESC o click en backdrop (si dismissable).
 * - Focus trap: Tab y Shift+Tab ciclan dentro del modal.
 * - Restaura el foco al elemento que abrió el modal al cerrar.
 * - Animaciones definidas en global.css (uc-modal-backdrop / uc-modal-panel).
 */
export function Modal({
  open,
  onClose,
  children,
  size = 'md',
  className = '',
  dismissable = true,
  labelledby,
  describedby,
}: ModalProps) {
  const panelRef  = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);

  // ── Focus trap ──────────────────────────────────────────────────────────
  const trapFocus = useCallback((e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (items.length === 0) { e.preventDefault(); return; }
    const first = items[0];
    const last  = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }, []);

  // ── Tecla Escape ────────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && dismissable) {
      e.stopPropagation(); // Evitar que otros handlers de Escape se activen
      onClose();
      return;
    }
    trapFocus(e);
  }, [dismissable, onClose, trapFocus]);

  useEffect(() => {
    if (!open) return;
    // Guardar el elemento que tenía el foco antes de abrir
    triggerRef.current = document.activeElement;
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Enfocar el panel (o primer elemento focuseable dentro de él)
    requestAnimationFrame(() => {
      if (!panelRef.current) return;
      const first = panelRef.current.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panelRef.current).focus();
    });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      // Restaurar foco al trigger original
      (triggerRef.current as HTMLElement | null)?.focus?.();
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return createPortal(
    <div
      className="uc-modal-backdrop"
      onClick={() => dismissable && onClose()}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledby}
        aria-describedby={describedby}
        tabIndex={-1}
        className={`uc-modal-panel ${sizeMap[size]} ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
