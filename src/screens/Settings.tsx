import { useApp } from '../lib/state';
import { isPathDone } from '../lib/actions';
import { FormatPicker, InterestPicker, ThemePicker } from '../components/Pickers';
import { ALL_FORMATS } from '../data/interests';
import './settings.css';

export function Settings() {
  const { state, day, dispatch } = useApp();

  const reset = () => {
    if (window.confirm('Reset Whim? This clears your interests, Shelf, paths, whims and notes, and starts onboarding again. This can’t be undone.')) {
      dispatch({ type: 'reset' });
    }
  };

  const stats = [
    { n: state.finished.length, label: state.finished.length === 1 ? 'thing finished' : 'things finished' },
    { n: state.finished.filter((f) => f.note).length, label: 'notes written' },
    { n: state.paths.filter(isPathDone).length, label: 'paths completed' },
    { n: state.whims.length, label: 'whims caught' },
  ];

  return (
    <div className="settings rise">
      <header className="masthead">
        <h1 className="masthead-h">Settings</h1>
        <p className="masthead-sub">Everything here saves as you go. Changes to interests or formats reshuffle the cards you haven’t played yet.</p>
      </header>

      <nav className="settings-toc" aria-label="Settings sections">
        {[
          ['set-progress', 'Progress'],
          ['set-interests', 'Interests'],
          ['set-formats', 'Formats'],
          ['set-look', 'Look'],
          ['set-demo', 'Demo tools'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              const el = document.getElementById(id);
              el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
              el?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <section id="set-progress" className="settings-block" aria-labelledby="progress-h">
        <h2 id="progress-h" className="settings-h" tabIndex={-1}>Your quiet tally</h2>
        <p className="muted settings-note">No streaks, nothing to keep up. Just what you’ve spent time on.</p>
        <dl className="stats">
          {stats.map((s) => (
            <div key={s.label} className="stat">
              <dt className="stat-label">{s.label}</dt>
              <dd className="stat-n">{s.n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="set-interests" className="settings-block" aria-labelledby="interests-h">
        <h2 id="interests-h" className="settings-h" tabIndex={-1}>What you’re curious about</h2>
        <InterestPicker
          interests={state.interests}
          custom={state.customInterests}
          idPrefix="set"
          onChange={(interests, customInterests) => {
            // keep at least one interest so hands always have something to lean on
            if (interests.length + customInterests.length === 0) return;
            dispatch({ type: 'patch', patch: { interests, customInterests } });
          }}
        />
      </section>

      <section id="set-formats" className="settings-block" aria-labelledby="formats-h">
        <h2 id="formats-h" className="settings-h" tabIndex={-1}>How you like to take things in</h2>
        <FormatPicker
          formats={state.formats}
          onChange={(formats) => dispatch({ type: 'patch', patch: { formats: formats.length ? formats : [...ALL_FORMATS] } })}
        />
      </section>

      <section id="set-look" className="settings-block" aria-labelledby="look-h">
        <h2 id="look-h" className="settings-h" tabIndex={-1}>Look</h2>
        <ThemePicker
          theme={state.theme}
          accent={state.accent}
          onTheme={(theme) => dispatch({ type: 'patch', patch: { theme } })}
          onAccent={(accent) => dispatch({ type: 'patch', patch: { accent } })}
        />
      </section>

      <section id="set-demo" className="settings-block" aria-labelledby="demo-h">
        <h2 id="demo-h" className="settings-h" tabIndex={-1}>Demo tools</h2>
        <p className="muted settings-note">For presenting: hands, path steps and whims all move on a day at a time.</p>
        <div className="settings-row">
          <div>
            <p>Skip ahead a day</p>
            <p className="meta">
              Day {day + 1}
              {state.dayOffset > 0 ? ` · ${state.dayOffset} skipped` : ''}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={() => dispatch({ type: 'skipDay' })}>
            Next day →
          </button>
        </div>
        <div className="settings-row">
          <div>
            <p>Reset demo data</p>
            <p className="meta">Clears everything and restarts onboarding</p>
          </div>
          <button className="btn btn-ghost btn-danger" onClick={reset}>
            Reset
          </button>
        </div>
      </section>
    </div>
  );
}
