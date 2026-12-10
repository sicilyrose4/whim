import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Trash2, X, Plus } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { daysAgoLabel, markOpened, removeSaved, saveForLater, setNote } from '../lib/actions';
import { metaLine } from '../lib/format';
import { interestLabel } from '../data/interests';
import { generator } from '../lib/generator';
import { askFinish } from './FinishDialog';
import { Reactions } from './Reactions';
import './dialog.css';

/** Detail drawer for any item: right-side panel on desktop, bottom sheet on phones. */
export function ItemSheet({ itemId, onClose }: { itemId: string | null; onClose: () => void }) {
  const { state, day, dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  // the last piece stays in the drawer while it slides away
  const lastId = useRef(itemId);
  if (itemId) lastId.current = itemId;
  const shownId = lastId.current;
  const item = shownId ? getItem(shownId) : undefined;
  const saved = state.saved.find((s) => s.itemId === shownId);
  const finished = state.finished.find((f) => f.itemId === shownId);
  const [noteDraft, setNoteDraft] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (itemId && item && !d.open) {
      setEditing(false);
      setNoteDraft(finished?.note ?? '');
      d.showModal();
    }
    if (!itemId && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  const open = () => {
    if (!item || !hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    if (!finished) dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  return (
    <dialog
      ref={ref}
      className="sheet drawer"
      aria-labelledby="item-sheet-h"
      onClose={onClose}
      onClick={(e) => {
        // click on the backdrop closes
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {item && (
        <>
        {/* the X stays pinned at the top while the page scrolls under it */}
        <div className="drawer-x">
          <button className="icon-btn drawer-close" onClick={() => ref.current?.close()} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="drawer-body">
          <div className="drawer-top">
            <p className="meta card-meta">{metaLine(item)}</p>
          </div>

          <h2 id="item-sheet-h" className="drawer-title">{item.title}</h2>
          <p className="card-by">
            {item.creator}
            <span className="card-sep" aria-hidden="true"> · </span>
            <span className="card-source">{item.source}{item.year ? `, ${item.year}` : ''}</span>
          </p>
          <p className="drawer-blurb">{item.blurb}</p>

          <ul className="drawer-tags" aria-label="Topics">
            {item.topics.map((t) => (
              <li key={t} className="tag">{interestLabel(t)}</li>
            ))}
          </ul>

          <p className="card-reason">
            {finished
              ? daysAgoLabel('Finished', finished.day, day)
              : saved
                ? daysAgoLabel('Saved', saved.savedDay, day)
                : generator.reasonFor(item, state)}
          </p>

          {/* no note yet: just a button; the note box only appears once there's something in it (or you're writing) */}
          {finished && !finished.note && !editing && (
            <button className="note-add" onClick={() => setEditing(true)}>
              <Plus size={16} strokeWidth={2} aria-hidden="true" /> Add a note
            </button>
          )}

          {finished && (finished.note || editing) && (
            <section className="drawer-note" aria-labelledby="note-h">
              <h3 id="note-h" className="meta">Your note</h3>
              {editing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    dispatch({ type: 'update', fn: setNote(item.id, noteDraft) });
                    setEditing(false);
                  }}
                >
                  <label htmlFor="drawer-note-input" className="visually-hidden">Note about {item.title}</label>
                  <textarea
                    id="drawer-note-input"
                    className="sheet-note"
                    rows={3}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    autoFocus
                  />
                  <div className="sheet-actions">
                    <button type="submit" className="btn btn-primary">Save note</button>
                    <button type="button" className="btn btn-text" onClick={() => setEditing(false)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <blockquote className="note-quote">{finished.note}</blockquote>
                  <button className="btn btn-text note-edit" onClick={() => setEditing(true)}>
                    Edit note
                  </button>
                </>
              )}
            </section>
          )}

          {/* finished: heart it and join the comments */}
          {finished && <Reactions item={item} />}

          <div className="drawer-actions">
            <button className="btn btn-primary" onClick={open} disabled={!hasRealUrl(item)}>
              Open <ArrowUpRight size={18} aria-hidden="true" />
              <span className="visually-hidden">(opens in a new tab)</span>
            </button>
            {!finished && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  ref.current?.close();
                  askFinish(item.id, dispatch);
                }}
              >
                <Check size={17} aria-hidden="true" /> Mark finished
              </button>
            )}
            {!saved && !finished && (
              <button className="btn btn-ghost" onClick={() => dispatch({ type: 'update', fn: saveForLater(day, item.id) })}>
                Save for later
              </button>
            )}
            {saved && (
              <button
                className="btn btn-text drawer-remove"
                onClick={() => {
                  dispatch({ type: 'update', fn: removeSaved(item.id) });
                  ref.current?.close();
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Remove from Saved
              </button>
            )}
          </div>
          {!hasRealUrl(item) && <p className="meta">Link still being checked</p>}
        </div>
        </>
      )}
    </dialog>
  );
}
