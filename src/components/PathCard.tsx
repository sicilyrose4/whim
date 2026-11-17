import { useState } from 'react';
import { askConfirm } from '../lib/confirm';
import { ArrowUpRight, Book, Check, ChevronDown, FileText, Mic, SquarePlay, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { abandonPath, isPathDone, markOpened, nextStep } from '../lib/actions';
import { metaLine } from '../lib/format';
import { askFinish } from './FinishDialog';
import type { ContentItem, Format, Path } from '../lib/types';
import './path.css';

/** The suggested order runs from a gentle start to the deep end. */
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

/** One path: five pieces in a suggested order. All are open any time; the next unfinished one is highlighted. */
export function PathCard({ path, onOpenItem }: Props) {
  const { dispatch } = useApp();
  const items = path.itemIds.map(getItem) as ContentItem[];
  const now = nextStep(path);
  const done = isPathDone(path);
  const doneCount = path.finishedOn.filter((d) => d !== null).length;
  const [expanded, setExpanded] = useState<number | null>(null);

  const open = (item: ContentItem) => {
    if (!hasRealUrl(item)) return;
    window.open(item.url, '_blank', 'noopener,noreferrer');
    dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  const letGo = async () => {
    if (await askConfirm({ title: `Let the “${path.topic}” path go?`, body: 'Anything you finished stays in your History.', yes: 'Let it go' })) {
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

      <ol className="path-list" aria-label="Five pieces, in a suggested order">
        {items.map((item, k) => {
          const isDone = path.finishedOn[k] !== null;
          const isNow = k === now;
          const Icon = FORMAT_ICON[item.format];
          const isOpen = expanded === k;
          const detailsId = `path-${path.id}-day-${k}`;
          return (
            <li key={item.id} className={`path-row${isNow ? ' path-row-now' : ''}${isDone ? ' path-row-done' : ''}`}>
              <div className="path-row-main">
                <span className="path-row-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.6} />
                </span>
                <span className="visually-hidden">{k + 1}{isNow ? ', up next' : ''}: </span>
                <button className="path-row-title" onClick={() => onOpenItem?.(item.id)}>
                  {item.title}
                </button>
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
                  aria-label={`${isOpen ? 'Hide' : 'Show'} details for ${item.title}`}
                  onClick={() => setExpanded(isOpen ? null : k)}
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </div>

              {isOpen && (
                <div id={detailsId} className="path-row-details">
                  <p className="path-row-label">{isNow ? 'Up next' : isDone ? 'Finished' : STEP_LABEL[k]}</p>
                  <p className="path-row-by">
                    {item.creator} · <span className="muted">{metaLine(item)}</span>
                  </p>
                  {!isDone && (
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
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </article>
  );
}
