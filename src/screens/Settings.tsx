import chevron from '../assets/brand/chevron.svg';
import { useState } from 'react';
import { useApp } from '../lib/state';
import { askConfirm } from '../lib/confirm';
import { InterestPicker } from '../components/Pickers';
import { FormatIcon, KIND_LABEL, type Kind } from '../components/FormatIcon';
import { ALL_FORMATS } from '../data/interests';
import type { Format, TimeBudget } from '../lib/types';
import './settings.css';

const KIND_FORMATS: Record<Kind, Format[]> = {
  video: ['video', 'documentary'],
  audio: ['podcast'],
  article: ['article', 'longread'],
  book: ['book'],
};

const TIMES: { id: TimeBudget | null; label: string }[] = [
  { id: null, label: 'Any length' },
  { id: '10', label: '10 min' },
  { id: '30', label: '30 min' },
  { id: '60', label: 'An hour' },
  { id: 'evening', label: 'An evening' },
];

const AGES: { id: number | null; label: string }[] = [
  { id: null, label: 'Any time' },
  { id: 10, label: 'Last 10 years' },
  { id: 5, label: 'Last 5 years' },
  { id: 2, label: 'Last 2 years' },
  { id: 1, label: 'This past year' },
];

/** Settings, from the ☰ menu: what you're curious about, and what your stack deals. */
export function Settings({ onBack }: { onBack: () => void }) {
  const { state, dispatch } = useApp();
  // a draft: nothing changes until Save changes
  const saved = { interests: state.interests, customInterests: state.customInterests, formats: state.formats, timeBudget: state.timeBudget, maxAge: state.maxAge ?? null };
  const [draft, setDraft] = useState(saved);
  const [justSaved, setJustSaved] = useState(false);
  const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  const dirty =
    !same(draft.interests, saved.interests) ||
    !same(draft.customInterests, saved.customInterests) ||
    !same(draft.formats, saved.formats) ||
    draft.timeBudget !== saved.timeBudget ||
    draft.maxAge !== saved.maxAge;
  const edit = (patch: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setJustSaved(false);
  };
  const save = () => {
    dispatch({ type: 'patch', patch: draft });
    setJustSaved(true);
  };
  const back = async () => {
    if (dirty && !(await askConfirm({ title: 'Leave without saving?', body: 'Your changes to Settings won’t be kept.', yes: 'Leave', no: 'Keep editing' }))) return;
    onBack();
  };

  const kinds = (Object.keys(KIND_FORMATS) as Kind[]).filter((k) => KIND_FORMATS[k].some((f) => draft.formats.includes(f)));
  const all = draft.formats.length === ALL_FORMATS.length;
  const setFormats = (formats: Format[]) => edit({ formats });
  // All, or just the kinds you pick; picking one from All means just that one
  const toggleKind = (k: Kind) => {
    if (all) return setFormats([...KIND_FORMATS[k]]);
    const next = kinds.includes(k) ? draft.formats.filter((f) => !KIND_FORMATS[k].includes(f)) : [...new Set([...draft.formats, ...KIND_FORMATS[k]])];
    setFormats(next.length ? next : [...ALL_FORMATS]); // never nothing at all
  };

  return (
    <div className="settings rise">
      <div className="settings-top">
        <button className="settings-back" onClick={back} aria-label="Back">
          <img src={chevron} width={7.33} height={12.83} alt="" />
        </button>
        <h1 className="settings-title">Settings</h1>
      </div>
      <p className="settings-sub">Saving reshuffles the pieces in your stack you haven’t seen yet.</p>

      <section className="settings-block" aria-labelledby="interests-h">
        <h2 id="interests-h" className="settings-h">Interests</h2>
        <InterestPicker
          interests={draft.interests}
          custom={draft.customInterests}
          idPrefix="set"
          onChange={(interests, customInterests) => {
            // keep at least one interest so the stack always has something to lean on
            if (interests.length + customInterests.length === 0) return;
            edit({ interests, customInterests });
          }}
        />
      </section>

      <section className="settings-block" aria-labelledby="formats-h">
        <h2 id="formats-h" className="settings-h">Formats, time &amp; age</h2>
        <fieldset className="settings-field">
          <legend className="settings-legend">Show me</legend>
          <div className="pill-row">
            <button className="pill" aria-pressed={all} onClick={() => setFormats([...ALL_FORMATS])}>
              All
            </button>
            {(Object.keys(KIND_FORMATS) as Kind[]).map((k) => (
              <button key={k} className="pill" aria-pressed={!all && kinds.includes(k)} onClick={() => toggleKind(k)}>
                <FormatIcon kind={k} className="pill-icon" />
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-field">
          <legend className="settings-legend">I usually have</legend>
          <div className="pill-row">
            {TIMES.map((t) => (
              <button
                key={t.label}
                className="pill"
                aria-pressed={draft.timeBudget === t.id}
                onClick={() => edit({ timeBudget: t.id })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-field">
          <legend className="settings-legend">How recent</legend>
          <div className="pill-row">
            {AGES.map((a) => (
              <button key={a.label} className="pill" aria-pressed={draft.maxAge === a.id} onClick={() => edit({ maxAge: a.id })}>
                {a.label}
              </button>
            ))}
          </div>
          <p className="settings-hint">For pieces with a known date. Older ones are left out of your stack, whims and paths.</p>
        </fieldset>
      </section>

      <div className="settings-save">
        <button className="btn btn-primary settings-save-btn" onClick={save} disabled={!dirty}>
          {justSaved && !dirty ? 'Saved' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}
