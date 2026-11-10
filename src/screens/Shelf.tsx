import { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { useApp } from '../lib/state';
import { getItem } from '../lib/library';
import { daysAgoLabel } from '../lib/actions';
import { metaLine } from '../lib/format';
import { fitsTime } from '../lib/generator/ContentGenerator';
import { FORMATS } from '../data/interests';
import { ItemSheet } from '../components/ItemSheet';
import type { ContentItem, Format, TimeBudget } from '../lib/types';
import './shelf.css';

type View = 'saved' | 'finished';

const TIMES: { id: TimeBudget | null; label: string }[] = [
  { id: null, label: 'Any length' },
  { id: '10', label: '10 min' },
  { id: '30', label: '30 min' },
  { id: '60', label: 'An hour' },
  { id: 'evening', label: 'An evening' },
];

export function Shelf({ onGoToday }: { onGoToday: () => void }) {
  const { state, day } = useApp();
  const [view, setView] = useState<View>('saved');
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

  const switchView = (v: View) => {
    setView(v);
    setFormat(null);
    setTime(null);
  };

  return (
    <div className="shelf rise">
      <header className="masthead shelf-head">
        <h1 className="masthead-h">Shelf</h1>
        <p className="masthead-sub">
          {view === 'saved'
            ? savedItems.length
              ? `${savedItems.length} ${savedItems.length === 1 ? 'thing' : 'things'} waiting for the right moment.`
              : 'Things you save for later will wait here.'
            : finishedItems.length
              ? `${finishedItems.length} finished${finishedThisMonth ? `, ${finishedThisMonth} in the last month` : ''}.`
              : 'What you finish, and anything you noted about it, lives here.'}
        </p>
      </header>

      <div className="shelf-bar">
        <div className="seg shelf-tabs" role="group" aria-label="Shelf view">
          <button className="seg-btn" aria-pressed={view === 'saved'} onClick={() => switchView('saved')}>
            Saved <span className="count">{savedItems.length}</span>
          </button>
          <button className="seg-btn" aria-pressed={view === 'finished'} onClick={() => switchView('finished')}>
            Finished <span className="count">{finishedItems.length}</span>
          </button>
        </div>

        {view === 'saved' && savedItems.length > 1 && (
          <button className="btn btn-primary pick-btn" onClick={pickOne} disabled={!filtered.length}>
            <Shuffle size={18} aria-hidden="true" /> Pick one for me
          </button>
        )}
      </div>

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
          <button className="btn btn-ghost" onClick={onGoToday}>Go to today’s hand</button>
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
