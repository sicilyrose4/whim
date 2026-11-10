// Shared pickers used by onboarding and Settings.
import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { ALL_FORMATS, FORMATS, INTEREST_GROUPS, INTERESTS } from '../data/interests';
import { ACCENTS, THEMES, type AccentId, type ThemeId } from '../lib/themes';
import type { Format } from '../lib/types';
import '../onboarding/onboarding.css';

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export function InterestPicker({
  interests,
  custom,
  onChange,
  idPrefix = 'ip',
  animate = false,
}: {
  interests: string[];
  custom: string[];
  onChange: (interests: string[], custom: string[]) => void;
  idPrefix?: string;
  animate?: boolean;
}) {
  const [otherText, setOtherText] = useState('');

  const addCustom = (e: FormEvent) => {
    e.preventDefault();
    const parts = otherText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !custom.some((c) => c.toLowerCase() === s.toLowerCase()));
    if (parts.length) onChange(interests, [...custom, ...parts]);
    setOtherText('');
  };

  return (
    <>
      {INTEREST_GROUPS.map((g, gi) => (
        <fieldset key={g.id} className="ob-group">
          <legend className="meta">{g.label}</legend>
          <div className="pill-row">
            {INTERESTS.filter((i) => i.group === g.id).map((i, ii) => (
              <button
                key={i.id}
                type="button"
                className={`pill${animate ? ' pill-enter' : ''}`}
                style={animate ? { animationDelay: `${gi * 80 + ii * 35}ms` } : undefined}
                aria-pressed={interests.includes(i.id)}
                onClick={() => onChange(toggle(interests, i.id), custom)}
              >
                {i.label}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      <form className="ob-other" onSubmit={addCustom}>
        <label htmlFor={`${idPrefix}-other`} className="meta">Something else?</label>
        <div className="ob-other-row">
          <input
            id={`${idPrefix}-other`}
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
                    onClick={() => onChange(interests, custom.filter((x) => x !== c))}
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
    </>
  );
}

export function FormatPicker({
  formats,
  onChange,
  animate = false,
}: {
  formats: Format[];
  onChange: (f: Format[]) => void;
  animate?: boolean;
}) {
  const all = formats.length === ALL_FORMATS.length;
  return (
    <div className="pill-row ob-formats">
      <button type="button" className="pill pill-all" aria-pressed={all} onClick={() => onChange(all ? [] : [...ALL_FORMATS])}>
        All of it
      </button>
      {FORMATS.map((f, i) => (
        <button
          key={f.id}
          type="button"
          className={`pill${animate ? ' pill-enter' : ''}`}
          style={animate ? { animationDelay: `${i * 45}ms` } : undefined}
          aria-pressed={formats.includes(f.id)}
          onClick={() => onChange(toggle(formats, f.id))}
        >
          {f.label}
          <span className="pill-meta">{f.verb}</span>
        </button>
      ))}
    </div>
  );
}

export function ThemePicker({
  theme,
  accent,
  onTheme,
  onAccent,
}: {
  theme: ThemeId;
  accent: AccentId;
  onTheme: (t: ThemeId) => void;
  onAccent: (a: AccentId) => void;
}) {
  const dark = THEMES.find((t) => t.id === theme)?.dark;
  return (
    <>
      <fieldset className="ob-group">
        <legend className="meta">Theme</legend>
        <div className="theme-grid">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className="theme-card"
              aria-pressed={theme === t.id}
              onClick={() => onTheme(t.id)}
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
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              className="accent-dot"
              aria-pressed={accent === a.id}
              aria-label={a.label}
              title={a.label}
              style={{ ['--dot' as string]: dark ? a.onDark : a.onLight }}
              onClick={() => onAccent(a.id)}
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}
