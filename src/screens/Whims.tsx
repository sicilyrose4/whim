import { useState } from 'react';
import { ChevronLeft, ChevronRight, Route as RouteIcon, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { isWhimReady, removeWhim } from '../lib/actions';
import { WhimDeck } from '../components/WhimDeck';
import type { Whim } from '../lib/types';
import './whims.css';

const PANEL_KEY = 'whim:working-panel';

function readPanelOpen() {
  try {
    return localStorage.getItem(PANEL_KEY) !== 'closed';
  } catch {
    return true;
  }
}

/** A whim reads as a question when it is one; topics stay plain (Figma: “can dogs…?” vs Financial literacy). */
const display = (text: string) => (text.trim().endsWith('?') ? `“${text.trim()}”` : text.trim());

export function Whims({ onCapture, onMakePath }: { onCapture: () => void; onMakePath: (w: Whim) => void }) {
  const { state, day, dispatch } = useApp();
  const [panelOpen, setPanelOpen] = useState(readPanelOpen);
  const working = state.whims.filter((w) => !isWhimReady(w.createdDay, day));
  const ready = state.whims.filter((w) => isWhimReady(w.createdDay, day));

  const togglePanel = () => {
    const next = !panelOpen;
    setPanelOpen(next);
    try {
      localStorage.setItem(PANEL_KEY, next ? 'open' : 'closed');
    } catch {
      /* the panel still toggles for this visit */
    }
  };

  return (
    <div className={`whims${panelOpen ? ' whims-panel-open' : ''}`}>
      <h1 className="visually-hidden">Whims</h1>

      {/* the entrance animation lives here, not on .whims: a transform would trap the fixed panel */}
      <div className="whims-main rise">
        {ready.length === 0 ? (
          <section className="whims-empty">
            <p className="whims-empty-h">
              {state.whims.length === 0 ? 'Nothing caught yet.' : 'Nothing has come back yet.'}
            </p>
            <p>
              {state.whims.length === 0
                ? 'Next time a question crosses your mind, catch it with + Whim. It comes back the next day with things to explore.'
                : 'Whims come back the day after you catch them, each with a few things to explore.'}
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

      {/* “Working on it…”: whims still drifting overnight. Closes to the right with the tab on its edge. */}
      <aside className="working" aria-labelledby="working-h" data-open={panelOpen}>
        <button
          className="working-tab"
          onClick={togglePanel}
          aria-expanded={panelOpen}
          aria-controls="working-body"
          aria-label={panelOpen ? 'Close Working on it' : 'Open Working on it'}
        >
          {panelOpen ? <ChevronRight size={20} aria-hidden="true" /> : <ChevronLeft size={20} aria-hidden="true" />}
        </button>
        <div id="working-body" className="working-body" hidden={!panelOpen}>
          <h2 id="working-h" className="working-h">Working on it…</h2>
          {working.length === 0 ? (
            <p className="working-none">Nothing drifting right now. New whims wait here overnight.</p>
          ) : (
            <ul className="working-list">
              {working.map((w) => (
                <li key={w.id} className="working-card">
                  <p className="working-text">{display(w.text)}</p>
                  <button
                    className="working-x"
                    onClick={() => dispatch({ type: 'update', fn: removeWhim(w.id) })}
                    aria-label={`Never mind: ${w.text}`}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
