import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { reasonParts } from '../lib/generator/LocalTagGenerator';
import { notInterested, openItem, saveForLater, HAND_SIZE } from '../lib/actions';
import { formatInfo, lengthLabel, SINGULAR } from '../lib/format';
import type { ContentItem } from '../lib/types';
import './hand.css';

type Exit = 'save' | 'pass' | 'open';

interface Props {
  onGoShelf: () => void;
  /** filters shown on the right of the reason line */
  toolbar?: ReactNode;
}

export function Hand({ onGoShelf, toolbar }: Props) {
  const { state, day, dispatch } = useApp();
  const hand = state.hands[day] ?? [];
  const acted = state.handActed[day] ?? [];
  const live = hand.filter((id) => !acted.includes(id)).map(getItem).filter(Boolean) as ContentItem[];

  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState<{ id: string; kind: Exit } | null>(null);
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const [announce, setAnnounce] = useState('');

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
    if (kind === 'open' && hasRealUrl(current)) window.open(current.url, '_blank', 'noopener,noreferrer');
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

  const savedToday = acted.filter((id) => state.saved.some((s) => s.itemId === id)).length;

  if (!live.length) {
    return (
      <section className="hand hand-done" aria-labelledby="hand-end-h">
        {toolbar && <div className="hand-head hand-head-end">{toolbar}</div>}
        <div className="hand-end rise">
          <p className="meta">{hand.length} of {HAND_SIZE} · all played</p>
          <h2 id="hand-end-h" className="hand-end-h">That’s today’s stack.</h2>
          <p className="hand-end-sub">
            {hand.length === 0
              ? 'Nothing fits these filters right now. Try another length or format above.'
              : savedToday
                ? `${savedToday} saved for later. A fresh stack arrives tomorrow.`
                : 'A fresh stack arrives tomorrow. Go enjoy the thing you picked.'}
          </p>
          {state.saved.length > 0 && (
            <button className="btn btn-ghost" onClick={onGoShelf}>Visit your Shelf</button>
          )}
        </div>
      </section>
    );
  }

  const reason = current ? reasonParts(current, state) : null;
  const f = current ? formatInfo(current) : null;

  return (
    <section className="hand" aria-roledescription="card stack" aria-label="Today’s stack">
      <div className="hand-head">
        <p className="hand-reason" aria-live="polite">
          {reason?.lead} {reason?.value && <strong>{reason.value}</strong>}
        </p>
        {toolbar}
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
        {live.length > 3 && <div className="card card-ghost card-ghost-3" aria-hidden="true" />}
        {live.length > 2 && <div className="card card-ghost card-ghost-2" aria-hidden="true" />}
        {live.length > 1 && <div className="card card-ghost card-ghost-1" aria-hidden="true" />}

        {current && f && (
          <article
            key={current.id}
            className={`card card-live${exiting?.id === current.id ? ` exit-${exiting.kind}` : ''}`}
            style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 40}deg)`, transition: 'none' } : undefined}
            aria-labelledby={`card-title-${current.id}`}
          >
            <div className="card-top">
              <div className="card-top-text">
                <h2 id={`card-title-${current.id}`} className="card-title">{current.title}</h2>
                <p className="card-by">
                  {current.creator}
                  <span className="card-sep" aria-hidden="true"> · </span>
                  <span className="card-source">{current.year ?? current.source}</span>
                </p>
              </div>
              <button
                className="card-open"
                onClick={() => act('open')}
                disabled={!hasRealUrl(current)}
                title={hasRealUrl(current) ? undefined : 'Link still being checked'}
              >
                Open <ArrowUpRight size={18} aria-hidden="true" />
                <span className="visually-hidden">(opens in a new tab)</span>
              </button>
            </div>

            <div className="card-body">
              <p className="card-blurb">{current.blurb}</p>
              <div className={`card-panel panel-${f.verb.toLowerCase()}`}>
                <span className="panel-verb">{f.verb}</span>
                <span className="panel-len">{lengthLabel(current)}</span>
                <span className="panel-kind">{SINGULAR[current.format]} · {current.source}</span>
              </div>
            </div>
          </article>
        )}
      </div>

      <div className="hand-actions">
        <button className="pass-btn" onClick={() => act('pass')}>
          <span className="pass-icon" aria-hidden="true"><X size={18} /></span>
          Not interested
        </button>
        <button className="btn save-btn" onClick={() => act('save')}>
          <Bookmark size={17} aria-hidden="true" /> Save for later
        </button>
      </div>

      {live.length > 1 && (
        <div className="hand-nav">
          <button className="nav-arrow" onClick={() => go(-1)} aria-label="Previous card">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <div className="hand-dots" aria-hidden="true">
            {hand.map((id) => (
              <span
                key={id}
                className={`dot${acted.includes(id) ? ' dot-acted' : ''}${current?.id === id ? ' dot-current' : ''}`}
              />
            ))}
          </div>
          <p className="meta hand-count">{index + 1} of {live.length}</p>
          <button className="nav-arrow" onClick={() => go(1)} aria-label="Next card">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </section>
  );
}
