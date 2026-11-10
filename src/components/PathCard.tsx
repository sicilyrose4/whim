import { ArrowUpRight, Check } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { abandonPath, availableStep, isPathDone, markOpened } from '../lib/actions';
import { hiddenLabel, metaLine } from '../lib/format';
import { askFinish } from './FinishDialog';
import type { ContentItem, Path } from '../lib/types';
import './path.css';

const STEP_LABEL = ['A gentle way in', 'Going a little deeper', 'Another angle', 'Getting into it', 'The deep end'];

interface Props {
  path: Path;
  variant?: 'full' | 'compact';
  onOpenItem?: (id: string) => void;
}

export function PathCard({ path, variant = 'full', onOpenItem }: Props) {
  const { day, dispatch } = useApp();
  const items = path.itemIds.map(getItem) as ContentItem[];
  const now = availableStep(path, day);
  const nextIndex = path.finishedOn.findIndex((d) => d === null);
  const done = isPathDone(path);
  const doneCount = path.finishedOn.filter((d) => d !== null).length;
  const current = now !== null ? items[now] : undefined;

  const open = (item: ContentItem) => {
    if (!hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  return (
    <article className={`path-card path-${variant}${done ? ' path-done' : ''}`} aria-labelledby={`path-h-${path.id}`}>
      <header className="path-head">
        <p className="meta">
          {done ? 'Path complete' : `Day ${Math.min(nextIndex + 1, 5)} of 5`} · {doneCount}/5 done
        </p>
        <h3 id={`path-h-${path.id}`} className="path-topic">{path.topic}</h3>
      </header>

      {/* the trail */}
      <ol className="trail" aria-label="Steps">
        {items.map((item, k) => {
          const isDone = path.finishedOn[k] !== null;
          const isNow = k === now;
          const state = isDone ? 'done' : isNow ? 'now' : 'locked';
          return (
            <li key={item.id} className={`trail-step trail-${state}`}>
              <span className="trail-dot" aria-hidden="true">
                {isDone && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="visually-hidden">
                Day {k + 1}: {isDone ? `finished, ${item.title}` : isNow ? `ready, ${item.title}` : 'locked'}
              </span>
            </li>
          );
        })}
      </ol>

      {current && (
        <div className="path-step">
          <p className="meta card-meta">
            Day {now! + 1} · {STEP_LABEL[now!]}
          </p>
          <button className="path-step-title" onClick={() => onOpenItem?.(current.id)}>
            {current.title}
          </button>
          <p className="path-step-by">
            {current.creator} · <span className="muted">{metaLine(current)}</span>
          </p>
          <div className="path-step-actions">
            <button className="btn btn-primary" onClick={() => open(current)} disabled={!hasRealUrl(current)}>
              Open <ArrowUpRight size={18} aria-hidden="true" />
              <span className="visually-hidden">(opens in a new tab)</span>
            </button>
            <button className="btn btn-ghost" onClick={() => askFinish(current.id, dispatch)}>
              <Check size={17} aria-hidden="true" /> Mark done
            </button>
          </div>
        </div>
      )}

      {!current && !done && (
        <p className="path-wait">
          Nice work. <strong>Day {nextIndex + 1}</strong> unlocks tomorrow.
        </p>
      )}

      {variant === 'full' && (
        <ol className="path-list">
          {items.map((item, k) => {
            const isDone = path.finishedOn[k] !== null;
            const revealed = isDone || k === now || done;
            return (
              <li key={item.id} className={`path-row${isDone ? ' path-row-done' : ''}`}>
                <span className="meta path-row-day">Day {k + 1}</span>
                {revealed ? (
                  <button className="path-row-title" onClick={() => onOpenItem?.(item.id)}>
                    {item.title}
                  </button>
                ) : (
                  <span className="path-row-hidden">{hiddenLabel(item)}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {variant === 'full' && !done && (
        <button
          className="btn btn-text path-abandon"
          onClick={() => {
            if (window.confirm(`Let the “${path.topic}” path go? Anything you finished stays on your Shelf.`)) {
              dispatch({ type: 'update', fn: abandonPath(path.id) });
            }
          }}
        >
          Let this path go
        </button>
      )}
    </article>
  );
}
