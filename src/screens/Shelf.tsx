import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened } from '../lib/actions';
import { ItemSheet } from '../components/ItemSheet';
import { FormatIcon, kindOf, toneOf, type Kind } from '../components/FormatIcon';
import arrowSmall from '../assets/brand/arrow-small.svg';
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

/** Saved (Figma 155:154): what you kept, as tiles, with what you've finished listed underneath. */
export function Shelf({ onGoToday }: { onGoToday: () => void }) {
  const { state, day, dispatch } = useApp();
  const [time, setTime] = useState<Time>('any');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const saved = useMemo(() => state.saved.map((s) => getItem(s.itemId)).filter(Boolean) as ContentItem[], [state.saved]);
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
      <h1 className="shelf-h">Saved</h1>

      <div className="shelf-filters">
        <label className="shelf-filter">
          <span className="shelf-filter-label">I have</span>
          <select className="shelf-select" value={time} onChange={(e) => setTime(e.target.value as Time)}>
            {TIMES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="shelf-filter">
          <span className="shelf-filter-label">Show me</span>
          <select className="shelf-select" value={kind} onChange={(e) => setKind(e.target.value as Kind | 'all')}>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </label>
      </div>

      {saved.length === 0 ? (
        <section className="shelf-empty">
          <p className="shelf-empty-h">Nothing saved yet.</p>
          <p className="muted">Tap the bookmark on anything in your stack and it waits here.</p>
          <button className="btn btn-ghost" onClick={onGoToday}>Go to my stack</button>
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
        <ul className="tiles" aria-label="Saved pieces">
          {shown.map((item, i) => (
            <li key={item.id} className="tiles-li" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <Tile item={item} onOpen={() => setOpenId(item.id)} onLink={() => openLink(item)} />
            </li>
          ))}
        </ul>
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

/** A Saved tile: tap it for the piece's page; the little ↗ opens the link straight away. */
export function Tile({ item, onOpen, onLink }: { item: ContentItem; onOpen: () => void; onLink?: () => void }) {
  return (
    <div className={`tile ${toneOf(item)}`}>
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
          <img src={arrowSmall} width={16.36} height={16.36} alt="" />
        </a>
      )}
      <div className="tile-text" aria-hidden="true">
        <p className="tile-title">{item.title}</p>
        <p className="tile-by">{item.creator}</p>
      </div>
    </div>
  );
}
