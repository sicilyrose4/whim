import { useEffect, useRef } from 'react';
import { useAsk } from '../lib/confirm';
import './dialog.css';

/** Shows askConfirm() questions as a small sand sheet, in Whim's style. Mounted once in App. */
export function ConfirmHost() {
  const ask = useAsk();
  const ref = useRef<HTMLDialogElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);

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
      {ask && (
        <div className="sheet-body confirm-body">
          <h2 id="confirm-h" className="confirm-h">{ask.title}</h2>
          {ask.body && <p className="confirm-text">{ask.body}</p>}
          <div className="confirm-actions">
            <button className="btn confirm-no" onClick={() => ask.resolve(false)} autoFocus={ask.danger}>
              {ask.no ?? 'Cancel'}
            </button>
            <button ref={yesRef} className={`btn confirm-yes${ask.danger ? ' is-danger' : ''}`} onClick={() => ask.resolve(true)}>
              {ask.yes}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
