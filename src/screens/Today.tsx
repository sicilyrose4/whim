import { useApp } from '../lib/state';
import { interestLabel, FORMATS, ALL_FORMATS } from '../data/interests';
import './screens.css';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Today() {
  const { state, day } = useApp();
  const date = new Date();
  date.setDate(date.getDate() + state.dayOffset);
  const dateLabel = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const interestNames = [...state.interests.map(interestLabel), ...state.customInterests];
  const formatNames =
    state.formats.length === ALL_FORMATS.length
      ? 'everything'
      : FORMATS.filter((f) => state.formats.includes(f.id)).map((f) => f.label.toLowerCase()).join(', ');

  return (
    <div className="today rise">
      <header className="masthead">
        <p className="meta">
          {dateLabel} · Day {day + 1}
        </p>
        <h1 className="masthead-h">{greeting()}.</h1>
        <p className="masthead-sub">
          Here’s today’s hand, dealt from <em>{interestNames.slice(0, 3).join(', ')}</em>
          {interestNames.length > 3 ? ` and ${interestNames.length - 3} more` : ''}, in {formatNames}.
        </p>
      </header>

      <section className="stage-note" aria-label="Coming next">
        <p className="meta">Stage 2</p>
        <p>The 7-card hand, the “I have…” time picker and the format pills will appear here.</p>
      </section>
    </div>
  );
}
