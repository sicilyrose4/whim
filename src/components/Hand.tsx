import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowUpRight, Bookmark, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { reasonParts } from '../lib/generator/LocalTagGenerator';
import { notInterested, openItem, saveForLater, HAND_SIZE } from '../lib/actions';
import { formatInfo, lengthLabel, SINGULAR } from '../lib/format';
import { thumbFor } from '../lib/thumbs';
import type { ContentItem } from '../lib/types';
import './hand.css';

export type Exit = 'save' | 'pass' | 'open';

/** Where a card sits in the deck. k = its distance from the current card:
 *  negative = already flipped past (left), positive = still to come (right). */
const PEEK = [0, 22, 40, 54];
const PEEK_PHONE = [0, 8, 14, 18];
const SCALE = [1, 0.96, 0.92, 0.88];
const FADE = [1, 0.9, 0.65, 0.4];

export function deckStyle(k: number, drag: number, exit: Exit | null, phone: boolean): CSSProperties {
  if (k === 0) {
    if (exit === 'save') return { transform: 'translateY(-56px) scale(0.94)', opacity: 0, zIndex: 10 };
    if (exit === 'pass') return { transform: 'translateY(64px) rotate(-4deg) scale(0.96)', opacity: 0, zIndex: 10 };
    if (exit === 'open') return { transform: 'scale(1.03)', opacity: 0, zIndex: 10 };
    if (drag) return { transform: `translateX(${drag}px) rotate(${drag / 40}deg)`, transition: 'none', zIndex: 10 };
    return { transform: 'none', opacity: 1, zIndex: 10 };
  }
  const a = Math.min(Math.abs(k), 3);
  const dir = Math.sign(k);
  const s = SCALE[a];
  // shift by the width lost to scaling plus the peek, so the edge shows by exactly PEEK px
  const shift = `calc(${(dir * (1 - s) * 50).toFixed(2)}% + ${dir * (phone ? PEEK_PHONE : PEEK)[a]}px)`;
  return {
    transform: `translateX(${shift}) scale(${s}) rotate(${(dir * a * 0.8).toFixed(1)}deg)`,
    opacity: Math.abs(k) > 3 ? 0 : FADE[a],
    zIndex: 10 - Math.abs(k),
  };
}

interface Props {
  onGoShelf: () => void;
  /** filters shown on the right of the reason line */
  toolbar?: ReactNode;
}

export function useMediaQuery(q: string) {
  const [match, setMatch] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setMatch(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return match;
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
  const phone = useMediaQuery('(max-width: 760px)');
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const go = (delta: number) => {
    if (!live.length) return;
    setIndex((i) => Math.min(live.length - 1, Math.max(0, i + delta)));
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
        {live.length > 1 && (
          <>
            <button className="nav-arrow nav-prev" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous card">
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <button className="nav-arrow nav-next" onClick={() => go(1)} disabled={index === live.length - 1} aria-label="Next card">
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        )}

        {/* The whole deck is rendered: cards you've flipped past rest on the left,
            cards still to come wait on the right, and each slides between spots. */}
        {live.map((item, i) => {
          const k = i - index;
          const isCurrent = k === 0;
          return (
            <CardFace
              key={item.id}
              item={item}
              isCurrent={isCurrent}
              eager={Math.abs(k) <= 1}
              style={deckStyle(k, isCurrent ? drag : 0, isCurrent && exiting?.id === item.id ? exiting.kind : null, phone)}
              onOpen={() => act('open')}
            />
          );
        })}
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

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </section>
  );
}

/** One card in a deck: title + action button on top, length, blurb and picture below. */
export function CardFace({
  item,
  isCurrent,
  eager,
  style,
  onOpen,
}: {
  item: ContentItem;
  isCurrent: boolean;
  eager: boolean;
  style: CSSProperties;
  onOpen: () => void;
}) {
  const fi = formatInfo(item);
  const [broken, setBroken] = useState(false);
  // found pieces use the site's own preview image; if that site blocks it, fall back to the panel
  const thumb = broken ? undefined : thumbFor(item.id);
  return (
    <article
      className={`card deck-card${isCurrent ? ' card-live' : ' card-behind'}`}
      style={style}
      aria-labelledby={isCurrent ? `card-title-${item.id}` : undefined}
      aria-hidden={isCurrent ? undefined : true}
      {...(isCurrent ? {} : { inert: '' })}
    >
      <div className="card-top">
        <div className="card-top-text">
          <h2 id={`card-title-${item.id}`} className="card-title">{item.title}</h2>
          <p className="card-by">
            {item.creator}
            <span className="card-sep" aria-hidden="true"> · </span>
            <span className="card-source">{item.year ?? item.source}</span>
          </p>
        </div>
        <button
          className="card-open"
          onClick={onOpen}
          disabled={!hasRealUrl(item)}
          title={hasRealUrl(item) ? undefined : 'Link still being checked'}
        >
          {fi.verb} <ArrowUpRight size={18} aria-hidden="true" />
          <span className="visually-hidden">(opens in a new tab)</span>
        </button>
      </div>

      <div className="card-body">
        <div className="card-body-text">
          <p className="card-len">{lengthLabel(item)}</p>
          <p className="card-blurb">{item.blurb}</p>
        </div>
        {thumb ? (
          <div className="card-thumb">
            <img
              src={thumb}
              alt=""
              loading={eager ? 'eager' : 'lazy'}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
            />
          </div>
        ) : (
          <div className={`card-panel panel-${fi.verb.toLowerCase()}`}>
            <span className="panel-verb">{fi.verb}</span>
            <span className="panel-kind">{SINGULAR[item.format]} · {item.source}</span>
          </div>
        )}
      </div>
    </article>
  );
}
