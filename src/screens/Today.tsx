import { useEffect } from 'react';
import { useApp } from '../lib/state';
import { ensureHand, handSignature } from '../lib/actions';
import { Hand } from '../components/Hand';
import { TodayControls } from '../components/TodayControls';
import './screens.css';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Today({ onGoShelf }: { onGoShelf: () => void }) {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);

  // Deal today's hand, or re-deal unplayed cards when time/format changes.
  useEffect(() => {
    if (!state.hands[day] || state.handSig[day] !== sig) {
      dispatch({ type: 'update', fn: (s) => ensureHand(s, day) });
    }
  }, [day, sig, state.hands, state.handSig, dispatch]);

  const date = new Date();
  date.setDate(date.getDate() + state.dayOffset);
  const dateLabel = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="today">
      <div className="today-side rise">
        <header className="masthead masthead-today">
          <p className="meta">
            {dateLabel} · Day {day + 1}
          </p>
          <h1 className="masthead-h">{greeting()}.</h1>
          <p className="masthead-sub">Seven things worth your time. Pick one, save a few, let the rest go.</p>
        </header>
        <TodayControls />
      </div>

      <div className="today-main">
        <Hand onGoShelf={onGoShelf} />
      </div>
    </div>
  );
}
