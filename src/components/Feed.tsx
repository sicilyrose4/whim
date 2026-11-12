import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { ArrowUpRight, Bookmark, Lock, Shuffle, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { reasonParts } from '../lib/generator/LocalTagGenerator';
import { notInterested, openItem, refreshHand, saveForLater, toggleLike, HAND_SIZE } from '../lib/actions';
import { formatInfo, lengthLabel } from '../lib/format';
import { thumbFor } from '../lib/thumbs';
import { canReact, CommentForm, CommentIcon, CommentList, HeartIcon, useComments, useLikes } from './Reactions';
import type { ContentItem } from '../lib/types';
import './feed.css';

type Exit = 'save' | 'pass' | 'open';

/**
 * Where a page sits for its distance k from the current one, with p = how far you've dragged
 * (a fraction of the screen; negative = pulling the next one up).
 * The next piece slides up over the current one like a card; the current one sinks back and dims.
 */
function pageStyle(k: number, p: number, dragging: boolean): CSSProperties {
  let t = 'translateY(100%)';
  let o = 1;
  let r = 28;
  if (k === 0) {
    r = 0;
    if (p < 0) {
      t = `translateY(${p * 10}%) scale(${1 + p * 0.08})`;
      o = 1 + p * 0.55;
      r = -p * 28;
    } else if (p > 0) {
      t = `translateY(${p * 100}%)`;
      r = p * 28;
    } else t = 'none';
  } else if (k === 1) {
    if (p < 0) {
      t = `translateY(${100 + p * 100}%)`;
      r = 28 * (1 + p);
    }
  } else if (k === -1) {
    // resting behind, sunk back; pulls forward as you drag down
    const q = Math.max(0, p);
    t = `translateY(${-10 + q * 10}%) scale(${0.92 + q * 0.08})`;
    o = 0.45 + q * 0.55;
    r = 28 * (1 - q);
  } else if (k < -1) {
    t = 'translateY(-10%) scale(0.92)';
    o = 0;
  }
  return {
    transform: t,
    opacity: o,
    borderRadius: `${r}px ${r}px 0 0`,
    zIndex: 10 + k,
    // only the card coming up over another casts a shadow (none peeking up from below at rest)
    boxShadow: k === 0 || (k === 1 && p < 0) ? undefined : 'none',
    visibility: Math.abs(k) > 1 && !(k === 2 && p < 0) ? 'hidden' : undefined,
    transition: dragging ? 'none' : undefined,
  };
}

interface Props {
  onGoShelf: () => void;
  /** tells the app when the comments sheet covers the bottom of the screen */
  onSheet: (open: boolean) => void;
}

/** My stack as a full-screen feed (Figma 137:2358): one piece per screen, swipe up for the next. */
export function Feed({ onGoShelf, onSheet }: Props) {
  const { state, day, dispatch } = useApp();
  const hand = state.hands[day] ?? [];
  const acted = state.handActed[day] ?? [];
  const live = hand.filter((id) => !acted.includes(id)).map(getItem).filter(Boolean) as ContentItem[];

  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState<{ id: string; kind: Exit } | null>(null);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [sheetTop, setSheetTop] = useState(380);
  const [announce, setAnnounce] = useState('');
  const feed = useRef<HTMLDivElement>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const last = live.length; // the end-of-stack page

  // a piece that leaves the stack can leave the index past the end
  useEffect(() => {
    if (index > last) setIndex(last);
  }, [index, last]);

  // ── moving between pieces: drag, flick, wheel or keys; each move is one animated step ──
  const [drag, setDrag] = useState(0); // fraction of the screen, negative = pulling up
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ y: number; x: number; t: number; lastY: number; lastT: number; active: boolean } | null>(null);
  const justDragged = useRef(false);
  const wheelLock = useRef(0);
  const wheelSum = useRef(0);

  const go = (d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d)));

  const onPointerDown = (e: PointerEvent) => {
    if (commentsFor) return;
    gesture.current = { y: e.clientY, x: e.clientX, t: e.timeStamp, lastY: e.clientY, lastT: e.timeStamp, active: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const dy = e.clientY - g.y;
    if (!g.active) {
      // only a clear vertical drag counts, so taps on buttons still work
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(e.clientX - g.x)) return;
      g.active = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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
    if (commentsFor) return;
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
    if (commentsFor || (e.target as HTMLElement).closest('input, textarea')) return;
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
    };
    setAnnounce(
      kind === 'save'
        ? `Saved “${item.title}” to your Shelf.`
        : kind === 'pass'
          ? `Won’t show “${item.title}” again.`
          : `Opened “${item.title}” in a new tab.`,
    );
    if (reduced) commit();
    else {
      setExiting({ id: item.id, kind });
      window.setTimeout(commit, 420);
    }
  };

  const openComments = (id: string, page: HTMLElement) => {
    // the sheet rises to just under the shrunken picture: heading + 17px + 146px picture + 13px (Figma)
    const head = page.querySelector('.feed-head');
    if (head) setSheetTop(head.getBoundingClientRect().bottom + 17 + 146 + 13);
    setCommentsFor(id);
    onSheet(true);
  };
  const closeComments = () => {
    setCommentsFor(null);
    onSheet(false);
  };

  // leaving the screen with the sheet open shouldn't leave the tab bar hidden
  useEffect(() => () => onSheet(false), [onSheet]);

  const savedToday = acted.filter((id) => state.saved.some((s) => s.itemId === id)).length;

  return (
    <div className="feed-wrap">
      <div
        ref={feed}
        className={`feed${commentsFor ? ' feed-locked' : ''}`}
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
            ? `Today’s stack, piece ${index + 1} of ${live.length}. Swipe or use the up and down arrow keys.`
            : 'Today’s stack'
        }
      >
        {live.map((item, i) => (
          <FeedPage
            key={item.id}
            item={item}
            isCurrent={i === index}
            style={pageStyle(i - index, drag, dragging)}
            exit={exiting?.id === item.id ? exiting.kind : null}
            commenting={commentsFor === item.id}
            onAct={(kind) => act(item, kind)}
            onComments={(page) => openComments(item.id, page)}
            onCloseComments={closeComments}
          />
        ))}

        <section
          className="feed-page feed-end"
          aria-labelledby="feed-end-h"
          style={pageStyle(last - index, drag, dragging)}
          {...(index < live.length ? { inert: '' } : {})}
        >
          <p className="feed-end-meta">{Math.min(hand.length, HAND_SIZE)} of {HAND_SIZE} · all played</p>
          <h2 id="feed-end-h" className="feed-end-h">That’s today’s stack.</h2>
          <p className="feed-end-sub">
            {hand.length === 0
              ? 'Nothing fits right now. Try a fresh stack.'
              : savedToday
                ? `${savedToday} saved for later. Want a few more?`
                : 'Go enjoy the thing you picked, or deal a fresh stack.'}
          </p>
          <div className="feed-end-actions">
            <button
              className="btn feed-refresh"
              onClick={() => {
                dispatch({ type: 'update', fn: refreshHand(day) });
                setIndex(0);
              }}
            >
              <Shuffle size={18} aria-hidden="true" /> Refresh stack
            </button>
            {state.saved.length > 0 && (
              <button className="btn btn-ghost feed-shelf" onClick={onGoShelf}>Visit your Shelf</button>
            )}
          </div>
        </section>
      </div>

      {/* where you are in the stack: a dash per piece down the left edge */}
      {live.length > 1 && (
        <div className="feed-dots" aria-hidden="true">
          {live.map((item, i) => (
            <span key={item.id} className={`feed-dot${i === index ? ' is-on' : ''}`} />
          ))}
        </div>
      )}

      {commentsFor && getItem(commentsFor) && (
        <CommentsSheet item={getItem(commentsFor)!} top={sheetTop} onClose={closeComments} />
      )}

      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </div>
  );
}

