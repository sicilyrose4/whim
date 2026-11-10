import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/state';
import { getItem } from '../lib/library';
import { finishItem, markOpened, notFinishedYet } from '../lib/actions';
import type { AppState } from '../lib/types';

/** Open the finish sheet straight at the note step (used by "Mark finished"). */
export function askFinish(id: string, dispatch: (a: { type: 'update'; fn: (s: AppState) => AppState }) => void) {
  dispatch({ type: 'update', fn: markOpened(id) });
  window.dispatchEvent(new CustomEvent('whim:ask-finish'));
}
import './dialog.css';

/**
 * After you open something in a new tab, Whim waits. When you come back to
 * the tab it asks once: "Did you finish …?" with an optional note.
 */
export function FinishDialog() {
  const { state, day, dispatch } = useApp();
  const pending = state.pendingFinish ? getItem(state.pendingFinish) : undefined;
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<'ask' | 'note'>('ask');
  const [note, setNote] = useState('');
  const left = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mountedWithPending = useRef(!!state.pendingFinish);
  const direct = useRef(false);

  useEffect(() => {
    const onAsk = () => {
      direct.current = true;
      setShow(true);
    };
    window.addEventListener('whim:ask-finish', onAsk);
    return () => window.removeEventListener('whim:ask-finish', onAsk);
  }, []);

  // Show on return to the tab (or right away if the page was reloaded with one pending).
  useEffect(() => {
    if (!pending) {
      setShow(false);
      return;
    }
    if (mountedWithPending.current) {
      mountedWithPending.current = false;
      setShow(true);
      return;
    }
    const away = () => {
      if (document.visibilityState === 'hidden') left.current = true;
    };
    const blur = () => (left.current = true);
    const back = () => {
      if (left.current && document.visibilityState === 'visible') {
        left.current = false;
        setShow(true);
      }
    };
    document.addEventListener('visibilitychange', away);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('visibilitychange', away);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', back);
    };
  }, [pending]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (show && !d.open) {
      setStep(direct.current ? 'note' : 'ask');
      direct.current = false;
      setNote('');
      d.showModal();
    }
    if (!show && d.open) d.close();
  }, [show, pending?.id]);

  if (!pending) return null;

  const notYet = () => {
    dispatch({ type: 'update', fn: notFinishedYet(day, pending.id) });
    setShow(false);
  };
  const done = (withNote: boolean) => {
    dispatch({ type: 'update', fn: finishItem(day, pending.id, withNote ? note : undefined) });
    setShow(false);
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="finish-h"
      onCancel={(e) => {
        e.preventDefault();
        notYet();
      }}
    >
      {step === 'ask' ? (
        <div className="sheet-body">
          <p className="meta">Welcome back</p>
          <h2 id="finish-h" className="sheet-h">
            Did you finish <em>{pending.title}</em>?
          </h2>
          <div className="sheet-actions">
            <button className="btn btn-primary" onClick={() => setStep('note')} autoFocus>
              Yes, I finished it
            </button>
            <button className="btn btn-ghost" onClick={notYet}>
              Not yet, save it for later
            </button>
          </div>
        </div>
      ) : (
        <form
          className="sheet-body"
          onSubmit={(e) => {
            e.preventDefault();
            done(true);
          }}
        >
          <p className="meta">Finished · {pending.title}</p>
          <h2 id="finish-h" className="sheet-h">Anything you want to remember?</h2>
          <label htmlFor="finish-note" className="visually-hidden">
            Note about {pending.title} (optional)
          </label>
          <textarea
            id="finish-note"
            className="sheet-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="A line, a question it left you with… (optional)"
            autoFocus
          />
          <div className="sheet-actions">
            <button type="submit" className="btn btn-primary" disabled={!note.trim()}>
              Save note
            </button>
            <button type="button" className="btn btn-text" onClick={() => done(false)}>
              Skip
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
