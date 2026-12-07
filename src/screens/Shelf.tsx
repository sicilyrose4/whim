import { useMemo, useState, type ComponentProps } from 'react';
import { Check } from 'lucide-react';
import { ShaderFill } from '@figma/expressive-components';
import * as stillClouds from '../lib/custom-effects/botanicalCloudsStill';
import plusIcon from '../assets/saved/plus.svg';
import openIcon from '../assets/saved/open.svg';
import { useApp } from '../lib/state';
import { getItem, hasRealUrl } from '../lib/library';
import { markOpened } from '../lib/actions';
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
export function Shelf({ onGoToday, onSaveLink }: { onGoToday: () => void; onSaveLink: () => void }) {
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

      {saved.length === 0 && inProgress.length > 0 ? null : saved.length === 0 ? (
        <section className="shelf-empty">
          <p className="shelf-empty-h">Nothing saved yet.</p>
          <p className="muted">Tap the bookmark on anything in your stack, or save a link from anywhere, and it waits here.</p>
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
              <Tile item={item} clouds onOpen={() => setOpenId(item.id)} onLink={() => openLink(item)} />
            </li>
          ))}
        </ul>
      )}

      {inProgress.length > 0 && (
        <section className="shelf-progress" aria-labelledby="progress-h">
          <h2 id="progress-h" className="done-h">In progress</h2>
          <ul className="tiles" aria-label="In progress">
            {inProgress.map((item) => (
              <li key={item.id} className="tiles-li">
                <Tile item={item} clouds onOpen={() => setOpenId(item.id)} onLink={() => openLink(item)} />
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

/** A Saved tile: tap it for the piece's page; the little ↗ opens the link straight away. */
export function Tile({ item, onOpen, onLink, clouds = false }: { item: ContentItem; onOpen: () => void; onLink?: () => void; clouds?: boolean }) {
  return (
    <div className={`tile ${clouds ? 'is-clouds' : toneOf(item)}`}>
      {clouds && (
        <div className="tile-clouds" data-palette={paletteOf(item.id)}>
          <ShaderFill shader={tileShaders[paletteOf(item.id)]} />
        </div>
      )}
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
          <img src={clouds ? openIcon : arrowSmall} width={clouds ? 8.15 : 16.36} height={clouds ? 8.15 : 16.36} alt="" />
        </a>
      )}
      <div className="tile-text" aria-hidden="true">
        <p className="tile-title">{item.title}</p>
        <p className="tile-by">{item.creator}</p>
      </div>
    </div>
  );
}

// The Saved tiles' colour clouds (Figma 250:2430): three palettes from the design, each piece keeps the same one
type Shader = ComponentProps<typeof ShaderFill>['shader'];
const c = (r: number, g: number, b: number) => ({ r, g, b, a: 1 });
const PALETTES = [
  { sage: c(0.6745098233222961, 0.7372549176216125, 0.6078431606292725), paleLime: c(0.9014399647712708, 0.968017578125, 0.7017073035240173), leafGreen: c(0.511206328868866, 0.6744478940963745, 0.5139270424842834), softAqua: c(0.6297814846038818, 0.8196364045143127, 0.8133079409599304) },
  { sage: c(0.8942495584487915, 0.7908250689506531, 0.5064077973365784), paleLime: c(0.9014399647712708, 0.968017578125, 0.7017073035240173), leafGreen: c(0.5329718589782715, 0.6744478940963745, 0.511206328868866), softAqua: c(0.5059768557548523, 0.8868126273155212, 0.8741182088851929) },
  { sage: c(0.5785132646560669, 0.47169214487075806, 0.848707914352417), paleLime: c(0.44591888785362244, 0.6263325214385986, 0.83251953125), leafGreen: c(0.9212928414344788, 0.9422813653945923, 1), softAqua: c(0.9242600798606873, 0.6314018368721008, 0.9242600798606873) },
];
const tileShaders = PALETTES.map(
  (p): Shader => ({
    setup: stillClouds.setup,
    render: stillClouds.render,
    params: { ...p, grainAmount: 0.38999998569488525, cloudScale: 0.8899999856948853, blendSoftness: 0.7699999809265137, cloudDistortion: 0.6399999856948853 },
    manifest: stillClouds.manifest,
  }),
);
function paletteOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) % tileShaders.length;
}
