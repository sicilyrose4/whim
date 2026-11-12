import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react';
import { ArrowUpRight, Bookmark, Send, Shuffle, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { reasonParts } from '../lib/generator/LocalTagGenerator';
import { addComment, notInterested, openItem, refreshHand, saveForLater, toggleLike, HAND_SIZE } from '../lib/actions';
import { formatInfo, lengthLabel } from '../lib/format';
import { thumbFor } from '../lib/thumbs';
import { sampleComments, sampleLikes, type Comment } from '../lib/social';
import type { ContentItem } from '../lib/types';
import './feed.css';

type Exit = 'save' | 'pass' | 'open';

/** The comment and heart shapes from the Figma (filled, unlike the outline icons elsewhere). */
function CommentIcon() {
  return (
    <svg width="22.56" height="22.07" viewBox="0 0 22.5557 22.0665" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20.7109 0C21.1987 0 21.6754 .1666 22.0322 .5234C22.3889 .8803 22.5557 1.357 22.5557 1.8447V15.0508C22.5556 15.5386 22.3891 16.0162 22.0322 16.373C21.6754 16.7296 21.1985 16.8964 20.7109 16.8965H11.6504L7.0098 21.5371C6.4276 22.1192 5.6029 22.1761 4.9766 21.9258C4.3225 21.6641 3.7737 21.0286 3.7734 20.1455V16.8965H1.8447C1.3571 16.8965 .8803 16.7295 .5234 16.373C.1666 16.0162 0 15.5386 0 15.0508V1.8447C0 1.3568 .1665 .8804 .5234 .5234C.8804 .1665 1.3568 0 1.8447 0H20.7109Z"
      />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="23.46" height="20.32" viewBox="0 0 23.46 20.3233" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.3447 0C8.0294 .0044 9.6436 .678 10.832 1.8721L11.7197 2.7578L12.5938 1.8818C13.1855 1.292 13.8876 .824 14.6602 .5059C15.4328 .1877 16.2611 .0252 17.0967 .0273C17.9321 .0296 18.7594 .1964 19.5303 .5186C20.301 .8407 21.0003 1.3124 21.5889 1.9053C22.7823 3.0936 23.4556 4.7074 23.46 6.3916C23.4643 8.0757 22.7994 9.6922 21.6123 10.8867L12.457 20.0371C12.2737 20.2204 12.0248 20.3232 11.7656 20.3232C11.5064 20.3232 11.2575 20.2203 11.0742 20.0371L1.8721 10.832C.678 9.6436 .0044 8.0294 0 6.3447C-.0043 4.6603 .6609 3.0432 1.8486 1.8486C3.0432 .6609 4.6602 -.0043 6.3447 0Z"
      />
    </svg>
  );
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

  const onScroll = () => {
    const el = feed.current;
    if (el) setIndex(Math.round(el.scrollTop / el.clientHeight));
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
        onScroll={onScroll}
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
            exit={exiting?.id === item.id ? exiting.kind : null}
            commenting={commentsFor === item.id}
            onAct={(kind) => act(item, kind)}
            onComments={(page) => openComments(item.id, page)}
            onCloseComments={closeComments}
          />
        ))}

        <section className="feed-page feed-end" aria-labelledby="feed-end-h" {...(index < live.length ? { inert: '' } : {})}>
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
                feed.current?.scrollTo({ top: 0 });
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
  exit,
  commenting,
  onAct,
  onComments,
  onCloseComments,
}: {
  item: ContentItem;
  isCurrent: boolean;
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
  const liked = (state.liked ?? []).includes(item.id);
  const likes = sampleLikes(item) + (liked ? 1 : 0);
  const comments = sampleComments(item).length + (state.comments?.[item.id]?.length ?? 0);
  // long titles step down so they still sit beside the Watch button
  const titleSize = item.title.length > 34 ? 'is-long' : item.title.length > 16 ? 'is-mid' : '';

  return (
    <section
      ref={page}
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
              className={`feed-social-btn${liked ? ' is-liked' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                dispatch({ type: 'update', fn: toggleLike(item.id) });
              }}
              aria-pressed={liked}
              aria-label={`Like, ${likes} likes`}
            >
              <span className="feed-count">{likes}</span>
              <HeartIcon />
            </button>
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
  const { state, day, dispatch } = useApp();
  const [draft, setDraft] = useState('');
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const mine: Comment[] = (state.comments?.[item.id] ?? [])
    .map((c, i) => ({ id: `${item.id}-m${i}`, name: 'you', text: c.text, tone: '#D667AB', mine: true }))
    .reverse();
  const list = [...mine, ...sampleComments(item)];

  // focus the sheet once when it opens; Escape closes it
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    dispatch({ type: 'update', fn: addComment(item.id, text, day) });
    setDraft('');
  };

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

      <ul className="comments-list">
        {list.map((c) => (
          <li key={c.id} className={`comment${c.mine ? ' is-mine' : ''}`}>
            <span className="comment-avatar" style={{ background: c.tone }} aria-hidden="true">
              {c.name[0].toUpperCase()}
            </span>
            <p className="comment-text">
              <span className="visually-hidden">{c.name}: </span>
              {c.text}
            </p>
          </li>
        ))}
      </ul>

      <form className="comments-form" onSubmit={send}>
        <label htmlFor="comment-input" className="visually-hidden">Add a comment</label>
        <input
          id="comment-input"
          className="comments-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a comment…"
          maxLength={200}
          autoComplete="off"
        />
        <button className="comments-send" type="submit" disabled={!draft.trim()} aria-label="Post comment">
          <Send size={16} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
