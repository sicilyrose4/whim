import { Route as RouteIcon } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem } from '../lib/library';
import { daysAgoLabel, isWhimReady, removeWhim } from '../lib/actions';
import { metaLine } from '../lib/format';
import type { ContentItem, Whim } from '../lib/types';
import './whim.css';

interface Props {
  whim: Whim;
  onOpenItem: (id: string) => void;
  onMakePath: (whim: Whim) => void;
  compact?: boolean;
}

export function WhimCard({ whim, onOpenItem, onMakePath, compact }: Props) {
  const { day, dispatch } = useApp();
  const ready = isWhimReady(whim.createdDay, day);
  const items = whim.matchedItemIds.map(getItem).filter(Boolean) as ContentItem[];

  return (
    <article className={`whim-card${ready ? ' whim-ready' : ' whim-drifting'}${compact ? ' whim-compact' : ''}`}>
      <p className="meta whim-when">
        {ready ? daysAgoLabel('Wondered', whim.createdDay, day) : 'Drifting · back tomorrow'}
      </p>
      <p className="whim-text">“{whim.text}”</p>

      {ready && items.length > 0 && (
        <ul className="whim-answers" aria-label="Things to explore">
          {items.map((item) => (
            <li key={item.id}>
              <button className="whim-answer" onClick={() => onOpenItem(item.id)}>
                <span className="meta">{metaLine(item)}</span>
                <span className="whim-answer-title">{item.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {ready && items.length === 0 && (
        <p className="whim-none">
          Nothing in Whim’s library speaks to this directly yet. A path can wander toward it through nearby ideas.
        </p>
      )}

      {ready && !compact && (
        <div className="whim-actions">
          {whim.pathStarted ? (
            <p className="meta">Path started</p>
          ) : (
            <button className="btn btn-ghost" onClick={() => onMakePath(whim)}>
              <RouteIcon size={17} aria-hidden="true" /> Make it a five-day path
            </button>
          )}
          <button className="btn btn-text" onClick={() => dispatch({ type: 'update', fn: removeWhim(whim.id) })}>
            Let it go
          </button>
        </div>
      )}

      {ready && compact && !whim.pathStarted && (
        <button className="btn btn-text whim-letgo" onClick={() => onMakePath(whim)}>
          Make it a five-day path →
        </button>
      )}

      {!ready && !compact && (
        <button className="btn btn-text whim-letgo" onClick={() => dispatch({ type: 'update', fn: removeWhim(whim.id) })}>
          Never mind
        </button>
      )}
    </article>
  );
}
