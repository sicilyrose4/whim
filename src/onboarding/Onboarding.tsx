import { useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { ALL_FORMATS, FORMATS, INTEREST_GROUPS, INTERESTS } from '../data/interests';
import { ACCENTS, THEMES } from '../lib/themes';
import type { Format } from '../lib/types';
import { Wordmark } from '../components/Wordmark';
import './onboarding.css';

type Step = 0 | 1 | 2 | 3;

const DRIFTING_CURIOSITIES = [
  'why do cats purr?',
  'who invented the sidewalk?',
  'how do octopuses think?',
  'what makes a song catchy?',
  'why is the sky dark at night?',
  'how did Rome get its water?',
  'what is a typeface, really?',
  'do trees talk to each other?',
];

/** Edge positions that keep the drifting questions clear of the centered text. */
const DRIFT_SPOTS: [string, string][] = [
  ['5%', '9%'],
  ['62%', '6%'],
  ['3%', '30%'],
  ['72%', '24%'],
  ['6%', '78%'],
  ['66%', '82%'],
  ['30%', '92%'],
  ['76%', '58%'],
];

export function Onboarding() {
  const { state, dispatch } = useApp();
  const [step, setStep] = useState<Step>(0);
  const [interests, setInterests] = useState<string[]>(state.interests);
  const [custom, setCustom] = useState<string[]>(state.customInterests);
  const [formats, setFormats] = useState<Format[]>(state.formats);
  const [otherText, setOtherText] = useState('');

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const addCustom = (e: FormEvent) => {
    e.preventDefault();
    const parts = otherText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !custom.some((c) => c.toLowerCase() === s.toLowerCase()));
    if (parts.length) setCustom([...custom, ...parts]);
    setOtherText('');
  };

  const allFormats = formats.length === ALL_FORMATS.length;
  const interestCount = interests.length + custom.length;

  const finish = () =>
    dispatch({
      type: 'completeOnboarding',
      patch: { interests, customInterests: custom, formats, theme: state.theme, accent: state.accent },
    });

  if (step === 0) {
    return (
      <main className="ob ob-welcome">
        <div className="haze" aria-hidden="true" />
        <div className="drift-field" aria-hidden="true">
          {DRIFTING_CURIOSITIES.map((q, i) => (
            <span
              key={q}
              className="drift-word"
              style={{
                ['--i' as string]: i,
                left: DRIFT_SPOTS[i][0],
                top: DRIFT_SPOTS[i][1],
              }}
            >
              {q}
            </span>
          ))}
        </div>
        <div className="ob-welcome-inner rise">
          <Wordmark size="xl" />
          <h1 className="ob-tagline">Follow a passing curiosity.</h1>
          <p className="ob-lede">
            A small, finite hand of things worth your time each day: articles, podcasts, films and
            books chosen around what you’re curious about. When it’s done, it’s done.
          </p>
          <button className="btn btn-primary ob-begin" onClick={() => setStep(1)}>
            Begin
          </button>
          <p className="meta ob-welcome-meta">Three quick questions · about a minute</p>
        </div>
      </main>
    );
  }

  return (
    <main className="ob">
      <div className="haze" aria-hidden="true" />
      <header className="ob-top">
        <button
          className="ob-back"
          onClick={() => setStep((s) => (s - 1) as Step)}
          aria-label="Back"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <Wordmark size="s" />
        <p className="meta ob-progress" aria-live="polite">
          <span className="visually-hidden">Step </span>
          {step} <span aria-hidden="true">/</span>
          <span className="visually-hidden"> of </span> 3
        </p>
      </header>

      {step === 1 && (
        <section className="ob-step rise" aria-labelledby="ob-interests-h">
          <h1 id="ob-interests-h" className="ob-h">What are you curious about?</h1>
          <p className="ob-sub">Pick as many as you like. Whim deals your first hand from these.</p>

          {INTEREST_GROUPS.map((g, gi) => (
            <fieldset key={g.id} className="ob-group">
              <legend className="meta">{g.label}</legend>
              <div className="pill-row">
                {INTERESTS.filter((i) => i.group === g.id).map((i, ii) => (
                  <button
                    key={i.id}
                    type="button"
                    className="pill pill-enter"
                    style={{ animationDelay: `${gi * 80 + ii * 35}ms` }}
                    aria-pressed={interests.includes(i.id)}
                    onClick={() => setInterests((l) => toggle(l, i.id))}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}

          <form className="ob-other" onSubmit={addCustom}>
            <label htmlFor="ob-other-input" className="meta">Something else?</label>
            <div className="ob-other-row">
              <input
                id="ob-other-input"
                className="field"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                placeholder="beekeeping, jazz piano, Roman roads…"
                autoComplete="off"
              />
              <button type="submit" className="btn btn-ghost" disabled={!otherText.trim()}>
                <Plus size={18} aria-hidden="true" /> Add
              </button>
            </div>
            {custom.length > 0 && (
              <ul className="pill-row custom-list" aria-label="Your own interests">
                {custom.map((c) => (
                  <li key={c}>
                    <span className="pill custom-pill">
                      {c}
                      <button
                        type="button"
                        className="pill-remove"
                        onClick={() => setCustom((l) => l.filter((x) => x !== c))}
                        aria-label={`Remove ${c}`}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <div className="ob-actions">
            <p className="meta" aria-live="polite">
              {interestCount === 0 ? 'Choose at least one' : `${interestCount} chosen`}
            </p>
            <button className="btn btn-primary" disabled={interestCount === 0} onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="ob-step rise" aria-labelledby="ob-formats-h">
          <h1 id="ob-formats-h" className="ob-h">How do you like to take things in?</h1>
          <p className="ob-sub">Choose one or all. You can change this anytime from the top of Today.</p>

          <div className="pill-row ob-formats">
            <button
              type="button"
              className="pill pill-all"
              aria-pressed={allFormats}
              onClick={() => setFormats(allFormats ? [] : [...ALL_FORMATS])}
            >
              All of it
            </button>
            {FORMATS.map((f, i) => (
              <button
                key={f.id}
                type="button"
                className="pill pill-enter"
                style={{ animationDelay: `${i * 45}ms` }}
                aria-pressed={formats.includes(f.id)}
                onClick={() => setFormats((l) => toggle(l, f.id))}
              >
                {f.label}
                <span className="pill-meta">{f.verb}</span>
              </button>
            ))}
          </div>

          <div className="ob-actions">
            <p className="meta" aria-live="polite">
              {formats.length === 0 ? 'Choose at least one' : allFormats ? 'Everything' : `${formats.length} of 6`}
            </p>
            <button className="btn btn-primary" disabled={formats.length === 0} onClick={() => setStep(3)}>
              Continue
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="ob-step rise" aria-labelledby="ob-look-h">
          <h1 id="ob-look-h" className="ob-h">Make it yours.</h1>
          <p className="ob-sub">Pick a mood and an accent color. You can change these later in Settings.</p>

          <fieldset className="ob-group">
            <legend className="meta">Theme</legend>
            <div className="theme-grid">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="theme-card"
                  aria-pressed={state.theme === t.id}
                  onClick={() => dispatch({ type: 'patch', patch: { theme: t.id } })}
                  style={{
                    ['--tc-bg' as string]: t.tokens.bg,
                    ['--tc-surface' as string]: t.tokens.surface,
                    ['--tc-ink' as string]: t.tokens.ink,
                    ['--tc-line' as string]: t.tokens.line,
                    ['--tc-haze' as string]: t.tokens.haze1,
                  }}
                >
                  <span className="theme-swatch" aria-hidden="true">
                    <span className="ts-card">
                      <span className="ts-line ts-line-1" />
                      <span className="ts-line ts-line-2" />
                    </span>
                  </span>
                  <span className="theme-name">{t.label}</span>
                  <span className="theme-note">{t.note}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="ob-group">
            <legend className="meta">Accent</legend>
            <div className="accent-row">
              {ACCENTS.map((a) => {
                const dark = THEMES.find((t) => t.id === state.theme)?.dark;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="accent-dot"
                    aria-pressed={state.accent === a.id}
                    aria-label={a.label}
                    title={a.label}
                    style={{ ['--dot' as string]: dark ? a.onDark : a.onLight }}
                    onClick={() => dispatch({ type: 'patch', patch: { accent: a.id } })}
                  />
                );
              })}
            </div>
          </fieldset>

          <div className="ob-actions">
            <span />
            <button className="btn btn-primary" onClick={finish}>
              Deal my first hand
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
