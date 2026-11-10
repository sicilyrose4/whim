import { useApp } from '../lib/state';
import { useEffect, useState } from 'react';
import { availableStep, ensureHand, handSignature, isPathDone, isWhimReady } from '../lib/actions';
import { WhimCard } from '../components/WhimCard';
import type { Whim } from '../lib/types';
import { PathCard } from '../components/PathCard';
import { ItemSheet } from '../components/ItemSheet';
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

interface Props {
  onGoShelf: () => void;
  onGoPaths: () => void;
  onGoWhims: () => void;
  onMakePath: (w: Whim) => void;
}

export function Today({ onGoShelf, onGoPaths, onGoWhims, onMakePath }: Props) {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);
  const [openId, setOpenId] = useState<string | null>(null);
  const activePaths = state.paths.filter((p) => !isPathDone(p));
  // whims that came back in the last few days and haven't become paths
  const answered = state.whims.filter(
    (w) => isWhimReady(w.createdDay, day) && day - w.createdDay <= 3 && !w.pathStarted,
  );
  const readyCount = activePaths.filter((p) => availableStep(p, day) !== null).length;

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

        {answered.length > 0 && (
          <section className="today-whims" aria-labelledby="whims-today-h">
            <div className="also-head">
              <h2 id="whims-today-h" className="section-h">Your whims came back</h2>
              <button className="btn-text inline-link" onClick={onGoWhims}>All whims</button>
            </div>
            <div className="also-list">
              {answered.slice(0, 2).map((w) => (
                <WhimCard key={w.id} whim={w} compact onOpenItem={setOpenId} onMakePath={onMakePath} />
              ))}
            </div>
          </section>
        )}

        {activePaths.length > 0 && (
          <section className="also-today" aria-labelledby="also-h">
            <div className="also-head">
              <h2 id="also-h" className="section-h">On your paths</h2>
              <p className="meta">{readyCount ? `${readyCount} ready today` : 'Resting until tomorrow'}</p>
            </div>
            <div className="also-list">
              {activePaths.map((p) => (
                <PathCard key={p.id} path={p} variant="compact" onOpenItem={setOpenId} />
              ))}
            </div>
          </section>
        )}
        {activePaths.length === 0 && (
          <p className="path-nudge">
            Curious about something specific?{' '}
            <button className="btn-text inline-link" onClick={onGoPaths}>Start a five-day path</button>
          </p>
        )}
      </div>
      <ItemSheet itemId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
