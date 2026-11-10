import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { generator } from '../lib/generator/LocalTagGenerator';
import { notInterested, openItem, saveForLater, HAND_SIZE } from '../lib/actions';
import { metaLine } from '../lib/format';
import type { ContentItem } from '../lib/types';
import './hand.css';

type Exit = 'save' | 'pass' | 'open';

export function Hand({ onGoShelf }: { onGoShelf: () => void }) {
  const { state, day, dispatch } = useApp();
  const hand = state.hands[day] ?? [];
  const acted = state.handActed[day] ?? [];
  const live = hand.filter((id) => !acted.includes(id)).map(getItem).filter(Boolean) as ContentItem[];

  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState<{ id: string; kind: Exit } | null>(null);
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const [announce, setAnnounce] = useState('');

  // keep index in range as cards leave
  useEffect(() => {
    if (index > live.length - 1) setIndex(Math.max(0, live.length - 1));
  }, [live.length, index]);

  const current = live[index];
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const go = (delta: number) => {
    if (!live.length) return;
    setIndex((i) => (i + delta + live.length) % live.length);
  };

  const act = (kind: Exit) => {
    if (!current || exiting) return;
    const id = current.id;
    if (kind === 'open' && hasRealUrl(current)) {
      window.open(current.url, '_blank', 'noopener,noreferrer');
    }
    const commit = () => {
      if (kind === 'save') dispatch({ type: 'update', fn: saveForLater(day, id) });
      if (kind === 'pass') dispatch({ type: 'update', fn: notInterested(day, id) });
      if (kind === 'open') dispatch({ type: 'update', fn: openItem(day, id) });
      setExiting(null);
    };
    setAnnounce(
      kind === 'save'
        ? `Saved “${current.title}” to your Shelf.`
        : kind === 'pass'
          ? `Won’t show “${current.title}” again.`
          : `Opened “${current.title}” in a new tab.`,
    );
    if (reduced) commit();
    else {
      setExiting({ id, kind });
      window.setTimeout(commit, 420);
    }
  };

  // swipe to flip between cards
  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragStart.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (dragStart.current === null) return;
    setDrag(e.clientX - dragStart.current);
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

  const doneCount = acted.length;
  const savedToday = acted.filter((id) => state.saved.some((s) => s.itemId === id)).length;

  if (!live.length) {
    return (
      <section className="hand-end rise" aria-labelledby="hand-end-h">
        <p className="meta">{hand.length} of {HAND_SIZE} · all played</p>
        <h2 id="hand-end-h" className="hand-end-h">That’s today’s hand.</h2>
        <p className="hand-end-sub">
          {hand.length === 0
            ? 'Nothing fits these filters right now. Try another length or format above.'
            : savedToday
              ? `${savedToday} saved for later. A fresh hand arrives tomorrow.`
              : 'A fresh hand arrives tomorrow. Go enjoy the thing you picked.'}
        </p>
        {state.saved.length > 0 && (
          <button className="btn btn-ghost" onClick={onGoShelf}>
            Visit your Shelf
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="hand" aria-roledescription="card stack" aria-label="Today’s hand">
      <div className="hand-top">
        <p className="meta" aria-hidden="true">
          Card {index + 1} of {live.length}
          {doneCount > 0 && <span className="hand-played"> · {doneCount} played</span>}
        </p>
        <div className="hand-dots" aria-hidden="true">
          {hand.map((id) => {
            const isActed = acted.includes(id);
            const isCurrent = current?.id === id;
            return <span key={id} className={`dot${isActed ? ' dot-acted' : ''}${isCurrent ? ' dot-current' : ''}`} />;
          })}
        </div>
      </div>

      <div
        className="stack"
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label={`Card ${index + 1} of ${live.length}. Use left and right arrow keys to flip through.`}
      >
        {/* two peeking cards behind */}
        {live.length > 2 && <div className="card card-ghost card-ghost-2" aria-hidden="true" />}
        {live.length > 1 && <div className="card card-ghost card-ghost-1" aria-hidden="true" />}

        {current && (
          <article
            key={current.id}
            className={`card card-live${exiting?.id === current.id ? ` exit-${exiting.kind}` : ''}`}
            style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 40}deg)`, transition: 'none' } : undefined}
            aria-labelledby={`card-title-${current.id}`}
          >
            <p className="meta card-meta">{metaLine(current)}</p>
            <h2 id={`card-title-${current.id}`} className="card-title">{current.title}</h2>
            <p className="card-by">
              {current.creator}
              <span className="card-sep" aria-hidden="true"> · </span>
              <span className="card-source">{current.source}{current.year ? `, ${current.year}` : ''}</span>
            </p>
            <p className="card-blurb">{current.blurb}</p>
            <p className="card-reason">{generator.reasonFor(current, state)}</p>

            <div className="card-actions">
              <button
                className="btn btn-primary card-open"
                onClick={() => act('open')}
                disabled={!hasRealUrl(current)}
                title={hasRealUrl(current) ? undefined : 'Link still being checked'}
              >
                Open <ArrowUpRight size={18} aria-hidden="true" />
                <span className="visually-hidden">(opens in a new tab)</span>
              </button>
              <button className="btn btn-ghost" onClick={() => act('save')}>
                <Bookmark size={17} aria-hidden="true" /> Save for later
              </button>
              <button className="btn btn-text card-pass" onClick={() => act('pass')}>
                <X size={16} aria-hidden="true" /> Not interested
              </button>
            </div>
          </article>
        )}
      </div>

      {live.length > 1 && (
        <div className="hand-nav">
          <button className="icon-btn" onClick={() => go(-1)} aria-label="Previous card">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <p className="meta hand-hint">Swipe or use ← → to flip</p>
          <button className="icon-btn" onClick={() => go(1)} aria-label="Next card">
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </section>
  );
}
