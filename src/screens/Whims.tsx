import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import plusIcon from '../assets/whims/plus-cream.svg';
import refreshIcon from '../assets/whims/refresh.svg';
import trashIcon from '../assets/whims/trash.svg';
import { markOpened, removeWhim } from '../lib/actions';
import { ItemSheet } from '../components/ItemSheet';
import { searchWhim, useSearching } from '../lib/searching';
import { askConfirm } from '../lib/confirm';
import { Tile } from './Shelf';
import { PlantingInline } from './PlantingInline';
import type { ContentItem, Whim } from '../lib/types';
import './shelf.css';
import './whims.css';

/** Whims: questions you caught, each with the pieces Whim found for it as Saved-style tiles. */
export function Whims({ onCapture }: { onCapture: () => void }) {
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
  // whims on their first search grow a plant where their finds will go (Figma 336:277); a refresh just gets the spinner
  const [planting, setPlanting] = useState<ReadonlySet<string>>(new Set());
  const firstSearch = (w: Whim) => searching.has(w.id) && w.matchedItemIds.length === 0;
  useEffect(() => {
    const fresh = state.whims.filter((w) => firstSearch(w) && !planting.has(w.id)).map((w) => w.id);
    if (fresh.length) setPlanting((p) => new Set([...p, ...fresh]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, state.whims]);
  const endPlanting = (id: string) => {
    setPlanting((p) => new Set([...p].filter((x) => x !== id)));
    // its finds come up out of the ground where the plant was
    setGrown((g) => new Set([...g, id]));
    window.setTimeout(() => setGrown((g) => new Set([...g].filter((x) => x !== id))), 1600);
  };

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
      // How recent is already weighed by the search: newest first, older ones only when nothing newer answers
      .filter(Boolean) as ContentItem[];

  return (
    <div className="whims rise">
      <h1 className="visually-hidden">Whims</h1>
      {state.whims.length === 0 ? (
        // Figma 274:3291: nothing caught yet, so the button sits in the middle with the line under it
        <div className="whims-top is-empty">
          <button className="btn btn-primary whims-catch" onClick={onCapture}>
            Catch a whim <img src={plusIcon} width={15.5} height={15.5} alt="" />
          </button>
          <p className="whims-sub">A question crosses your mind? Catch it and Whim will find related content.</p>
        </div>
      ) : (
        <>
        {/* Figma 335:2: with whims caught, just the button at the top, then each whim */}
        <div className="whims-top">
          <button className="btn btn-primary whims-catch" onClick={onCapture}>
            Catch a whim <img src={plusIcon} width={15.5} height={15.5} alt="" />
          </button>
        </div>
        {state.whims.map((w) => {
          const pieces = piecesFor(w);
          return (
            <section key={w.id} className="whim" aria-labelledby={`whim-h-${w.id}`}>
              <div className="whim-top">
                <h2 id={`whim-h-${w.id}`} className="whim-h">{w.text}</h2>
                <div className="whim-tools">
                  <button
                    className={`whim-refresh${searching.has(w.id) ? ' is-spinning' : ''}`}
                    onClick={() => refresh(w)}
                    disabled={searching.has(w.id)}
                    aria-label={`Find different results for ${w.text}`}
                    title="Find different results"
                  >
                    <img src={refreshIcon} width={20} height={20} alt="" />
                  </button>
                  <button
                    className="whim-trash"
                    aria-label={`Let “${w.text}” go`}
                    title="Let it go"
                    onClick={async () => {
                      if (await askConfirm({ title: `Let “${w.text}” go?`, body: 'Its finds go with it. Anything you saved stays in Saved.', yes: 'Let it go' })) {
                        dispatch({ type: 'update', fn: removeWhim(w.id) });
                      }
                    }}
                  >
                    <img src={trashIcon} width={16.4} height={16.4} alt="" />
                  </button>
                </div>
              </div>
              {nothingNew === w.id && (
                <p className="whim-searched" role="status">Nothing new turned up, so these stay for now.</p>
              )}
              {w.searchedAs && <p className="whim-searched">Showing results for <em>{w.searchedAs}</em></p>}
              {planting.has(w.id) || firstSearch(w) ? (
                <PlantingInline busy={searching.has(w.id)} text={w.text} onDone={() => endPlanting(w.id)} />
              ) : searching.has(w.id) ? (
                // a plain loading ring in Whim's colours while the search runs
                <div className="whim-loading" role="status">
                  <span className="whim-spinner" aria-hidden="true" />
                  <span className="whim-loading-text">Refreshing results</span>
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
                  {w.matchedItemIds.some((id) => getItem(id))
                    ? 'You’ve been through everything found for this one.'
                    : 'Nothing good turned up for this one. Try ↻ to search again, or catch it in different words.'}
                </p>
              )}
            </section>
          );
        })}
        </>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
