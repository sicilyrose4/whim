import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../lib/state';
import { availableStep, ensureHand, handSignature, isPathDone, isWhimReady } from '../lib/actions';
import { Hand } from '../components/Hand';
import { TodayControls } from '../components/TodayControls';
import './screens.css';

interface Props {
  onGoShelf: () => void;
  onGoPaths: () => void;
  onGoWhims: () => void;
}

/** "My stack": one card at a time, centered, per the wireframe. */
export function Today({ onGoShelf, onGoPaths, onGoWhims }: Props) {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);

  // Deal today's stack, or re-deal unplayed cards when time/format/interests change.
  useEffect(() => {
    if (!state.hands[day] || state.handSig[day] !== sig) {
      dispatch({ type: 'update', fn: (s) => ensureHand(s, day) });
    }
  }, [day, sig, state.hands, state.handSig, dispatch]);

  const readyPaths = state.paths.filter((p) => !isPathDone(p) && availableStep(p, day) !== null);
  const whimsBack = state.whims.filter((w) => isWhimReady(w.createdDay, day) && day - w.createdDay <= 3 && !w.pathStarted);

  return (
    <div className="stack-screen">
      <h1 className="visually-hidden">My stack</h1>
      <Hand onGoShelf={onGoShelf} toolbar={<TodayControls />} />

      {(readyPaths.length > 0 || whimsBack.length > 0) && (
        <ul className="also-line" aria-label="Also today">
          {readyPaths.map((p) => {
            const k = availableStep(p, day)!;
            return (
              <li key={p.id}>
                <button className="also-link" onClick={onGoPaths}>
                  <span className="also-tag">Path</span>
                  Day {k + 1} of <em>{p.topic}</em> is ready
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
          {whimsBack.length > 0 && (
            <li>
              <button className="also-link" onClick={onGoWhims}>
                <span className="also-tag">Whim</span>
                {whimsBack.length === 1 ? <>“{whimsBack[0].text}” came back</> : <>{whimsBack.length} whims came back</>}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
