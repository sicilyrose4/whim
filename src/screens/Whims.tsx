import { Route as RouteIcon } from 'lucide-react';
import { useApp } from '../lib/state';
import { isWhimReady, removeWhim } from '../lib/actions';
import { WhimDeck } from '../components/WhimDeck';
import type { Whim } from '../lib/types';
import './whims.css';

export function Whims({ onCapture, onMakePath }: { onCapture: () => void; onMakePath: (w: Whim) => void }) {
  const { state, dispatch } = useApp();
  const ready = state.whims.filter(isWhimReady);

  return (
    <div className="whims">
      <h1 className="visually-hidden">Whims</h1>

      {/* every whim's deck, two to a row */}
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
          ready.map((w) => (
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
          ))
        )}
      </div>

    </div>
  );
}
