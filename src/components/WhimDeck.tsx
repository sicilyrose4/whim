import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened, passFromWhim, saveFromWhim } from '../lib/actions';
import { CardFace, deckStyle } from './Hand';
import type { ContentItem, Whim } from '../lib/types';
import './hand.css';

type Exit = 'save' | 'pass';

/** A small deck of the pieces Whim found for one whim. Flip with the arrows, arrow keys or a swipe;
 *  save a piece for later or pass on it, as on My stack, and it leaves the deck. */
export function WhimDeck({ whim }: { whim: Whim }) {
  const { day, dispatch } = useApp();
  const acted = whim.actedItemIds ?? [];
  const items = whim.matchedItemIds.filter((id) => !acted.includes(id)).map(getItem).filter(Boolean) as ContentItem[];
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [exiting, setExiting] = useState<{ id: string; kind: Exit } | null>(null);
  const [announce, setAnnounce] = useState('');
  const dragStart = useRef<number | null>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (index > items.length - 1) setIndex(Math.max(0, items.length - 1));
  }, [items.length, index]);

  const current = items[index];
  const go = (d: number) => setIndex((i) => Math.min(items.length - 1, Math.max(0, i + d)));

  const open = (item: ContentItem) => {
    if (!hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  const act = (kind: Exit) => {
    if (!current || exiting) return;
    const id = current.id;
    const commit = () => {
      dispatch({ type: 'update', fn: kind === 'save' ? saveFromWhim(whim.id, id, day) : passFromWhim(whim.id, id) });
      setExiting(null);
    };
    setAnnounce(kind === 'save' ? `Saved “${current.title}” to your Shelf.` : `Won’t show “${current.title}” again.`);
    if (reduced) commit();
    else {
      setExiting({ id, kind });
      window.setTimeout(commit, 420);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragStart.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (dragStart.current !== null) setDrag(e.clientX - dragStart.current);
  };
  const onPointerUp = () => {
    if (dragStart.current === null) return;
    if (drag < -70) go(1);
    else if (drag > 70) go(-1);
    dragStart.current = null;
    setDrag(0);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };

  if (!items.length) {
    return (
      <>
        <p className="whim-block-none">You’ve been through this whole stack.</p>
        <p className="visually-hidden" aria-live="polite">{announce}</p>
      </>
    );
  }

  return (
    <>
      <div className="mini-deck">
        <div
          className="stack"
          tabIndex={0}
          onKeyDown={onKey}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-roledescription="card stack"
          aria-label={`${whim.text}: card ${index + 1} of ${items.length}. Use left and right arrow keys to flip through.`}
        >
          {items.length > 1 && (
            <>
              <button className="nav-arrow nav-prev" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous card">
                <ChevronLeft size={22} aria-hidden="true" />
              </button>
              <button className="nav-arrow nav-next" onClick={() => go(1)} disabled={index === items.length - 1} aria-label="Next card">
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            </>
          )}
          {items.map((item, i) => {
            const k = i - index;
            return (
              <CardFace
                key={item.id}
                item={item}
                isCurrent={k === 0}
                eager={Math.abs(k) <= 1}
                // two decks share a row, so the cards behind peek out by the small amount
                style={deckStyle(k, k === 0 ? drag : 0, k === 0 && exiting?.id === item.id ? exiting.kind : null, true)}
                onOpen={() => open(item)}
              />
            );
          })}
        </div>
      </div>

      <div className="hand-actions whim-deck-actions">
        <button className="pass-btn" onClick={() => act('pass')}>
          <span className="pass-icon" aria-hidden="true"><X size={16} /></span>
          Not interested
        </button>
        <button className="btn save-btn" onClick={() => act('save')}>
          <Bookmark size={16} aria-hidden="true" /> Save for later
        </button>
      </div>

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </>
  );
}
