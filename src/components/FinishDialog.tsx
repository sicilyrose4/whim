import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/state';
import { getItem } from '../lib/library';
import { finishItem, markOpened, notFinishedYet, parseStamp, setNote as setItemNote } from '../lib/actions';
import { Reactions } from './Reactions';
import { kindOf } from './FormatIcon';
import type { AppState, ContentItem } from '../lib/types';

/** Open the finish sheet straight at the note step (used by "Mark finished"). */
export function askFinish(id: string, dispatch: (a: { type: 'update'; fn: (s: AppState) => AppState }) => void) {
  dispatch({ type: 'update', fn: markOpened(id) });
  window.dispatchEvent(new CustomEvent('whim:ask-finish'));
}
import { SheetX } from './SheetX';
import './dialog.css';

/**
 * After you open something in a new tab, Whim waits. When you come back to
 * the tab it asks once: "Did you finish …?" with an optional note.
 */
export function FinishDialog() {
  const { state, day, dispatch } = useApp();
  const pending = state.pendingFinish ? getItem(state.pendingFinish) : undefined;
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<'ask' | 'note' | 'stop'>('ask');
  const [note, setNote] = useState('');
  const [stopAt, setStopAt] = useState('');
  const [stampError, setStampError] = useState(false);
  const left = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mountedWithPending = useRef(!!state.pendingFinish);
  const direct = useRef(false);
  // once you say you finished it, the piece is marked finished right away (so you can heart and comment);
  // it's held here because it's no longer pending
  const [held, setHeld] = useState<ContentItem | null>(null);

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
      if (!held) setShow(false);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  const finished = () => {
    if (!pending) return;
    setHeld(pending);
    dispatch({ type: 'update', fn: finishItem(day, pending.id) });
    setStep('note');
  };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (show && !d.open) {
      setNote('');
      setStopAt('');
      setStampError(false);
      if (direct.current) finished();
      else setStep('ask');
      direct.current = false;
      d.showModal();
    }
    if (!show && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, pending?.id]);

  // the last piece stays on the sheet while it slides away
  const last = useRef(held ?? pending);
  if (held ?? pending) last.current = held ?? pending;
  const item = last.current;
  if (!item) return null;

  const close = () => {
    setShow(false);
    setHeld(null);
  };
  const notYet = () => {
    if (held) return close(); // already finished: just close
    // something you read: ask where you stopped first, so Saved can take you back to that line
    // (a line for things you read, a time for videos and podcasts)
    if (step === 'ask') return setStep('stop');
    dispatch({ type: 'update', fn: notFinishedYet(day, item.id) });
    close();
  };
  // the X, or a tap outside: put it away as not finished yet (or just close, once it's finished)
  const dismiss = () => {
    if (held) return close();
    dispatch({ type: 'update', fn: notFinishedYet(day, item.id) });
    close();
  };
  const timed = kindOf(item) === 'video' || kindOf(item) === 'audio';
  const savePlace = (line: string) => {
    if (timed && line.trim() && parseStamp(line) == null) return setStampError(true);
    dispatch({ type: 'update', fn: notFinishedYet(day, item.id, line) });
    close();
  };
  const done = () => {
    if (note.trim()) dispatch({ type: 'update', fn: setItemNote(item.id, note.trim()) });
    close();
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="finish-h"
      onClick={(e) => e.target === dialog.current && dismiss()}
      onCancel={(e) => {
        e.preventDefault();
        notYet();
      }}
    >
      <SheetX onClose={dismiss} />
      {step === 'stop' ? (
        <div className="sheet-body">
          <p className="meta">Saved for later · {item.title}</p>
          <h2 id="finish-h" className="sheet-h">Where did you stop?</h2>
          <form
            className="finish-note-form"
            onSubmit={(e) => {
              e.preventDefault();
              savePlace(stopAt);
            }}
          >
            {timed ? (
              <>
                <label htmlFor="finish-stop" className="finish-note-label">
                  The time you stopped at <span className="muted">(optional)</span>
                </label>
                <input
                  id="finish-stop"
                  className="sheet-note sheet-stamp"
                  inputMode="numeric"
                  autoComplete="off"
                  value={stopAt}
                  onChange={(e) => {
                    setStopAt(e.target.value);
                    setStampError(false);
                  }}
                  placeholder="23:10"
                  aria-invalid={stampError}
                  aria-describedby={stampError ? 'finish-stop-err' : undefined}
                  autoFocus
                />
                {stampError && (
                  <p id="finish-stop-err" className="sheet-stamp-err" role="alert">
                    Write it as minutes and seconds, like 23:10 or 1:02:45
                  </p>
                )}
              </>
            ) : (
              <>
                <label htmlFor="finish-stop" className="finish-note-label">
                  Paste or type the last line you read <span className="muted">(optional)</span>
                </label>
                <textarea
                  id="finish-stop"
                  className="sheet-note"
                  rows={3}
                  value={stopAt}
                  onChange={(e) => setStopAt(e.target.value)}
                  placeholder="Copy a sentence from the page and paste it here"
                  autoFocus
                />
              </>
            )}
            <div className="sheet-actions">
              <button type="submit" className="btn btn-primary">
                Save my place
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => savePlace('')}>
                Skip
              </button>
            </div>
          </form>
        </div>
      ) : step === 'ask' ? (
        <div className="sheet-body">
          <p className="meta">Welcome back</p>
          <h2 id="finish-h" className="sheet-h">
            Did you finish <em>{item.title}</em>?
          </h2>
          <div className="sheet-actions">
            <button className="btn btn-primary" onClick={finished} autoFocus>
              Yes, I finished it
            </button>
            <button className="btn btn-ghost" onClick={notYet}>
              Not yet, save it for later
            </button>
          </div>
        </div>
      ) : (
        <div className="sheet-body">
          <p className="meta">Finished · {item.title}</p>
          <h2 id="finish-h" className="sheet-h">How was it?</h2>

          {/* now that you've finished it: heart it and leave a comment for others */}
          <Reactions item={item} showList={false} />

          <form
            className="finish-note-form"
            onSubmit={(e) => {
              e.preventDefault();
              done();
            }}
          >
          <label htmlFor="finish-note" className="finish-note-label">
            A private note, just for you <span className="muted">(optional)</span>
          </label>
          <textarea
            id="finish-note"
            className="sheet-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="A line, a question it left you with…"
          />
          <div className="sheet-actions">
            <button type="submit" className="btn btn-primary">
              Done
            </button>
          </div>
          </form>
        </div>
      )}
    </dialog>
  );
}
