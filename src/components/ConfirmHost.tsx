import { useEffect, useRef } from 'react';
import { useAsk } from '../lib/confirm';
import { SheetX } from './SheetX';
import './dialog.css';

/** Shows askConfirm() questions as a small sand sheet, in Whim's style. Mounted once in App. */
export function ConfirmHost() {
  const ask = useAsk();
  const ref = useRef<HTMLDialogElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  // the last question stays on the sheet while it slides away
  const last = useRef(ask);
  if (ask) last.current = ask;
  const shown = last.current;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ask && !d.open) {
      d.showModal();
      // the safe choice gets focus, so a stray Enter never deletes anything
      if (!ask.danger) yesRef.current?.focus();
    }
    if (!ask && d.open) d.close();
  }, [ask]);

  return (
    <dialog
      ref={ref}
      className="sheet confirm"
      aria-labelledby="confirm-h"
      onClose={() => ask?.resolve(false)}
      onClick={(e) => e.target === ref.current && ask?.resolve(false)}
    >
      {shown && (
        <>
        <SheetX onClose={() => shown.resolve(false)} />
        <div className="sheet-body confirm-body">
          <h2 id="confirm-h" className="confirm-h">{shown.title}</h2>
          {shown.body && <p className="confirm-text">{shown.body}</p>}
          <div className="confirm-actions">
            <button className="btn confirm-no" onClick={() => shown.resolve(false)} autoFocus={shown.danger}>
              {shown.no ?? 'Cancel'}
            </button>
            <button ref={yesRef} className={`btn confirm-yes${shown.danger ? ' is-danger' : ''}`} onClick={() => shown.resolve(true)}>
              {shown.yes}
            </button>
          </div>
        </div>
        </>
      )}
    </dialog>
  );
}
