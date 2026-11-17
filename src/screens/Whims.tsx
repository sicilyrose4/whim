import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened, removeWhim } from '../lib/actions';
import { ItemSheet } from '../components/ItemSheet';
import { useSearching } from '../lib/searching';
import { askConfirm } from '../lib/confirm';
import { Tile } from './Shelf';
import type { ContentItem, Whim } from '../lib/types';
import './shelf.css';
import './whims.css';

/** Whims: questions you caught, each with the pieces Whim found for it as Saved-style tiles. */
export function Whims({ onCapture, onMakePath }: { onCapture: () => void; onMakePath: (w: Whim) => void }) {
  const { state, dispatch } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const searching = useSearching();

  const piecesFor = (w: Whim) =>
    w.matchedItemIds
      .filter((id) => !(w.actedItemIds ?? []).includes(id))
      .map(getItem)
      .filter(Boolean) as ContentItem[];

  return (
    <div className="whims rise">
      <h1 className="whims-h">Whims</h1>
      <p className="whims-sub">A question crosses your mind? Catch it and Whim finds a few free things about it.</p>
      <button className="btn btn-primary whims-catch" onClick={onCapture}>
        <Plus size={18} aria-hidden="true" /> Catch a whim
      </button>

      {state.whims.length === 0 ? (
        <p className="whims-empty">Nothing caught yet.</p>
      ) : (
        state.whims.map((w) => {
          const pieces = piecesFor(w);
          return (
            <section key={w.id} className="whim" aria-labelledby={`whim-h-${w.id}`}>
              <h2 id={`whim-h-${w.id}`} className="whim-h">{w.text}</h2>
              {w.searchedAs && <p className="whim-searched">Showing results for <em>{w.searchedAs}</em></p>}
              <div className="whim-actions">
                {w.pathStarted ? (
                  <span className="whim-note">Path started</span>
                ) : (
                  <button className="whim-btn" onClick={() => onMakePath(w)}>Make it a path</button>
                )}
                <button
                  className="whim-btn"
                  onClick={async () => {
                    if (await askConfirm({ title: `Let “${w.text}” go?`, body: 'Its finds go with it. Anything you saved stays in Saved.', yes: 'Let it go' })) {
                      dispatch({ type: 'update', fn: removeWhim(w.id) });
                    }
                  }}
                >
                  Let it go
                </button>
              </div>
              {searching.has(w.id) ? (
                <div className="whim-finding" role="status">
                  <p className="whim-finding-text">
                    Finding results<span className="whim-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
                  </p>
                  <ul className="tiles whim-tiles" aria-hidden="true">
                    {[0, 1].map((n) => (
                      <li key={n} className={`tiles-li whim-ghost${n ? ' is-sand' : ' is-sage'}`} />
                    ))}
                  </ul>
                </div>
              ) : pieces.length > 0 ? (
                <ul className="tiles whim-tiles" aria-label={`Found for “${w.text}”`}>
                  {pieces.map((item) => (
                    <li key={item.id} className="tiles-li">
                      <Tile
                        item={item}
                        onOpen={() => setOpenId(item.id)}
                        onLink={() => hasRealUrl(item) && dispatch({ type: 'update', fn: markOpened(item.id) })}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="whim-none">
                  {w.matchedItemIds.some((id) => getItem(id))
                    ? 'You’ve been through everything found for this one.'
                    : 'Still looking. A path can wander toward it through nearby ideas.'}
                </p>
              )}
            </section>
          );
        })
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
