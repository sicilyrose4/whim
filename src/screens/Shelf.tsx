import TINTS from '../data/tints.json';
import { useMemo, useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import plusIcon from '../assets/light/plus-sage.svg';
import openIcon from '../assets/saved/open.svg';
import emptyArt from '../assets/empty/saved-seeds.svg?raw';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened, pickUpAtUrl, pickUpUrl } from '../lib/actions';
import arrowSmall from '../assets/brand/arrow-small.svg';
import { ItemSheet } from '../components/ItemSheet';
import { Dropdown } from '../components/Dropdown';
import { FormatIcon, kindOf, toneOf, type Kind } from '../components/FormatIcon';
import type { ContentItem } from '../lib/types';
import './shelf.css';

type Time = 'any' | '10' | '20' | '30' | '60' | 'evening';

const TIMES: { id: Time; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: '10', label: '10 min' },
  { id: '20', label: '20 min' },
  { id: '30', label: '30 min' },
  { id: '60', label: '60 min' },
  { id: 'evening', label: 'An evening' },
];

const KINDS: { id: Kind | 'all'; label: string }[] = [
  { id: 'all', label: 'All content' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'article', label: 'Articles' },
  { id: 'book', label: 'Books' },
];

/** Does it fit the time you have? An evening is a few hours, or a sitting with a book. */
const fits = (item: ContentItem, t: Time) =>
  t === 'any' ? true : t === 'evening' ? item.minutes <= 240 || item.format === 'book' : item.format !== 'book' && item.minutes <= Number(t);

/** 2d, 5d, 1w… */
function ago(then: number, now: number) {
  const d = Math.max(0, now - then);
  if (d === 0) return 'today';
  if (d < 7) return `${d}d`;
  if (d < 30) return `${Math.floor(d / 7)}w`;
  return `${Math.floor(d / 30)}mo`;
}

