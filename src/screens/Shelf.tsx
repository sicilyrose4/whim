import { useEffect, useMemo, useState } from 'react';
import { Settings, Shuffle } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem } from '../lib/library';
import { daysAgoLabel } from '../lib/actions';
import { metaLine } from '../lib/format';
import { fitsTime } from '../lib/generator/ContentGenerator';
import { FORMATS } from '../data/interests';
import { ItemSheet } from '../components/ItemSheet';
import type { ContentItem, Format, TimeBudget } from '../lib/types';
import type { Route } from '../components/Shell';
import './shelf.css';

type View = 'saved' | 'finished';

const TIMES: { id: TimeBudget | null; label: string }[] = [
  { id: null, label: 'Any length' },
  { id: '10', label: '10 min' },
  { id: '30', label: '30 min' },
  { id: '60', label: 'An hour' },
  { id: 'evening', label: 'An evening' },
];

/** Shelf (saved for later) and History (finished) share this screen. */
export function Shelf({ view, onGoToday, onNavigate }: { view: View; onGoToday: () => void; onNavigate: (r: Route) => void }) {
  const { state, day } = useApp();
  const [format, setFormat] = useState<Format | null>(null);
  const [time, setTime] = useState<TimeBudget | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pickNote, setPickNote] = useState('');

  const savedItems = useMemo(
    () =>
      state.saved
        .map((s) => ({ entry: s, item: getItem(s.itemId) }))
        .filter((x): x is { entry: typeof x.entry; item: ContentItem } => !!x.item),
    [state.saved],
  );
  const finishedItems = useMemo(
    () =>
      state.finished
        .map((f) => ({ entry: f, item: getItem(f.itemId) }))
        .filter((x): x is { entry: typeof x.entry; item: ContentItem } => !!x.item),
    [state.finished],
  );

  const source = view === 'saved' ? savedItems : finishedItems;
  const formatsPresent = FORMATS.filter((f) => source.some((x) => x.item.format === f.id));
  const filtered = source.filter(
    (x) => (!format || x.item.format === format) && fitsTime(x.item, time),
  );

  const finishedThisMonth = state.finished.filter((f) => day - f.day < 30).length;

  const pickOne = () => {
    const pool = filtered.filter((x) => x.item.id !== openId);
    if (!pool.length) return;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    setPickNote(`Whim picked “${choice.item.title}”.`);
    setOpenId(choice.item.id);
  };

  // a fresh set of filters for each screen
  useEffect(() => {
    setFormat(null);
    setTime(null);
  }, [view]);

  return (
    <div className="shelf rise">
      <header className="masthead shelf-head">
        <div className="shelf-top">
          {/* Saved and finished share the Shelf tab; Settings lives here too */}
          <div className="seg shelf-switch" role="group" aria-label="Show">
            <button className="seg-btn" aria-pressed={view === 'saved'} onClick={() => onNavigate('shelf')}>Saved</button>
            <button className="seg-btn" aria-pressed={view === 'finished'} onClick={() => onNavigate('history')}>History</button>
          </div>
          <button className="icon-btn shelf-settings" aria-label="Settings" onClick={() => onNavigate('settings')}>
            <Settings size={20} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
        <h1 className="masthead-h">{view === 'saved' ? 'Shelf' : 'History'}</h1>
        {view === 'finished' && (
          <p className="masthead-sub">
            Review content you’ve completed.
            {finishedItems.length > 0 && finishedThisMonth > 0 && ` ${finishedThisMonth} in the last month.`}
          </p>
        )}
      </header>

      {source.length > 0 && (
        <div className="shelf-filters">
          <fieldset className="control-group">
            <legend className="control-legend">Format</legend>
            <div className="pill-row pill-row-compact">
              <button className="pill pill-s" aria-pressed={!format} onClick={() => setFormat(null)}>
                All
              </button>
              {formatsPresent.map((f) => (
                <button
                  key={f.id}
                  className="pill pill-s"
                  aria-pressed={format === f.id}
                  onClick={() => setFormat(format === f.id ? null : f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="shelf-filter-row">
            <fieldset className="control-group">
              <legend className="control-legend">I have…</legend>
              <div className="seg">
                {TIMES.map((t) => (
                  <button key={t.label} className="seg-btn" aria-pressed={time === t.id} onClick={() => setTime(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
            </fieldset>
            {view === 'saved' && savedItems.length > 1 && (
              <button className="btn btn-primary pick-btn" onClick={pickOne} disabled={!filtered.length}>
                <Shuffle size={18} aria-hidden="true" /> Pick one for me
              </button>
            )}
          </div>
        </div>
      )}

      {source.length === 0 ? (
        <section className="shelf-empty">
          <p className="shelf-empty-h">{view === 'saved' ? 'Nothing saved yet.' : 'Nothing finished yet.'}</p>
          <p className="muted">
            {view === 'saved'
              ? 'Tap “Save for later” on any card in today’s hand and it will wait here.'
              : 'When you come back from something you opened, tell Whim you finished it.'}
          </p>
          <button className="btn btn-ghost" onClick={onGoToday}>Go to My stack</button>
        </section>
      ) : filtered.length === 0 ? (
        <section className="shelf-empty">
          <p className="shelf-empty-h">Nothing fits that combination.</p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setFormat(null);
              setTime(null);
            }}
          >
            Clear filters
          </button>
        </section>
      ) : (
        <ul className="shelf-grid" aria-label={view === 'saved' ? 'Saved items' : 'Finished items'}>
          {filtered.map(({ item, entry }, i) => (
            <li key={item.id} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }} className="shelf-li">
              <button className={`shelf-card fmt-${item.format}`} onClick={() => setOpenId(item.id)}>
                <span className="meta card-meta">{metaLine(item)}</span>
                <span className="shelf-title">{item.title}</span>
                <span className="shelf-by">{item.creator}</span>
                {'note' in entry && entry.note && <span className="shelf-note">“{entry.note}”</span>}
                <span className="meta shelf-when">
                  {'savedDay' in entry
                    ? daysAgoLabel('Saved', entry.savedDay, day)
                    : daysAgoLabel('Finished', entry.day, day)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="visually-hidden" aria-live="polite">{pickNote}</p>
      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
