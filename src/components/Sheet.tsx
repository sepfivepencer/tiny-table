import { X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Side panel on wide screens, bottom sheet on phones. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('is-locked');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('is-locked');
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-backdrop" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <button type="button" className="icon-button sheet-close" onClick={onClose} aria-label="Close">
          <X size={16} strokeWidth={2} />
        </button>
        {children}
      </div>
    </div>
  );
}
