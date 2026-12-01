import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { RotateCw } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl, LIBRARY } from '../lib/library';
import { reasonParts } from '../lib/generator/LocalTagGenerator';
import { notInterested, openItem, refreshHand, saveForLater, undoAct } from '../lib/actions';
import { formatInfo } from '../lib/format';
import { thumbFor } from '../lib/thumbs';
import { FormatIcon } from './FormatIcon';
import arrowLight from '../assets/brand/arrow-light.svg';
import xIcon from '../assets/brand/x.svg';
import bookmarkIcon from '../assets/brand/bookmark.svg';
import type { AppState, ContentItem } from '../lib/types';
import './feed.css';

type Exit = 'save' | 'pass' | 'open';

/** how far down each card behind the top one sits, and how many show */
const PEEK = 20; // keep in step with --peek in feed.css
const PEEKING = 6;
/** cards you've passed: only the two most recent show as edges above the top card */
const PEEKING_ABOVE = 2;
/** the edges above stick out less than the ones below (keep in step with --peek-above in feed.css) */
const PEEK_ABOVE = 8;

/** clear of the stack, up or down: the moment the card you're on swaps from the top to behind */
const OUT_UP = 'translateY(calc(-1 * (var(--card-h) + var(--card-top))))';
const OUT_DOWN = 'translateY(calc(var(--card-h) + 24px))';

/** how far sideways (px) a card has to go before letting go saves or dismisses it */
const SWIPE_AT = 130;

/** the top card leaning after your finger; the button it'll press grows as you get close */
function swipeStyle(s?: { x: number; dragging: boolean; fling: -1 | 0 | 1 }): CSSProperties | undefined {
  if (!s || (!s.x && !s.fling)) return undefined;
  const near = Math.min(1, Math.abs(s.x) / SWIPE_AT);
  return {
    transform: s.fling
      ? `translateX(${s.fling * 135}%) rotate(${s.fling * 16}deg)`
      : `translateX(${s.x}px) rotate(${s.x / 22}deg)`,
    transformOrigin: '50% 110%',
    transition: s.dragging ? 'none' : s.fling ? 'transform 420ms cubic-bezier(0.4, 0, 0.9, 0.6), opacity 380ms' : 'transform 320ms cubic-bezier(0.2, 0.85, 0.22, 1)',
    ['--swipe-save' as string]: s.x > 0 ? near : 0,
    ['--swipe-pass' as string]: s.x < 0 ? near : 0,
  };
}

/**
 * Where a card sits for its distance k from the top one, with p = how far you've dragged
 * (a fraction of the screen; negative = pulling up for the next).
 * A deck you shuffle through: the top card goes up and out, then tucks in behind and shows as an edge
 * ABOVE the top card; the ones still to come show as edges below. The top card and the dots never move,
 * only the edges above and below change. It's always the card you're on that moves: swiping up it goes up
 * and tucks in above; swiping down it goes down and tucks in below, and the one above slides into place.
 * `lift` holds it out at the swap point.
 */