function FeedPage({
  item,
  isCurrent,
  style,
  exit,
  commenting,
  onAct,
  onComments,
  onCloseComments,
}: {
  item: ContentItem;
  isCurrent: boolean;
  style: CSSProperties;
  exit: Exit | null;
  commenting: boolean;
  onAct: (kind: Exit) => void;
  onComments: (page: HTMLElement) => void;
  onCloseComments: () => void;
}) {
  const { state, dispatch } = useApp();
  const [broken, setBroken] = useState(false);
  const page = useRef<HTMLElement>(null);
  const fi = formatInfo(item);
  const thumb = broken ? undefined : thumbFor(item.id);
  const reason = reasonParts(item, state);
  const { liked, count: likes } = useLikes(item);
  const comments = useComments(item).length;
  // hearts and comments open up once you've finished it; until then the counts are just to look at
  const unlocked = canReact(state, item.id);
  const [hint, setHint] = useState(false);
  const hintTimer = useRef<number>();
  const showHint = () => {
    setHint(true);
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(false), 2400);
  };
  // long titles step down so they still sit beside the Watch button
  const titleSize = item.title.length > 34 ? 'is-long' : item.title.length > 16 ? 'is-mid' : '';

  return (
    <section
      ref={page}
      style={style}
      className={`feed-page${commenting ? ' is-commenting' : ''}${exit ? ` exit-${exit}` : ''}`}
      aria-labelledby={`feed-title-${item.id}`}
      {...(isCurrent ? {} : { inert: '' })}
      // tapping the top of the screen while comments are open closes them
      onClick={commenting ? onCloseComments : undefined}
    >
      <div className="feed-card">
        <p className="feed-reason">
          {reason.lead} {reason.value && <strong>{reason.value}</strong>}
        </p>

        <div className="feed-head">
          <div className="feed-head-text">
            <h2 id={`feed-title-${item.id}`} className={`feed-title ${titleSize}`}>{item.title}</h2>
            <p className="feed-by">
              {item.creator}
              <span className="feed-src"> · {item.year ?? item.source}</span>
            </p>
          </div>
          <button
            className="feed-open"
            onClick={(e) => {
              e.stopPropagation();
              onAct('open');
            }}
            disabled={!hasRealUrl(item)}
          >
            {fi.verb} <ArrowUpRight size={16.36} strokeWidth={1.36} aria-hidden="true" />
            <span className="visually-hidden">(opens in a new tab)</span>
          </button>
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
              <span className="feed-frame-label" aria-hidden="true">{fi.label}</span>
            )}
          </div>

          {/* comments and hearts, up the right side of the picture */}
          <div className="feed-social">
            <button
              className="feed-social-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (page.current) onComments(page.current);
              }}
              aria-label={`${comments} comments`}
            >
              <span className="feed-count">{comments}</span>
              <CommentIcon />
            </button>
            <button
              className={`feed-social-btn${liked ? ' is-liked' : ''}${unlocked ? '' : ' is-locked'}`}
              onClick={(e) => {
                e.stopPropagation();
                if (unlocked) dispatch({ type: 'update', fn: toggleLike(item.id) });
                else showHint();
              }}
              aria-pressed={unlocked ? liked : undefined}
              aria-label={unlocked ? `Like, ${likes} likes` : `${likes} likes. You can like it after you’ve finished it.`}
            >
              <span className="feed-count">{likes}</span>
              <HeartIcon outline={!liked} />
            </button>
            {hint && (
              <p className="feed-hint" role="status">
                {fi.verb} it first, then you can like it
              </p>
            )}
          </div>
        </div>

        <div className="feed-actions">
          <button className="feed-pass" onClick={() => onAct('pass')} aria-label="Not interested">
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button className="feed-save" onClick={() => onAct('save')} aria-label="Save for later">
            <Bookmark size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="feed-body">
          <p className="feed-len">{lengthLabel(item)}</p>
          <p className="feed-blurb">{item.blurb}</p>
        </div>
      </div>
    </section>
  );
}

