import { Route as RouteIcon } from 'lucide-react';
import { useApp } from '../lib/state';
import { isWhimReady, removeWhim } from '../lib/actions';
import { WhimDeck } from '../components/WhimDeck';
import { useMediaQuery } from '../components/Hand';
import type { Whim } from '../lib/types';
import './whims.css';

export function Whims({ onCapture, onMakePath }: { onCapture: () => void; onMakePath: (w: Whim) => void }) {
  const { state, dispatch } = useApp();
  const ready = state.whims.filter(isWhimReady);
  // two columns that stack on their own, so a short deck doesn't leave a gap under it;
  // whims alternate left, right, left… to keep the reading order. One column when narrower.
  const twoCols = useMediaQuery('(min-width: 1256px)');
  const columns = twoCols ? [ready.filter((_, i) => i % 2 === 0), ready.filter((_, i) => i % 2 === 1)] : [ready];

  const block = (w: Whim) => (
    <section key={w.id} className="whim-block" aria-labelledby={`whim-h-${w.id}`}>
      <div className="whim-block-head">
        <h2 id={`whim-h-${w.id}`} className="whim-block-h">{w.text}</h2>
        <div className="whim-block-actions">
          {w.pathStarted ? (
            <span className="whim-block-note">Path started</span>
          ) : (
            <button className="btn btn-text whim-block-btn" onClick={() => onMakePath(w)}>
              <RouteIcon size={16} aria-hidden="true" /> Make it a path
            </button>
          )}
          <button
            className="btn btn-text whim-block-btn"
            onClick={() => dispatch({ type: 'update', fn: removeWhim(w.id) })}
          >
            Let it go
          </button>
        </div>
      </div>
      {w.matchedItemIds.length > 0 ? (
        <WhimDeck itemIds={w.matchedItemIds} label={w.text} />
      ) : (
        <p className="whim-block-none">
          Nothing in Whim’s library speaks to this directly yet. A path can wander toward it through nearby ideas.
        </p>
      )}
    </section>
  );

  return (
    <div className="whims">
      <h1 className="visually-hidden">Whims</h1>

      {/* every whim's deck, in two columns */}
      <div className={`whims-main rise${ready.length ? ' whims-grid' : ''}`}>
        {ready.length === 0 ? (
          <section className="whims-empty">
            <p className="whims-empty-h">
              {state.whims.length === 0 ? 'Nothing caught yet.' : 'Nothing has come back yet.'}
            </p>
            <p>
              {state.whims.length === 0
                ? 'Next time a question crosses your mind, catch it with + Whim. Come back later to see a curated stack based on your whim.'
                : 'Come back later to see a curated stack based on your whim.'}
            </p>
            <button className="btn btn-primary" onClick={onCapture}>Catch a whim</button>
          </section>
        ) : (
          columns.map((col, c) => (
            <div key={c} className="whims-col">
              {col.map(block)}
            </div>
          ))
        )}
      </div>

    </div>
  );
}
