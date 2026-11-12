import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../lib/state';
import { generator, webGenerator } from '../lib/generator';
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

/** + Whim: a card beside the sidebar (Figma) — type a topic or question, Enter or Save. */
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
    // with the finder on, the web search runs in the background (App picks up pending whims)
    dispatch({ type: 'update', fn: addWhim(t, matches, day, webGenerator ? 'pending' : undefined) });
    setCaught(true);
    window.setTimeout(() => ref.current?.close(), 1600);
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
          <p className="caught-msg">Caught. Come back later to see a curated stack based on your whim.</p>
        </div>
      ) : (
        <form className="sheet-body capture-body" onSubmit={submit}>
          <h2 id="capture-h" className="capture-h">
            Enter a topic you want to learn more about or a question you want answered.
          </h2>
          <div className="capture-row">
            <label htmlFor="capture-input" className="visually-hidden">Your topic or question</label>
            <input
              id="capture-input"
              className="capture-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What are you wondering?"
              title={`For example: ${placeholder}`}
              autoComplete="off"
              autoFocus
              enterKeyHint="done"
              maxLength={240}
            />
            <button type="submit" className="btn capture-save" disabled={!text.trim()}>
              Save
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