function pageStyle(k: number, p: number, dragging: boolean, lift: 'fwd' | 'back' | null, atEnd: boolean): CSSProperties {
  const up = Math.min(0, p); // pulling the next one up
  const down = Math.max(0, p); // pulling the last one back
  if (lift) {
    // out, over everything, before it tucks in behind
    return { transform: lift === 'fwd' ? OUT_UP : OUT_DOWN, opacity: 1, zIndex: 101, transition: 'transform 300ms cubic-bezier(0.3, 0.7, 0.3, 1)' };
  }
  if (k === 0) {
    // follows your finger up or down
    const t =
      up < 0
        ? `translateY(calc(${-up} * -1 * (var(--card-h) + var(--card-top))))`
        : `translateY(calc(${down} * (var(--card-h) + 24px)))`;
    return { transform: t, opacity: 1, zIndex: 100, transition: dragging ? 'none' : undefined };
  }
  if (k < 0) {
    // passed: an edge above the top card, the most recent one closest; just two show, older ones fade out behind them
    const j = -k;
    const slot = Math.max(0, j + up - down); // the edges above shift up a slot as one more joins them
    return {
      transform: `translateY(${-Math.min(slot, PEEKING_ABOVE) * PEEK_ABOVE}px)`,
      opacity: atEnd || j > PEEKING_ABOVE ? 0 : 1,
      zIndex: 100 - j,
      ['--depth' as string]: Math.min(j, PEEKING_ABOVE),
      visibility: j > PEEKING_ABOVE + 1 ? 'hidden' : undefined,
      transition: dragging ? 'none' : undefined,
    };
  }
  // still to come: each one a little lower, moving up a slot as the top one leaves
  let o = 1;
  if (k === PEEKING + 1) o = -up; // the next one in line fades in at the back
  else if (k > PEEKING) o = 0;
  return {
    transform: `translateY(${Math.min(k + up + down, PEEKING + 1) * PEEK}px)`,
    opacity: o,
    zIndex: 100 - k,
    ['--depth' as string]: Math.min(k, PEEKING),
    visibility: k > PEEKING + 1 ? 'hidden' : undefined,
    transition: dragging ? 'none' : undefined,
  };
}

/** "30 minutes", "1 hr 20 min", "about 6 hours" */
function minutesLabel(item: ContentItem): string {
  const m = item.minutes;
  if (item.format === 'book') return `about ${Math.round(m / 60)} hours`;
  if (m < 60) return `${m} minutes`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : h === 1 ? '1 hour' : `${h} hours`;
}

