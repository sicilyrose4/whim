import chevron from '../assets/brand/chevron.svg';
import chevronDown from '../assets/brand/chevron-down.svg';
import { useState } from 'react';
import { useApp } from '../lib/state';
import { askConfirm } from '../lib/confirm';
import { InterestPicker } from '../components/Pickers';
import { FormatIcon, KIND_LABEL, type Kind } from '../components/FormatIcon';
import { ALL_FORMATS } from '../data/interests';
import { SOURCES } from '../data/sources';
import type { Format, TimeBudget } from '../lib/types';
import '../components/profile.css';
import './settings.css';

const KIND_FORMATS: Record<Kind, Format[]> = {
  video: ['video', 'documentary'],
  audio: ['podcast'],
  article: ['article', 'longread'],
  book: ['book'],
};

/** the I usually have slider, shortest on the left */
const TIMES: { id: TimeBudget | null; label: string; short: string }[] = [
  { id: '10', label: '10 minutes', short: '10 min' },
  { id: '30', label: '30 minutes', short: '30 min' },
  { id: '60', label: 'An hour', short: 'Hour' },
  { id: 'evening', label: 'An evening', short: 'Evening' },
  { id: null, label: 'Any length', short: 'Any' },
];
const timeStop = (v: TimeBudget | null | undefined) => {
  const k = TIMES.findIndex((t) => t.id === (v ?? null));
  return k < 0 ? TIMES.length - 1 : k;
};

/** the How recent slider, newest on the left */
const AGES: { id: number | null; label: string; short: string }[] = [
  { id: 7 / 365, label: 'The past week', short: 'Week' },
  { id: 1 / 12, label: 'The past month', short: 'Month' },
  { id: 1, label: 'The past year', short: 'Year' },
  { id: 2, label: 'The past 2 years', short: '2 years' },
  { id: null, label: 'Any time', short: 'Any' },
];
const ageStop = (v: number | null | undefined) => {
  const k = AGES.findIndex((a) => a.id === (v ?? null));
  return k < 0 ? AGES.length - 1 : k;
};

/** Settings, from the ☰ menu: what you're curious about, and what your stack deals. */
export function Settings({ onBack, inMenu }: { onBack: () => void; inMenu?: boolean }) {
  const { state, dispatch } = useApp();
  // a draft: nothing changes until Save changes
  const saved = {
    interests: state.interests,
    customInterests: state.customInterests,
    formats: state.formats,
    timeBudget: state.timeBudget,
    maxAge: state.maxAge ?? null,
    blockedSources: state.blockedSources ?? [],
  };
  const [draft, setDraft] = useState(saved);
  const [justSaved, setJustSaved] = useState(false);
  const [interestsOpen, setInterestsOpen] = useState(true);
  const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  const dirty =
    !same(draft.interests, saved.interests) ||
    !same(draft.customInterests, saved.customInterests) ||
    !same(draft.formats, saved.formats) ||
    draft.timeBudget !== saved.timeBudget ||
    draft.maxAge !== saved.maxAge ||
    !same(draft.blockedSources, saved.blockedSources);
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
    <div className={`settings${inMenu ? '' : ' rise'}`}>
      <div className="settings-top">
        <button className="settings-back" onClick={back} aria-label="Back">
          <img src={chevron} width={7.33} height={12.83} alt="" />
        </button>
        <h1 className="settings-title">Settings</h1>
      </div>
      <p className="settings-sub">Saving reshuffles the pieces in your stack you haven’t seen yet.</p>

      <section className="settings-block" aria-labelledby="interests-h">
        <h2 id="interests-h" className="settings-h">
          <button
            type="button"
            className="settings-collapse"
            aria-expanded={interestsOpen}
            aria-controls="interests-body"
            onClick={() => setInterestsOpen((o) => !o)}
          >
            Interests
            <img src={chevronDown} className="settings-collapse-chevron" alt="" />
          </button>
        </h2>
        <div id="interests-body" className={`settings-collapsible${interestsOpen ? '' : ' is-closed'}`} {...(interestsOpen ? {} : { inert: '' })}>
          <div className="settings-collapsible-inner">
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
          </div>
        </div>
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
          <legend className="settings-legend">
            I usually have <span className="settings-value">{TIMES[timeStop(draft.timeBudget)].label}</span>
          </legend>
          <input
            className="age-slider"
            type="range"
            min={0}
            max={TIMES.length - 1}
            step={1}
            value={timeStop(draft.timeBudget)}
            onChange={(e) => edit({ timeBudget: TIMES[Number(e.target.value)].id })}
            aria-valuetext={TIMES[timeStop(draft.timeBudget)].label}
            aria-label="I usually have"
            style={{ '--fill': `${(timeStop(draft.timeBudget) / (TIMES.length - 1)) * 100}%` } as React.CSSProperties}
          />
          <div className="age-ticks" aria-hidden="true">
            {TIMES.map((t) => (
              <span key={t.short}>{t.short}</span>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-field">
          <legend className="settings-legend">
            How recent <span className="settings-value">{AGES[ageStop(draft.maxAge)].label}</span>
          </legend>
          <input
            className="age-slider"
            type="range"
            min={0}
            max={AGES.length - 1}
            step={1}
            value={ageStop(draft.maxAge)}
            onChange={(e) => edit({ maxAge: AGES[Number(e.target.value)].id })}
            aria-valuetext={AGES[ageStop(draft.maxAge)].label}
            aria-label="How recent"
            style={{ '--fill': `${(ageStop(draft.maxAge) / (AGES.length - 1)) * 100}%` } as React.CSSProperties}
          />
          <div className="age-ticks" aria-hidden="true">
            {AGES.map((a) => (
              <span key={a.short}>{a.short}</span>
            ))}
          </div>
          <p className="settings-hint">For pieces with a known date. Older ones are left out of your stack, whims and paths.</p>
        </fieldset>
      </section>

      <section className="settings-block" aria-labelledby="sources-h">
        <h2 id="sources-h" className="settings-h">Sources</h2>
        <p className="settings-hint settings-hint-top">Turn off anywhere you’d rather Whim didn’t pull from.</p>
        <ul className="source-list">
          {SOURCES.map((src) => {
            const on = !draft.blockedSources.includes(src.id);
            return (
              <li key={src.id}>
                <label className="source-row">
                  <span className="source-text">
                    <span className="source-label">{src.label}</span>
                    <span className="source-detail">{src.detail}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    className="switch"
                    checked={on}
                    onChange={() =>
                      edit({ blockedSources: on ? [...draft.blockedSources, src.id] : draft.blockedSources.filter((x) => x !== src.id) })
                    }
                  />
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="settings-save">
        <button className="btn btn-primary settings-save-btn" onClick={save} disabled={!dirty}>
          {justSaved && !dirty ? 'Saved' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}
