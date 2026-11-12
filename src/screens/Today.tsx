import { useEffect } from 'react';
import { useApp } from '../lib/state';
import { ensureHand, handSignature } from '../lib/actions';
import { Feed } from '../components/Feed';
import './screens.css';

interface Props {
  onGoShelf: () => void;
  onSheet: (open: boolean) => void;
}

/** "My stack": today's pieces as a full-screen feed (Figma 137:2358). */
export function Today({ onGoShelf, onSheet }: Props) {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);

  // Deal today's stack, or re-deal unplayed cards when time/format/interests change.
  useEffect(() => {
    if (!state.hands[day] || state.handSig[day] !== sig) {
      dispatch({ type: 'update', fn: (s) => ensureHand(s, day) });
    }
  }, [day, sig, state.hands, state.handSig, dispatch]);

  return (
    <>
      <h1 className="visually-hidden">My stack</h1>
      {/* a new hand starts again at its first piece */}
      <Feed key={(state.hands[day] ?? []).join()} onGoShelf={onGoShelf} onSheet={onSheet} />
    </>
  );
}
