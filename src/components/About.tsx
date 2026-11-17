import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Wordmark } from './Wordmark';
import './dialog.css';

/** "About Whim", from the ☰ menu. */
export function About({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet about"
      aria-labelledby="about-h"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="sheet-body">
        <div className="drawer-top">
          <Wordmark />
          <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <h2 id="about-h" className="sheet-h">Follow a passing curiosity.</h2>
        <p>
          Whim deals you a small stack each day: long reads, talks, podcasts and books worth your time. Save what
          catches you, pass on what doesn’t, and when it’s gone, that’s the end. No endless feed.
        </p>
        <p>
          Got a question stuck in your head? Catch it as a whim and Whim finds a few free things about it. Want to go
          deeper? A path gives you five pieces on one topic.
        </p>
        <p className="muted">Everything is free to read, watch or listen to. Your data stays on this device.</p>
      </div>
    </dialog>
  );
}
