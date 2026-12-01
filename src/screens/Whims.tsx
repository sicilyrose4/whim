import { useEffect, useRef, useState } from 'react';
import { Plus, RotateCw } from 'lucide-react';
import seed from '../assets/brand/seed.svg';
import sprout from '../assets/brand/sprout.svg';
import { useApp } from '../lib/state';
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
  // whims whose search just finished: their results grow up out of the ground
  const [grown, setGrown] = useState<ReadonlySet<string>>(new Set());
  const wasSearching = useRef<ReadonlySet<string>>(searching);
  useEffect(() => {
    const done = [...wasSearching.current].filter((id) => !searching.has(id));
    wasSearching.current = searching;
    if (!done.length) return;
    setGrown((g) => new Set([...g, ...done]));
    const t = window.setTimeout(() => setGrown((g) => new Set([...g].filter((id) => !done.includes(id)))), 1600);
    return () => window.clearTimeout(t);
  }, [searching]);
  // after a refresh that found nothing new, say so for a moment (the pieces you had stay)
  const [nothingNew, setNothingNew] = useState<string | null>(null);

  const refresh = async (w: Whim) => {
    setNothingNew(null);
    const found = await searchWhim(w.id, w.searchedAs ?? w.text, state, dispatch, 3200, w.matchedItemIds.filter((id) => getItem(id)));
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
                // the whim goes out, floats up, drops into the ground where its results will be, and grows while Whim looks
                <div className="whim-finding" role="status">
                  <p className="whim-finding-text">
                    <span className="whim-says">
                      <span className="whim-say is-planting">Planting it</span>
                      <span className="whim-say is-growing">Growing</span>
                    </span>
                    <span className="whim-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
                  </p>
                  <div className="whim-plot" aria-hidden="true">
                    <img className="whim-seed" src={seed} alt="" />
                    <span className="whim-shoot">
                      <img className="whim-shoot-stem" src={sprout} alt="" />
                      <img className="whim-shoot-leaf is-left" src={sprout} alt="" />
                      <img className="whim-shoot-leaf is-right" src={sprout} alt="" />
                    </span>
                    <span className="whim-soil" />
                  </div>
                </div>
              ) : pieces.length > 0 ? (
                <ul className={`tiles whim-tiles${grown.has(w.id) ? ' is-grown' : ''}`} aria-label={`Found for “${w.text}”`}>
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
