import { useState } from 'react';
import { ArrowUpRight, Book, Check, ChevronDown, FileText, Mic, SquarePlay, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { abandonPath, availableStep, isPathDone, markOpened } from '../lib/actions';
import { hiddenLabel, metaLine } from '../lib/format';
import { askFinish } from './FinishDialog';
import type { ContentItem, Format, Path } from '../lib/types';
import './path.css';

const STEP_LABEL = ['A gentle way in', 'Going a little deeper', 'Another angle', 'Getting into it', 'The deep end'];

const FORMAT_ICON: Record<Format, typeof Mic> = {
  video: SquarePlay,
  documentary: SquarePlay,
  podcast: Mic,
  article: FileText,
  longread: FileText,
  book: Book,
};

interface Props {
  path: Path;
  onOpenItem?: (id: string) => void;
}

/** One path: five rows, one per day. Today's piece is highlighted; the rest stay hidden until their day. */
export function PathCard({ path, onOpenItem }: Props) {
  const { day, dispatch } = useApp();
  const items = path.itemIds.map(getItem) as ContentItem[];
  const now = availableStep(path, day);
  const nextIndex = path.finishedOn.findIndex((d) => d === null);
  const done = isPathDone(path);
  const doneCount = path.finishedOn.filter((d) => d !== null).length;
  const [expanded, setExpanded] = useState<number | null>(null);

  const open = (item: ContentItem) => {
    if (!hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  const letGo = () => {
    if (window.confirm(`Let the “${path.topic}” path go? Anything you finished stays in your History.`)) {
      dispatch({ type: 'update', fn: abandonPath(path.id) });
    }
  };

  return (
    <article className={`path-card${done ? ' path-done' : ''}`} aria-labelledby={`path-h-${path.id}`}>
      {!done && (
        <button className="path-close" onClick={letGo} aria-label={`Let the ${path.topic} path go`}>
          <X size={18} aria-hidden="true" />
        </button>
      )}

      <header className="path-head">
        <p className="path-count">{done ? 'Path complete' : `${doneCount}/5 done`}</p>
        <h3 id={`path-h-${path.id}`} className="path-topic">{path.topic}</h3>
      </header>

      <ol className="path-list" aria-label="Five days">
        {items.map((item, k) => {
          const isDone = path.finishedOn[k] !== null;
          const isNow = k === now;
          const revealed = isDone || isNow || done;
          const Icon = FORMAT_ICON[item.format];
          const isOpen = expanded === k;
          const detailsId = `path-${path.id}-day-${k}`;
          return (
            <li key={item.id} className={`path-row${isNow ? ' path-row-now' : ''}${isDone ? ' path-row-done' : ''}`}>
              <div className="path-row-main">
                <span className="path-row-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.6} />
                </span>
                <span className="visually-hidden">Day {k + 1}: </span>
                {revealed ? (
                  <button className="path-row-title" onClick={() => onOpenItem?.(item.id)}>
                    {item.title}
                  </button>
                ) : (
                  <span className="path-row-hidden">{hiddenLabel(item)}</span>
                )}
                {isDone && (
                  <span className="path-row-check" title="Finished">
                    <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                    <span className="visually-hidden">finished</span>
                  </span>
                )}
                <button
                  className="path-row-toggle"
                  aria-expanded={isOpen}
                  aria-controls={detailsId}
                  aria-label={`${isOpen ? 'Hide' : 'Show'} day ${k + 1} details`}
                  onClick={() => setExpanded(isOpen ? null : k)}
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </div>

              {isOpen && (
                <div id={detailsId} className="path-row-details">
                  <p className="path-row-label">Day {k + 1} · {STEP_LABEL[k]}</p>
                  {revealed ? (
                    <>
                      <p className="path-row-by">
                        {item.creator} · <span className="muted">{metaLine(item)}</span>
                      </p>
                      {isNow && (
                        <div className="path-step-actions">
                          <button className="btn btn-primary btn-s" onClick={() => open(item)} disabled={!hasRealUrl(item)}>
                            Open <ArrowUpRight size={16} aria-hidden="true" />
                            <span className="visually-hidden">(opens in a new tab)</span>
                          </button>
                          <button className="btn btn-ghost btn-s" onClick={() => askFinish(item.id, dispatch)}>
                            <Check size={16} aria-hidden="true" /> Mark done
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="path-row-by muted">
                      {k === nextIndex && now === null ? 'Unlocks tomorrow.' : 'Unlocks once the days before it are done.'}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {now === null && !done && (
        <p className="path-wait">
          Nice work. <strong>Day {nextIndex + 1}</strong> unlocks tomorrow.
        </p>
      )}
    </article>
  );
}
