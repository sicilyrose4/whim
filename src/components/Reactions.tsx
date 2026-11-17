import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../lib/state';
import { addComment, toggleLike } from '../lib/actions';
import { sampleComments, sampleLikes, type Comment } from '../lib/social';
import type { AppState, ContentItem } from '../lib/types';
import './feed.css';

/** You can heart or comment on a piece only once you've finished it; before that the counts are just to look at. */
export const canReact = (state: AppState, id: string) => state.finished.some((f) => f.itemId === id);

/** Everyone's comments on a piece, yours first (newest first), then the sample ones. */
export function useComments(item: ContentItem): Comment[] {
  const { state } = useApp();
  const mine: Comment[] = (state.comments?.[item.id] ?? [])
    .map((c, i) => ({ id: `${item.id}-m${i}`, name: state.profileName?.trim() || 'you', text: c.text, tone: '#A1A486', mine: true }))
    .reverse();
  return [...mine, ...sampleComments(item)];
}

export function useLikes(item: ContentItem) {
  const { state } = useApp();
  const liked = (state.liked ?? []).includes(item.id);
  return { liked, count: sampleLikes(item) + (liked ? 1 : 0) };
}

/** The comment and heart shapes from the Figma (filled). The heart can also be drawn as an outline. */
export function CommentIcon({ size = 1 }: { size?: number }) {
  return (
    <svg width={22.56 * size} height={22.07 * size} viewBox="0 0 22.5557 22.0665" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20.7109 0C21.1987 0 21.6754 .1666 22.0322 .5234C22.3889 .8803 22.5557 1.357 22.5557 1.8447V15.0508C22.5556 15.5386 22.3891 16.0162 22.0322 16.373C21.6754 16.7296 21.1985 16.8964 20.7109 16.8965H11.6504L7.0098 21.5371C6.4276 22.1192 5.6029 22.1761 4.9766 21.9258C4.3225 21.6641 3.7737 21.0286 3.7734 20.1455V16.8965H1.8447C1.3571 16.8965 .8803 16.7295 .5234 16.373C.1666 16.0162 0 15.5386 0 15.0508V1.8447C0 1.3568 .1665 .8804 .5234 .5234C.8804 .1665 1.3568 0 1.8447 0H20.7109Z"
      />
    </svg>
  );
}

export function HeartIcon({ outline = false, size = 1 }: { outline?: boolean; size?: number }) {
  return (
    <svg width={23.46 * size} height={20.32 * size} viewBox="-1 -1 25.46 22.32" aria-hidden="true">
      <path
        fill={outline ? 'none' : 'currentColor'}
        stroke={outline ? 'currentColor' : 'none'}
        strokeWidth={outline ? 2.2 : 0}
        strokeLinejoin="round"
        d="M6.3447 0C8.0294 .0044 9.6436 .678 10.832 1.8721L11.7197 2.7578L12.5938 1.8818C13.1855 1.292 13.8876 .824 14.6602 .5059C15.4328 .1877 16.2611 .0252 17.0967 .0273C17.9321 .0296 18.7594 .1964 19.5303 .5186C20.301 .8407 21.0003 1.3124 21.5889 1.9053C22.7823 3.0936 23.4556 4.7074 23.46 6.3916C23.4643 8.0757 22.7994 9.6922 21.6123 10.8867L12.457 20.0371C12.2737 20.2204 12.0248 20.3232 11.7656 20.3232C11.5064 20.3232 11.2575 20.2203 11.0742 20.0371L1.8721 10.832C.678 9.6436 .0044 8.0294 0 6.3447C-.0043 4.6603 .6609 3.0432 1.8486 1.8486C3.0432 .6609 4.6602 -.0043 6.3447 0Z"
      />
    </svg>
  );
}

export function CommentList({ comments, className = '' }: { comments: Comment[]; className?: string }) {
  return (
    <ul className={`comments-list ${className}`}>
      {comments.map((c) => (
        <li key={c.id} className={`comment${c.mine ? ' is-mine' : ''}`}>
          <span className="comment-avatar" style={{ background: c.tone }} aria-hidden="true">
            {c.photo && (
              <img
                src={c.photo}
                alt=""
                width={34}
                height={34}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => (e.currentTarget.style.display = 'none')}
              />
            )}
          </span>
          <p className="comment-text">
            <span className="visually-hidden">{c.name}: </span>
            {c.text}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** "Add a comment…" with a send button. */
export function CommentForm({ item, className = '', id }: { item: ContentItem; className?: string; id: string }) {
  const { day, dispatch } = useApp();
  const [draft, setDraft] = useState('');
  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    dispatch({ type: 'update', fn: addComment(item.id, text, day) });
    setDraft('');
  };
  return (
    <form className={`comments-form ${className}`} onSubmit={send}>
      <label htmlFor={id} className="visually-hidden">Add a comment</label>
      <input
        id={id}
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
  );
}

/** A heart you can tap, with the count (used once you've finished a piece). */
export function LikeButton({ item }: { item: ContentItem }) {
  const { dispatch } = useApp();
  const { liked, count } = useLikes(item);
  return (
    <button
      type="button"
      className={`like-pill${liked ? ' is-liked' : ''}`}
      aria-pressed={liked}
      onClick={() => dispatch({ type: 'update', fn: toggleLike(item.id) })}
    >
      <HeartIcon outline={!liked} size={0.8} />
      {liked ? 'Liked' : 'Like it'}
      <span className="like-count">{count}</span>
    </button>
  );
}

/** Heart + comments for a finished piece, on a light surface (History, the finish popup). */
export function Reactions({ item, showList = true }: { item: ContentItem; showList?: boolean }) {
  const comments = useComments(item);
  return (
    <section className="reactions" aria-label="Likes and comments">
      <LikeButton item={item} />
      {showList && (
        <>
          <h3 className="meta reactions-h">{comments.length} comments</h3>
          <CommentList comments={comments} className="reactions-list" />
        </>
      )}
      <CommentForm item={item} className="reactions-form" id={`reactions-input-${item.id}`} />
    </section>
  );
}
