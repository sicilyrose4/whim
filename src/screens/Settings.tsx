import { useApp } from '../lib/state';

export function Settings() {
  const { state, day, dispatch } = useApp();

  const reset = () => {
    if (window.confirm('Reset Whim? This clears your interests, saves, paths and whims and starts onboarding again.')) {
      dispatch({ type: 'reset' });
    }
  };

  return (
    <div className="rise">
      <header className="masthead">
        <h1 className="masthead-h">Settings</h1>
        <p className="masthead-sub">Interests, formats and themes become editable here in stage 6.</p>
      </header>

      <section className="settings-block" aria-labelledby="demo-h">
        <h2 id="demo-h" className="settings-h">Demo tools</h2>
        <div className="settings-row">
          <div>
            <p>Skip ahead a day</p>
            <p className="meta">Currently day {day + 1}{state.dayOffset > 0 ? ` (+${state.dayOffset} skipped)` : ''}</p>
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
          <button className="btn btn-ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </section>
    </div>
  );
}
