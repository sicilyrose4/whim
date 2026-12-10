import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SheetX } from './SheetX';
import { ClipboardPaste } from 'lucide-react';
import { useApp } from '../lib/state';
import { saveLink } from '../lib/actions';
import { findUrl, lookUpLink } from '../lib/saveLink';
import './dialog.css';
import './capture.css';

/** Save a link from anywhere onto Saved: paste it (or share it to Whim) and it waits with everything else. */
export function SaveLinkSheet({ open, initialUrl, onClose }: { open: boolean; initialUrl?: string; onClose: () => void }) {
  const { day, dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState('');
  const autoSaved = useRef<string | null>(null);

  const save = async (raw: string) => {
    const url = findUrl(raw);
    if (!url) return setError('That doesn’t look like a link. Try pasting the whole address.');
    setError('');
    setBusy(true);
    try {
      const item = await lookUpLink(url);
      dispatch({ type: 'update', fn: saveLink(item, day) });
      setDone(item.title);
      window.setTimeout(() => ref.current?.close(), 1400);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setText(initialUrl ?? '');
      setDone(null);
      setError('');
      d.showModal();
      // shared to Whim: save it straight away (once, even if this runs twice)
      if (initialUrl && autoSaved.current !== initialUrl) {
        autoSaved.current = initialUrl;
        save(initialUrl);
      }
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t.trim());
    } catch {
      /* the browser said no: typing or long-press paste still works */
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !busy) save(text);
  };

  return (
    <dialog ref={ref} className="sheet capture save-link" aria-labelledby="save-link-h" onClose={onClose}
      onClick={(e) => e.target === ref.current && !busy && ref.current?.close()}>
      <SheetX onClose={() => ref.current?.close()} disabled={busy} />
      <form className="sheet-body capture-body save-link-body" onSubmit={submit}>
        <h2 id="save-link-h" className="capture-h">
          {done ? 'Saved for later.' : 'Saw something good somewhere else? Save it for later.'}
        </h2>
        {done ? (
          <p className="save-link-done">“{done}” is waiting in Saved.</p>
        ) : (
          <>
            <div className="capture-row">
              <label htmlFor="save-link-input" className="visually-hidden">Link</label>
              <input
                id="save-link-input"
                className="capture-input"
                type="url"
                inputMode="url"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste a link"
                autoComplete="off"
                autoFocus
                enterKeyHint="done"
                disabled={busy}
              />
              <button type="submit" className="btn capture-save" disabled={!text.trim() || busy}>
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
            {error && <p className="save-link-error" role="alert">{error}</p>}
            {!text && 'clipboard' in navigator && (
              <button type="button" className="save-link-paste" onClick={paste}>
                <ClipboardPaste size={16} strokeWidth={1.8} aria-hidden="true" /> Paste from clipboard
              </button>
            )}
            <p className="save-link-tip">
              Articles, videos, podcasts and books all work. On your phone, add Whim to your home screen and it shows up when you share a link.
            </p>
          </>
        )}
      </form>
    </dialog>
  );
}
