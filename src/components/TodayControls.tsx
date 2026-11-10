import { ChevronDown } from 'lucide-react';
import { useApp } from '../lib/state';
import { setTimeBudget } from '../lib/actions';
import { ALL_FORMATS, FORMATS } from '../data/interests';
import type { Format, TimeBudget } from '../lib/types';

const TIMES: { id: TimeBudget | 'any'; label: string }[] = [
  { id: 'any', label: 'Any amount of time' },
  { id: '10', label: '10 minutes' },
  { id: '30', label: '30 minutes' },
  { id: '60', label: 'An hour' },
  { id: 'evening', label: 'An evening' },
];

/** The quiet filter bar above the card: two native dropdowns. */
export function TodayControls() {
  const { state, dispatch } = useApp();
  const all = state.formats.length === ALL_FORMATS.length;
  const single = state.formats.length === 1 ? state.formats[0] : null;
  const formatValue = all ? 'all' : single ?? 'mix';

  const setFormats = (v: string) => {
    if (v === 'mix') return;
    const formats: Format[] = v === 'all' ? [...ALL_FORMATS] : [v as Format];
    dispatch({ type: 'update', fn: (s) => ({ ...s, formats }) });
  };

  return (
    <div className="stack-filters" role="group" aria-label="Filter today’s stack">
      <label className="filter-select">
        <span className="filter-label">I have</span>
        <select
          value={state.timeBudget ?? 'any'}
          onChange={(e) =>
            dispatch({ type: 'update', fn: setTimeBudget(e.target.value === 'any' ? null : (e.target.value as TimeBudget)) })
          }
        >
          {TIMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>

      <label className="filter-select">
        <span className="filter-label">Show</span>
        <select value={formatValue} onChange={(e) => setFormats(e.target.value)}>
          <option value="all">Everything</option>
          {!all && !single && <option value="mix">Your picks ({state.formats.length})</option>}
          {FORMATS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
    </div>
  );
}
