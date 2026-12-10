import { X } from 'lucide-react';

/** The X in the top right corner of an overlay. Tapping outside still closes it too. */
export function SheetX({ onClose, disabled }: { onClose: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="icon-btn sheet-x" onClick={onClose} disabled={disabled} aria-label="Close">
      <X size={20} aria-hidden="true" />
    </button>
  );
}
