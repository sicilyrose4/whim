import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { SheetX } from './SheetX';
import { createPortal } from 'react-dom';
import { useApp } from '../lib/state';
import { addWhim } from '../lib/actions';
import { searchWhim } from '../lib/searching';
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

/** Ignore clicks for a moment (capture phase, so nothing underneath reacts). */
function swallowClicks(ms: number) {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  document.addEventListener('click', stop, true);
  window.setTimeout(() => document.removeEventListener('click', stop, true), ms);
}

// how long each part takes (ms): the sticker peels, the sheet slides away, the sticker floats off the top
const PEEL = 520;
const SHEET_OUT = 420;
const FLIGHT = 1900;

/** where the typed words sat in the input, so the plant screen can lift them from that exact spot */
export interface PlantFrom {
  left: number;
  cy: number;
  font: number;
}

interface Sticker {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Catch a whim: type a topic or question and save it. What you typed peels off like a sticker and floats away,
 *  and the Whims screen shows "Finding results…" while the search runs. */
export function CaptureSheet({ open, onClose, onPlant }: { open: boolean; onClose: () => void; onPlant?: (id: string, text: string, from?: PlantFrom) => void }) {
  const { state, day, dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [sticker, setSticker] = useState<Sticker | null>(null);
  const [placeholder, setPlaceholder] = useState(PROMPTS[0]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setText('');
      setLeaving(false);
      setPlaceholder(PROMPTS[Math.floor(Math.random() * PROMPTS.length)]);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  // a little extra time on purpose: it reads as care, and the search gets to finish properly
  const search = (id: string, t: string) => searchWhim(id, t, state, dispatch, 3600);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t || leaving) return;
    const id = `whim-${Date.now().toString(36)}`;
    dispatch({ type: 'update', fn: addWhim(t, [], day, id) });
    search(id, t);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the whim is planted on its own screen and grows while Whim looks (Figma 276:4011)
    if (onPlant && !reduced) {
      const el = input.current;
      let from: PlantFrom | undefined;
      if (el) {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        from = { left: r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), cy: r.top + r.height / 2, font: parseFloat(cs.fontSize) };
      }
      setText('');
      ref.current?.close();
      onPlant(id, t, from);
      return;
    }
    const r = input.current?.getBoundingClientRect();
    if (reduced || !r || r.width < 40) {
      ref.current?.close();
      return;
    }
    // the words become a sticker sitting exactly where the input was
    setSticker({ text: t, left: r.left, top: r.top, width: r.width, height: r.height });
    setText('');
    window.setTimeout(() => setLeaving(true), PEEL - 80);
    window.setTimeout(() => ref.current?.close(), PEEL - 80 + SHEET_OUT);
    window.setTimeout(() => setSticker(null), PEEL + FLIGHT + 100);
  };

  return (
    <>
      <dialog
        ref={ref}
        className={`sheet capture${leaving ? ' is-leaving' : ''}`}
        aria-labelledby="capture-h"
        onClose={() => {
          // a tap that lands just as the sheet closes must not fall through to the tab bar underneath
          swallowClicks(450);
          setLeaving(false);
          onClose();
        }}
        onClick={(e) => {
          if (e.target === ref.current && !leaving) ref.current?.close();
        }}
      >
        <SheetX onClose={() => ref.current?.close()} disabled={leaving} />
        <form className="sheet-body capture-body" onSubmit={submit}>
          <h2 id="capture-h" className="capture-h">
            Enter a topic you want to learn more about or a question you want answered.
          </h2>
          <div className="capture-row">
            <label htmlFor="capture-input" className="visually-hidden">Your topic or question</label>
            <input
              ref={input}
              id="capture-input"
              className="capture-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={sticker ? '' : 'What are you wondering?'}
              title={`For example: ${placeholder}`}
              autoComplete="off"
              autoFocus
              enterKeyHint="done"
              maxLength={240}
            />
            <button type="submit" className="btn capture-save" disabled={!text.trim() || leaving}>
              Save
            </button>
          </div>
        </form>
      </dialog>

      {sticker && <FlyingSticker sticker={sticker} />}
      <p className="visually-hidden" aria-live="polite">{sticker ? `Caught “${sticker.text}”. Finding results.` : ''}</p>
    </>
  );
}

/** The sticker lives in the top layer (a popover) so it can float above the sheet, and on after the sheet is gone. */
function FlyingSticker({ sticker }: { sticker: Sticker }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      el.current?.showPopover?.();
    } catch {
      /* no popover support: it still shows, just under the sheet */
    }
  }, []);
  const style = {
    left: sticker.left,
    top: sticker.top,
    minHeight: sticker.height,
    maxWidth: sticker.width,
    '--rise': `${sticker.top + sticker.height + 40}px`,
    '--peel': `${PEEL}ms`,
    '--flight': `${FLIGHT}ms`,
  } as CSSProperties;
  return createPortal(
    <div ref={el} className="sticker" style={style} aria-hidden="true" {...{ popover: 'manual' }}>
      <span className="sticker-pill">{sticker.text}</span>
    </div>,
    document.body,
  );
}