/** The dark comments sheet (Figma "stack screen comments"). Drag it down, tap above it, or press Escape to close. */
function CommentsSheet({ item, top, onClose }: { item: ContentItem; top: number; onClose: () => void }) {
  const { state } = useApp();
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const list = useComments(item);
  const unlocked = canReact(state, item.id);
  const verb = formatInfo(item).verb;

  // focus the sheet once when it opens; Escape closes it
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onDown = (e: PointerEvent) => {
    dragStart.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (dragStart.current !== null) setDrag(Math.max(0, e.clientY - dragStart.current));
  };
  const onUp = () => {
    if (dragStart.current === null) return;
    dragStart.current = null;
    if (drag > 80) onClose();
    setDrag(0);
  };

  const style = { '--sheet-top': `${top}px`, transform: drag ? `translateY(${drag}px)` : undefined, transition: drag ? 'none' : undefined } as CSSProperties;

  return (
    <section className="comments" style={style} role="dialog" aria-modal="false" aria-label={`Comments on ${item.title}`}>
      <button
        ref={closeBtn}
        className="comments-grab"
        onClick={onClose}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label="Close comments"
      >
        <span aria-hidden="true" />
      </button>

      <CommentList comments={list} />

      {/* reading is open to everyone; adding yours waits until you've finished it */}
      {unlocked ? (
        <CommentForm item={item} id="comment-input" />
      ) : (
        <p className="comments-locked">
          <Lock size={15} aria-hidden="true" /> {verb} it first, then add yours.
        </p>
      )}
    </section>
  );
}
