import { useState } from 'react';
import { Bean, Leaf, Plus, RotateCw, Sprout, TreeDeciduous } from 'lucide-react';
import { currentDay, useApp } from '../lib/state';
import { fitsAge, getItem, hasRealUrl } from '../lib/library';
import { markOpened, removeWhim } from '../lib/actions';
import { ItemSheet } from '../components/ItemSheet';
import { searchWhim, useSearching } from '../lib/searching';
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
  // after a refresh that found nothing new, say so for a moment (the pieces you had stay)
  const [nothingNew, setNothingNew] = useState<string | null>(null);

  const refresh = async (w: Whim) => {
    setNothingNew(null);
    const found = await searchWhim(w.id, w.searchedAs ?? w.text, state, dispatch, 1200, w.matchedItemIds.filter((id) => getItem(id)));
    if (!found) {
      setNothingNew(w.id);
      window.setTimeout(() => setNothingNew((x) => (x === w.id ? null : x)), 4000);
    }
  };

  const piecesFor = (w: Whim) =>
    w.matchedItemIds
      .filter((id) => !(w.actedItemIds ?? []).includes(id))
      .map(getItem)
      // older than the "How recent" setting allows: hidden (refresh finds newer ones)
      .filter((i) => i && fitsAge(i, state.maxAge)) as ContentItem[];

  // a whim grows: planted when you catch it, sprouts when Whim finds things, grows as you read them
  const stageOf = (w: Whim, found: number) => {
    const all = [...w.matchedItemIds, ...(w.actedItemIds ?? [])];
    const read = state.finished.filter((f) => all.includes(f.itemId)).length;
    if (w.pathStarted) return { key: 'rooted', Icon: TreeDeciduous, label: 'Rooted · grew into a path' };
    if (read) return { key: 'growing', Icon: Leaf, label: `Growing · ${read} read` };
    if (found) return { key: 'sprouted', Icon: Sprout, label: `Sprouted · ${found} found` };
    const ago = currentDay(state) - w.createdDay;
    return { key: 'planted', Icon: Bean, label: `Planted ${ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`}` };
  };

  return (
    <div className="whims rise">
      <h1 className="whims-h">Whims</h1>
      <p className="whims-sub">A question crosses your mind? Catch it and Whim will find related content.</p>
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
              <div className="whim-top">
                <h2 id={`whim-h-${w.id}`} className="whim-h">{w.text}</h2>
                <button
                  className={`whim-refresh${searching.has(w.id) ? ' is-spinning' : ''}`}
                  onClick={() => refresh(w)}
                  disabled={searching.has(w.id)}
                  aria-label={`Find different results for ${w.text}`}
                  title="Find different results"
                >
                  <RotateCw size={20} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
              {(() => {
                const st = stageOf(w, searching.has(w.id) ? 0 : pieces.length);
                return (
                  <p className={`whim-stage is-${st.key}`}>
                    <st.Icon size={14} strokeWidth={2} aria-hidden="true" /> {st.label}
                  </p>
                );
              })()}
              {nothingNew === w.id && (
                <p className="whim-searched" role="status">Nothing new turned up, so these stay for now.</p>
              )}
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
                    Sprouting<span className="whim-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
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
                  {state.maxAge && w.matchedItemIds.some((id) => getItem(id) && !fitsAge(getItem(id)!, state.maxAge))
                    ? 'What was found is older than your How recent setting. Refresh to look for newer pieces.'
                    : w.matchedItemIds.some((id) => getItem(id))
                    ? 'You’ve been through everything found for this one.'
                    : 'Nothing good turned up for this one. Try ↻ to search again, or catch it in different words.'}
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
