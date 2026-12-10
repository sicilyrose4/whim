import type { CSSProperties } from 'react';
import type { TimeBudget } from '../lib/types';
import './sliders.css';

/** I usually have: shortest on the left */
export const TIMES: { id: TimeBudget | null; label: string; short: string }[] = [
  { id: '10', label: '10 minutes', short: '10 min' },
  { id: '30', label: '30 minutes', short: '30 min' },
  { id: '60', label: 'An hour', short: 'Hour' },
  { id: 'evening', label: 'An evening', short: 'Evening' },
  { id: null, label: 'Any length', short: 'Any' },
];

/** How recent: newest on the left */
export const AGES: { id: number | null; label: string; short: string }[] = [
  { id: 7 / 365, label: 'The past week', short: 'Week' },
  { id: 1 / 12, label: 'The past month', short: 'Month' },
  { id: 1, label: 'The past year', short: 'Year' },
  { id: 2, label: 'The past 2 years', short: '2 years' },
  { id: null, label: 'Any time', short: 'Any' },
];

function Stops<T>({ legend, stops, value, onChange, hint }: {
  legend: string;
  stops: { id: T; label: string; short: string }[];
  value: T;
  onChange: (v: T) => void;
  hint?: string;
}) {
  const k = Math.max(0, stops.findIndex((s) => s.id === value));
  const at = k < 0 ? stops.length - 1 : k;
  return (
    <fieldset className="settings-field">
      <legend className="settings-legend">
        {legend} <span className="settings-value">{stops[at].label}</span>
      </legend>
      <input
        className="age-slider"
        type="range"
        min={0}
        max={stops.length - 1}
        step={1}
        value={at}
        onChange={(e) => onChange(stops[Number(e.target.value)].id)}
        aria-valuetext={stops[at].label}
        aria-label={legend}
        style={{ '--fill': `${(at / (stops.length - 1)) * 100}%` } as CSSProperties}
      />
      <div className="age-ticks" aria-hidden="true">
        {stops.map((s) => (
          <span key={s.short}>{s.short}</span>
        ))}
      </div>
      {hint && <p className="settings-hint">{hint}</p>}
    </fieldset>
  );
}

const findOr = <T,>(stops: { id: T }[], v: T) => (stops.some((s) => s.id === v) ? v : stops[stops.length - 1].id);

export function TimeSlider({ value, onChange }: { value: TimeBudget | null | undefined; onChange: (v: TimeBudget | null) => void }) {
  return <Stops legend="I usually have" stops={TIMES} value={findOr(TIMES, value ?? null)} onChange={onChange} />;
}

export function AgeSlider({ value, onChange }: { value: number | null | undefined; onChange: (v: number | null) => void }) {
  return (
    <Stops
      legend="How recent"
      stops={AGES}
      value={findOr(AGES, value ?? null)}
      onChange={onChange}
      hint="For pieces with a known date. Older ones are left out of your stack, whims and paths."
    />
  );
}