/** My stack as a deck of cards (Figma 180:42): the top card is today’s piece, the rest peek out below. Swipe up for the next. */
export function Feed() {
  const { state, day, dispatch } = useApp();
  const hand = state.hands[day] ?? [];
  const acted = state.handActed[day] ?? [];
  const live = hand.filter((id) => !acted.includes(id)).map(getItem).filter((i): i is ContentItem => !!i && !i.retired);

  // a stack dealt before whole shows, channels and sites were swapped for specific pieces (or holding a piece
  // from one that's since been taken out of the library): swap them in place for one of that source's pieces
  const sourceOf = (id: string) => (getItem(id) ? (getItem(id)!.retired ? id : null) : id.includes('--') ? id.split('--')[0] : null);
  useEffect(() => {
    if (!hand.some((id) => sourceOf(id))) return;
    dispatch({
      type: 'update',
      fn: (st: AppState): AppState => {
        const h = st.hands[day] ?? [];
        const used = new Set([...Object.values(st.hands).flat(), ...st.saved.map((x) => x.itemId), ...st.notInterested]);
        const next = h.map((id) => {
          const src = sourceOf(id);
          if (!src || (st.handActed[day] ?? []).includes(id)) return id;
          const piece = LIBRARY.find((i) => i.id.startsWith(`${src}--`) && !used.has(i.id));
          if (piece) used.add(piece.id);
          return piece?.id ?? id;
        });
        return { ...st, hands: { ...st.hands, [day]: next } };
      },
    });
  }, [day, hand.join()]);

  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState<{ id: string; kind: Exit } | null>(null);
  const [toast, setToast] = useState<{ id: string; kind: 'save' | 'pass'; title: string } | null>(null);
  const toastTimer = useRef<number>();
  const comeBack = useRef<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const feed = useRef<HTMLDivElement>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const last = live.length; // the end-of-stack page
  // one fresh stack a day; after that, see you tomorrow
  const refreshed = (state.handSeen?.[day]?.length ?? 0) > 0;
  const dealFresh = () => {
    dispatch({ type: 'update', fn: refreshHand(day) });
    setIndex(0);
    setAnnounce('Stack refreshed. That’s your one refresh for today.');
  };

  // a piece that leaves the stack can leave the index past the end; an undone one comes back into view
  useEffect(() => {
    if (comeBack.current) {
      const i = live.findIndex((x) => x.id === comeBack.current);
      comeBack.current = null;
      if (i >= 0) return setIndex(i);
    }
    if (index > last) setIndex(last);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, last]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const undo = () => {
    if (!toast) return;
    window.clearTimeout(toastTimer.current);
    comeBack.current = toast.id;
    dispatch({ type: 'update', fn: undoAct(day, toast.id, toast.kind) });
    setAnnounce(`Undone. “${toast.title}” is back in your stack.`);
    setToast(null);
  };

  // ── moving between pieces: drag, flick, wheel or keys; each move is one animated step ──
  const [drag, setDrag] = useState(0); // fraction of the screen, negative = pulling up
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ y: number; x: number; t: number; lastY: number; lastT: number; active: boolean; axis: 'x' | 'y' | null } | null>(null);
  // sideways: right to save, left for not interested. Deliberately hard to start, so swiping up and down never trips it
  const [swipeX, setSwipeX] = useState(0);
  const [fling, setFling] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const justDragged = useRef(false);
  const wheelLock = useRef(0);
  const wheelSum = useRef(0);

  // the card being shuffled: held up and out for a moment before it tucks behind (or lands on top)
  const [lift, setLift] = useState<{ id: string; dir: 'fwd' | 'back' } | null>(null);
  const liftTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(liftTimer.current), []);
  // the end: the last card stays in place as the stack slides up to show the end text
  const atEnd = index >= last;
  const view = atEnd ? Math.max(0, last - 1) : index;
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
  const endP = atEnd ? clamp01(1 - Math.max(0, drag) * 3) : index === last - 1 ? clamp01(-drag * 3) : 0;
  // pulling past the last card moves the whole stack, not the card
  const cardDrag = atEnd || (index === last - 1 && drag < 0) ? 0 : drag;

  const go = (d: number) => {
    const next = Math.min(last, Math.max(0, index + d));
    if (next === index) return;
    // onto or off the end: the whole stack slides, no card shuffles
    if (!reduced && next !== last && index !== last) {
      // always the card you're on that moves
      const moving = live[index];
      if (moving) {
        setLift({ id: moving.id, dir: d > 0 ? 'fwd' : 'back' });
        window.clearTimeout(liftTimer.current);
        liftTimer.current = window.setTimeout(() => setLift(null), 300);
      }
    }
    setIndex(next);
  };


  const onPointerDown = (e: PointerEvent) => {
    gesture.current = { y: e.clientY, x: e.clientX, t: e.timeStamp, lastY: e.clientY, lastT: e.timeStamp, active: false, axis: null };
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const dy = e.clientY - g.y;
    const dx = e.clientX - g.x;
    if (!g.active) {
      // the first clear direction wins and sticks for the whole drag. Up/down starts easily;
      // sideways only once the finger has gone well across and at least twice as far across as up or down
      if (Math.abs(dy) >= 8 && Math.abs(dy) >= Math.abs(dx)) g.axis = 'y';
      else if (Math.abs(dx) >= 18 && Math.abs(dx) > 2 * Math.abs(dy) && !atEnd && live[index] && !exiting) g.axis = 'x';
      else return;
      g.active = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (g.axis === 'x') {
      setSwipeX(dx);
      return;
    }
    const h = feed.current?.clientHeight || window.innerHeight;
    let p = dy / h;
    // a soft stop past the first piece and the end page
    if ((index === 0 && p > 0) || (index === last && p < 0)) p *= 0.25;
    setDrag(Math.max(-1, Math.min(1, p)));
    g.lastY = e.clientY;
    g.lastT = e.timeStamp;
  };
  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g?.active) return;
    if (g.axis === 'x') {
      const dx = e.clientX - g.x;
      const vx = dx / Math.max(1, e.timeStamp - g.t);
      const item = live[index];
      // well past the middle of the way across, or a quick, decided flick that still went a fair way
      if (item && (Math.abs(dx) > SWIPE_AT || (Math.abs(vx) > 0.9 && Math.abs(dx) > 90))) {
        const dir = dx > 0 ? 1 : -1;
        setFling({ id: item.id, dir });
        act(item, dir > 0 ? 'save' : 'pass');
        window.setTimeout(() => { setFling(null); setSwipeX(0); }, reduced ? 0 : 550);
      } else setSwipeX(0);
      setDragging(false);
      justDragged.current = true;
      window.setTimeout(() => (justDragged.current = false), 0);
      return;
    }
    const v = (e.clientY - g.y) / Math.max(1, e.timeStamp - g.t); // px per ms
    const flick = Math.abs(v) > 0.45;
    if ((drag < -0.18 || (flick && v < 0)) && index < last) go(1);
    else if ((drag > 0.18 || (flick && v > 0)) && index > 0) go(-1);
    setDragging(false);
    setDrag(0);
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 0);
  };
  const onWheel = (e: WheelEvent) => {
    const now = performance.now();
    if (now < wheelLock.current) return;
    wheelSum.current += e.deltaY;
    if (Math.abs(wheelSum.current) > 40) {
      go(wheelSum.current > 0 ? 1 : -1);
      wheelSum.current = 0;
      wheelLock.current = now + 650; // one step per swipe of the wheel or trackpad
    }
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea')) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
    if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  };

  const current = live[index];

  const act = (item: ContentItem, kind: Exit) => {
    if (exiting) return;
    if (kind === 'open' && hasRealUrl(item)) window.open(item.url, '_blank', 'noopener,noreferrer');
    const commit = () => {
      if (kind === 'save') dispatch({ type: 'update', fn: saveForLater(day, item.id) });
      if (kind === 'pass') dispatch({ type: 'update', fn: notInterested(day, item.id) });
      if (kind === 'open') dispatch({ type: 'update', fn: openItem(day, item.id) });
      setExiting(null);
      if (kind !== 'open') {
        setToast({ id: item.id, kind, title: item.title });
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 4500);
      }
    };
    setAnnounce(
      kind === 'save'
        ? `Saved “${item.title}”.`
        : kind === 'pass'
          ? `Won’t show “${item.title}” again.`
          : `Opened “${item.title}” in a new tab.`,
    );
    if (reduced) commit();
    else {
      setExiting({ id: item.id, kind });
      window.setTimeout(commit, kind === 'open' ? 420 : 530); // a beat of green or red first
    }
  };

  return (
    <div className="feed-wrap">
      <div
        ref={feed}
        className="feed"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKey}
        // a drag that ends over a button shouldn't also press it
        onClickCapture={(e) => {
          if (justDragged.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        tabIndex={0}
        aria-roledescription="feed"
        aria-label={
          current
            ? `Today’s stack, piece ${index + 1} of ${live.length}. Swipe up or down, or use the arrow keys. Swipe right to save, left if it’s not for you.`
            : 'Today’s stack'
        }
      >
        <div
          className="feed-cards"
          style={{ transform: `translateY(calc(${endP} * -1 * var(--end-shift)))`, transition: dragging ? 'none' : undefined }}
          onClickCapture={atEnd ? (e) => { e.stopPropagation(); e.preventDefault(); go(-1); } : undefined}
        >
          {live.map((item, i) => (
            <FeedPage
              key={item.id}
              item={item}
              isCurrent={i === index}
              behind={i !== index}
              style={pageStyle(i - view, cardDrag, dragging, lift?.id === item.id ? lift.dir : null, false)}
              exit={exiting?.id === item.id ? exiting.kind : null}
              swipe={i === index ? { x: swipeX, dragging, fling: fling?.id === item.id ? fling.dir : 0 } : undefined}
              onAct={(kind) => act(item, kind)}
            />
          ))}

        </div>

        {/* where you are in today's stack (Figma 200:378): a long dash for this card, dots for the rest,
            and one more at the end for "That's the end". It stays put while the stack slides. */}
        {live.length > 0 && (
          <div className="feed-dots" aria-hidden="true">
            {live.map((item, i) => (
              <span key={item.id} className={i === index ? 'is-on' : undefined} />
            ))}
            <span className={atEnd ? 'is-on' : undefined} />
          </div>
        )}

        {/* past the last card the whole stack slides up a little, and this rises in underneath it */}
        <section
          className="feed-end"
          aria-labelledby="feed-end-h"
          style={{
            opacity: endP,
            transform: `translateY(${(1 - endP) * 32}px)`,
            transition: dragging ? 'none' : undefined,
          }}
          {...(index < live.length ? { inert: '' } : {})}
        >
          <div>
            <h2 id="feed-end-h" className="feed-end-h">That’s the end</h2>
            {refreshed ? (
              <p className="feed-end-sub">Come back tomorrow for another personalized stack.</p>
            ) : (
              <>
                <p className="feed-end-sub">Still curious? You get one stack refresh a day.</p>
                <button className="btn btn-primary feed-end-refresh" onClick={dealFresh}>
                  <RotateCw size={18} strokeWidth={1.8} aria-hidden="true" /> Use stack refresh
                </button>
              </>
            )}
          </div>
        </section>
      </div>


      {toast && (
        <div className="feed-toast" role="status">
          <span>{toast.kind === 'save' ? 'Saved' : 'Passed'}</span>
          <button className="feed-toast-undo" onClick={undo}>Undo</button>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </div>
  );
}

function FeedPage({
  item,
  isCurrent,
  behind,
  style,
  exit,
  swipe,
  onAct,
}: {
  item: ContentItem;
  isCurrent: boolean;
  /** not the top card (waiting underneath, or already passed above): only its edge shows, never its buttons */
  behind: boolean;
  style: CSSProperties;
  exit: Exit | null;
  /** the top card only: how far it's been pulled sideways, and which way it's flying off once let go */
  swipe?: { x: number; dragging: boolean; fling: -1 | 0 | 1 };
  onAct: (kind: Exit) => void;
}) {
  const { state } = useApp();
  const [broken, setBroken] = useState(false);
  const fi = formatInfo(item);
  const thumb = broken ? undefined : thumbFor(item.id);
  const reason = reasonParts(item, state);
  // long titles step down so they still sit beside the Watch button
  const titleSize = item.title.length > 34 ? 'is-long' : item.title.length > 14 ? 'is-mid' : '';

  return (
    <section
      style={style}
      className={`feed-page${behind ? ' is-behind' : ''}${exit ? ` exit-${exit}` : ''}`}
      aria-labelledby={`feed-title-${item.id}`}
      {...(isCurrent ? {} : { inert: '' })}
    >
      <div className="feed-card" style={swipeStyle(swipe)}>
        <p className="feed-reason">
          {reason.lead} {reason.value && <strong>{reason.value}</strong>}
        </p>

        <div className="feed-head">
          <div className="feed-head-text">
            <h2 id={`feed-title-${item.id}`} className={`feed-title ${titleSize}`}>{item.title}</h2>
            <p className="feed-by">
              {item.creator}
              <span className="feed-src"> · {item.source}</span>
            </p>
          </div>
          <div className="feed-media">
            <div className={`feed-frame${thumb ? '' : ' is-blank'}`}>
              {thumb ? (
                <img
                  src={thumb}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  loading={isCurrent ? 'eager' : 'lazy'}
                  onError={() => setBroken(true)}
                />
              ) : (
                <FormatIcon item={item} className="feed-frame-icon" />
              )}
            </div>
          </div>
        </div>

        <div className="feed-body">
          <p className="feed-len">
            <FormatIcon item={item} className="feed-len-icon" label />
            {minutesLabel(item)}
          </p>
          <p className="feed-blurb">{item.blurb}</p>
        </div>

        {/* Not interested, the main action, Save for later: one row along the bottom */}
        <div className="feed-actions">
          <button className="feed-pass" onClick={() => onAct('pass')} aria-label="Not interested">
            <img src={xIcon} width={24.5} height={24.5} alt="" />
          </button>
          <button className="feed-open" onClick={() => onAct('open')} disabled={!hasRealUrl(item)}>
            {fi.verb} <img src={arrowLight} width={15.5} height={15.5} alt="" />
            <span className="visually-hidden">(opens in a new tab)</span>
          </button>
          <button className="feed-save" onClick={() => onAct('save')} aria-label="Save for later">
            <img src={bookmarkIcon} width={54.46} height={54.46} alt="" />
          </button>
        </div>
      </div>
    </section>
  );
}
