import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

/** where the finds grow on a whim's page: left/right, alternating, the right side a little higher (the user's sketch) */
const SLOTS = [
  { side: 'left', top: 52 },
  { side: 'right', top: 0 },
  { side: 'left', top: 222 },
  { side: 'right', top: 170 },
] as const;
const TILE_H = 150;
/** the soil sits a stem's length under the lowest find, so a whim with two finds isn't mostly empty ground */
function groundFor(count: number) {
  const bottom = count ? Math.max(...SLOTS.slice(0, count).map((s) => s.top + TILE_H)) : 140;
  const soil = bottom + 56;
  return { soil, seed: soil + 8 };
}

function askedAgo(today: number, created: number) {
  const d = Math.max(0, today - created);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}

/** the stems: from the seed under the soil up to the inner edge of each find */
function Stems({ width, count, k }: { width: number; count: number; k: string }) {
  if (!width) return null;
  const { soil: SOIL_Y, seed: SEED_TOP } = groundFor(count);
  const cx = width / 2;
  const tileW = width / 2 - 26;
  return (
    <svg className="whim-stems" key={k} width={width} height={SEED_TOP + 4} aria-hidden="true">
      <path className="whim-soil-line" d={`M0 ${SOIL_Y} Q ${width / 4} ${SOIL_Y - 6} ${cx} ${SOIL_Y} T ${width} ${SOIL_Y}`} />
      {SLOTS.slice(0, count).map((s, i) => {
        const tx = s.side === 'left' ? tileW : width - tileW;
        const ty = s.top + TILE_H / 2;
        const lean = (tx - cx) * 0.25;
        return (
          <path
            key={i}
            className="whim-stem"
            pathLength={1}
            style={{ animationDelay: `${i * 140}ms` }}
            d={`M ${cx} ${SEED_TOP} C ${cx} ${(ty + SEED_TOP) / 2}, ${cx + lean} ${ty}, ${tx} ${ty}`}
          />
        );
      })}
    </svg>
  );
}

/** Whims: each whim is a seed with your words under it, and what Whim found grows up out of it on stems.
 *  Swipe sideways between whims; scroll down for the log of all of them. */
export function Whims({ onCapture }: { onCapture: () => void }) {
  const { state, day, dispatch } = useApp();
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

  // sideways pages, one per whim
  const pagerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [groveW, setGroveW] = useState(0);
  useLayoutEffect(() => {
    const el = pagerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setGroveW(el.clientWidth));
    ro.observe(el);
    setGroveW(el.clientWidth);
    return () => ro.disconnect();
  }, [state.whims.length > 0]);
  const onPagerScroll = () => {
    const el = pagerRef.current;
    if (el) setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  const goTo = (i: number) => {
    const el = pagerRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
        <>
          {state.whims.length > 1 && (
            <div className="whim-dots-nav" aria-hidden="true">
              {state.whims.map((w, i) => <span key={w.id} className={i === page ? 'is-on' : ''} />)}
            </div>
          )}
          <div className="whim-pager" ref={pagerRef} onScroll={onPagerScroll}>
            {state.whims.map((w) => {
              const pieces = piecesFor(w).slice(0, SLOTS.length);
              const busy = searching.has(w.id);
              return (
                <section key={w.id} className="whim-page" aria-labelledby={`whim-h-${w.id}`}>
                  {busy ? (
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
                  ) : (
                    <div className="whim-grove" style={{ height: groundFor(pieces.length).seed + 40 }}>
                      <Stems width={groveW} count={pieces.length} k={`${w.id}-${grown.has(w.id) ? 'g' : ''}-${pieces.length}`} />
                      {pieces.length > 0 ? (
                        <ul className={`whim-finds${grown.has(w.id) ? ' is-grown' : ''}`} aria-label={`Found for “${w.text}”`}>
                          {pieces.map((item, i) => (
                            <li
                              key={item.id}
                              className={`whim-find is-${SLOTS[i].side}`}
                              style={{ top: SLOTS[i].top, height: TILE_H, animationDelay: `${300 + i * 140}ms` }}
                            >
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
                      <img className="whim-grove-seed" src={seed} alt="" style={{ top: groundFor(pieces.length).seed }} />
                    </div>
                  )}
                  <h2 id={`whim-h-${w.id}`} className="whim-label">“{w.text}”</h2>
                  {w.searchedAs && <p className="whim-searched">Showing results for <em>{w.searchedAs}</em></p>}
                  {nothingNew === w.id && (
                    <p className="whim-searched" role="status">Nothing new turned up, so these stay for now.</p>
                  )}
                  <div className="whim-actions">
                    <button
                      className={`whim-btn whim-refresh${busy ? ' is-spinning' : ''}`}
                      onClick={() => refresh(w)}
                      disabled={busy}
                      aria-label={`Find different results for ${w.text}`}
                    >
                      <RotateCw size={16} strokeWidth={1.8} aria-hidden="true" /> Find more
                    </button>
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
                </section>
              );
            })}
          </div>

          <section className="whim-log" aria-labelledby="whim-log-h">
            <h2 id="whim-log-h" className="whim-log-h">All your whims</h2>
            <ul className="whim-log-list">
              {state.whims.map((w, i) => {
                const n = piecesFor(w).length;
                return (
                  <li key={w.id}>
                    <button className={`whim-log-row${i === page ? ' is-on' : ''}`} onClick={() => goTo(i)}>
                      <img src={seed} alt="" className="whim-log-seed" />
                      <span className="whim-log-text">{w.text}</span>
                      <span className="whim-log-meta">
                        {n === 1 ? '1 find' : `${n} finds`} · {askedAgo(day, w.createdDay)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
