import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened } from '../lib/actions';
import { CardFace, deckStyle } from './Hand';
import type { ContentItem } from '../lib/types';
import './hand.css';

/** A small deck of the pieces Whim found for one whim. Flip with the arrows, arrow keys or a swipe. */
export function WhimDeck({ itemIds, label }: { itemIds: string[]; label: string }) {
  const { dispatch } = useApp();
  const items = itemIds.map(getItem).filter(Boolean) as ContentItem[];
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);

  const go = (d: number) => setIndex((i) => Math.min(items.length - 1, Math.max(0, i + d)));

  const open = (item: ContentItem) => {
    if (!hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    dispatch({ type: 'update', fn: markOpened(item.id) });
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

  return (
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
        aria-label={`${label}: card ${index + 1} of ${items.length}. Use left and right arrow keys to flip through.`}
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
              style={deckStyle(k, k === 0 ? drag : 0, null, true)}
              onOpen={() => open(item)}
            />
          );
        })}
      </div>
    </div>
  );
}
