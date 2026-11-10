import { useApp } from '../lib/state';
import { setTimeBudget, toggleFormat } from '../lib/actions';
import { ALL_FORMATS, FORMATS } from '../data/interests';
import type { TimeBudget } from '../lib/types';

const TIMES: { id: TimeBudget | null; label: string }[] = [
  { id: null, label: 'Any time' },
  { id: '10', label: '10 min' },
  { id: '30', label: '30 min' },
  { id: '60', label: 'An hour' },
  { id: 'evening', label: 'An evening' },
];

export function TodayControls() {
  const { state, dispatch } = useApp();
  const all = state.formats.length === ALL_FORMATS.length;

  return (
    <div className="controls">
      <fieldset className="control-group">
        <legend className="control-legend">I have…</legend>
        <div className="seg">
          {TIMES.map((t) => (
            <button
              key={t.label}
              type="button"
              className="seg-btn"
              aria-pressed={state.timeBudget === t.id}
              onClick={() => dispatch({ type: 'update', fn: setTimeBudget(t.id) })}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="control-group">
        <legend className="control-legend">Show me</legend>
        <div className="pill-row pill-row-compact">
          <button
            type="button"
            className="pill pill-s"
            aria-pressed={all}
            onClick={() => dispatch({ type: 'update', fn: toggleFormat('all') })}
          >
            Everything
          </button>
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="pill pill-s"
              aria-pressed={!all && state.formats.includes(f.id)}
              onClick={() => dispatch({ type: 'update', fn: toggleFormat(f.id) })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
