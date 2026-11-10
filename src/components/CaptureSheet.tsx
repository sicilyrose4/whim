import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useApp } from '../lib/state';
import { generator } from '../lib/generator/LocalTagGenerator';
import { addWhim } from '../lib/actions';
import './dialog.css';
import './capture.css';

const PROMPTS = [
  'Why do cats purr?',
  'Who decided how long a minute is?',
  'How do bridges stay up?',
  'Why does music give me chills?',
  'What’s under Antarctica?',
  'How did people navigate before maps?',
];

/** Two taps and a sentence: + → type → Enter. */
export function CaptureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, day, dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [caught, setCaught] = useState(false);
  const [placeholder, setPlaceholder] = useState(PROMPTS[0]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setText('');
      setCaught(false);
      setPlaceholder(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t) return;
    const matches = await generator.answerWhim(t, state);
    dispatch({ type: 'update', fn: addWhim(t, matches, day) });
    setCaught(true);
    window.setTimeout(() => ref.current?.close(), 1600);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <dialog
      ref={ref}
      className="sheet capture"
      aria-labelledby="capture-h"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {caught ? (
        <div className="sheet-body capture-caught" role="status">
          <p className="caught-text">“{text.trim()}”</p>
          <p className="caught-msg">Caught. Let it drift. Whim will bring you something tomorrow.</p>
        </div>
      ) : (
        <form className="sheet-body" onSubmit={submit}>
          <h2 id="capture-h" className="sheet-h capture-h">What are you wondering?</h2>
          <label htmlFor="capture-input" className="visually-hidden">Your question or passing thought</label>
          <textarea
            id="capture-input"
            className="capture-input"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            placeholder={placeholder}
            autoFocus
            enterKeyHint="done"
            maxLength={240}
          />
          <div className="capture-foot">
            <p className="meta capture-hint">Enter to catch it</p>
            <div className="capture-actions">
              <button type="button" className="btn btn-text" onClick={() => ref.current?.close()}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
                Catch it
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