/** Saved (Figma 250:2430, was 155:154): what you kept, as tiles, with what you've finished listed underneath. */
export function Shelf({ onSaveLink }: { onSaveLink: () => void }) {
  const { state, day, dispatch } = useApp();
  const [time, setTime] = useState<Time>('any');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const saved = useMemo(() => state.saved.filter((s) => !s.started).map((s) => getItem(s.itemId)).filter(Boolean) as ContentItem[], [state.saved]);
  // started but not finished: their own row above everything else
  const inProgress = useMemo(() => state.saved.filter((s) => s.started).map((s) => getItem(s.itemId)).filter(Boolean) as ContentItem[], [state.saved]);
  const finished = useMemo(
    () =>
      state.finished
        .map((f) => ({ entry: f, item: getItem(f.itemId) }))
        .filter((x): x is { entry: typeof x.entry; item: ContentItem } => !!x.item),
    [state.finished],
  );
  const shown = saved.filter((i) => fits(i, time) && (kind === 'all' || kindOf(i) === kind));

  const openLink = (item: ContentItem) => {
    if (!state.finished.some((f) => f.itemId === item.id)) dispatch({ type: 'update', fn: markOpened(item.id) });
  };

  return (
    <div className="shelf rise">
      <div className="shelf-top">
        <h1 className="shelf-h">Saved</h1>
        <button className="shelf-add" onClick={onSaveLink}>
          <img src={plusIcon} width={16} height={16} alt="" /> Save a link
        </button>
      </div>

      <div className="shelf-filters">
        <Dropdown label="I have" value={time} options={TIMES} onChange={setTime} />
        <Dropdown label="Show me" value={kind} options={KINDS} onChange={setKind} />
      </div>

      {inProgress.length > 0 && (
        <section className="shelf-progress" aria-labelledby="progress-h">
          <h2 id="progress-h" className="done-h">In progress</h2>
          <ul className="tiles" aria-label="In progress">
            {inProgress.map((item) => (
              <li key={item.id} className="tiles-li">
                <Tile item={item} flat stopAt={state.saved.find((s) => s.itemId === item.id)?.stopAt} onOpen={() => setOpenId(item.id)} onLink={() => openLink(item)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {saved.length === 0 && inProgress.length > 0 ? null : saved.length === 0 ? (
        <section className="shelf-empty is-none">
          <div className="shelf-empty-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: emptyArt }} />
          <p className="shelf-empty-h">You haven’t saved<br />any content yet.</p>
          <p className="shelf-empty-p">When you save something from your<br />stack or whims, it’ll show up here.</p>
        </section>
      ) : shown.length === 0 ? (
        <section className="shelf-empty">
          <p className="shelf-empty-h">Nothing saved fits that.</p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setTime('any');
              setKind('all');
            }}
          >
            Show everything
          </button>
        </section>
      ) : (
        <section className="shelf-progress" aria-labelledby={inProgress.length > 0 ? 'unstarted-h' : undefined}>
          {inProgress.length > 0 && <h2 id="unstarted-h" className="done-h">Not started</h2>}
          <ul className="tiles" aria-label="Saved pieces">
            {shown.map((item, i) => (
              <li key={item.id} className="tiles-li" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <Tile item={item} flat onOpen={() => setOpenId(item.id)} onLink={() => openLink(item)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {finished.length > 0 && (
        <section className="done" aria-labelledby="done-h">
          <h2 id="done-h" className="done-h">Finished</h2>
          <ul className="done-list">
            {finished.map(({ item, entry }) => (
              <li key={item.id}>
                <button className="done-row" onClick={() => setOpenId(item.id)}>
                  <Check className="done-check" size={16} strokeWidth={2.4} aria-hidden="true" />
                  <FormatIcon item={item} className="done-icon" />
                  <span className="done-title">
                    {item.title}
                    <span className="done-by"> · {item.creator}</span>
                  </span>
                  <span className="done-when">
                    <span className="visually-hidden">finished </span>
                    {ago(entry.day, day)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/** the tile's colour: its picture's main hue at the pale tone of Figma's tiles (250:2430: sage #D8DAC1,
 *  lilac #DDCBDE); a piece with no colourful picture keeps Figma's grey #D6D6D6 */
function tintOf(item: ContentItem): { bg: string; ink: string } {
  const grey = { bg: '#d6d6d6', ink: '#7c7c7c' };
  const hex = (TINTS as Record<string, string>)[item.id] ?? item.pictureAccent;
  const m = hex && /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return grey;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d < 0.04) return grey;
  const h = Math.round((max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60);
  // the ↗ is the same hue as the tile, much darker
  return { bg: `hsl(${h} 26% 81%)`, ink: `hsl(${h} 24% 47%)` };
}

/** A Saved tile: tap it for the piece's page; the little ↗ opens the link straight away. */
export function Tile({ item, onOpen, onLink, flat = false, stopAt }: { item: ContentItem; onOpen: () => void; onLink?: () => void; flat?: boolean; stopAt?: string }) {
  return (
    <div className={`tile ${flat ? 'is-flat' : toneOf(item)}`} style={flat ? (() => { const t = tintOf(item); return { background: t.bg, '--tile-ink': t.ink } as CSSProperties; })() : undefined}>
      <button className="tile-main" onClick={onOpen} aria-label={`${item.title}, ${item.creator}`} />
      <div className="tile-top" aria-hidden="true">
        <FormatIcon item={item} />
      </div>
      {hasRealUrl(item) && (
        <a
          className="tile-link"
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onLink}
          aria-label={`Open ${item.title} (new tab)`}
        >
          {flat ? (
            <span className="tile-arrow" style={{ WebkitMaskImage: `url("${openIcon}")`, maskImage: `url("${openIcon}")` }} />
          ) : (
            <img src={arrowSmall} width={16.36} height={16.36} alt="" />
          )}
        </a>
      )}
      <div className="tile-text" aria-hidden="true">
        <p className="tile-title">{item.title}</p>
        <p className="tile-by">{item.creator}</p>
      </div>
      {stopAt && (() => {
        const timed = kindOf(item) === 'video' || kindOf(item) === 'audio';
        const at = timed ? pickUpAtUrl(item.url, stopAt) : { url: pickUpUrl(item.url, stopAt), jumps: true };
        return (
          <>
            {timed ? (
              <p className="tile-stop is-time">Stopped at {stopAt.trim()}</p>
            ) : (
              <p className="tile-stop" aria-label={`You stopped at: ${stopAt}`}>…{stopAt}</p>
            )}
            {hasRealUrl(item) && at.jumps && (
              <a className="tile-pick" href={at.url} target="_blank" rel="noopener noreferrer" onClick={onLink}>
                {timed ? `Pick up at ${stopAt.trim()}` : 'Pick up here'} <img src={openIcon} width={8.15} height={8.15} alt="" />
              </a>
            )}
          </>
        );
      })()}
    </div>
  );
}

