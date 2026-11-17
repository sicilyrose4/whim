import { useEffect } from 'react';
import { useApp } from '../lib/state';
import { ensureHand, handSignature } from '../lib/actions';
import { Feed } from '../components/Feed';
import { addWhimPieces } from '../lib/stackWhims';
import './screens.css';

/** "My stack": today's pieces as a full-screen feed (Figma 137:2358). */
export function Today() {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);

  // Deal today's stack, or re-deal unplayed cards when time/format/interests change.
  useEffect(() => {
    if (!state.hands[day] || state.handSig[day] !== sig) {
      dispatch({ type: 'update', fn: (s) => ensureHand(s, day) });
    }
  }, [day, sig, state.hands, state.handSig, dispatch]);

  // then search for a piece or two about recent whims (new ones, not what the whims already found)
  const dealt = !!state.hands[day] && state.handSig[day] === sig;
  useEffect(() => {
    if (dealt && !state.handWhims?.[day]) addWhimPieces(state, day, dispatch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealt, day, state.handWhims?.[day]]);

  return (
    <>
      <h1 className="visually-hidden">My stack</h1>
      {/* a new hand (next day or Refresh) starts again at its first piece; whim pieces slotting in don't */}
      <Feed key={`${day}-${state.handSeen?.[day]?.length ?? 0}`} />
    </>
  );
}
