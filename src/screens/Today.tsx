import { useEffect, type ReactNode } from 'react';
import { ArrowRight, Shuffle, X } from 'lucide-react';
import { useApp } from '../lib/state';
import { ensureHand, handSignature, isWhimReady, refreshHand } from '../lib/actions';
import { Hand } from '../components/Hand';
import './screens.css';

interface Props {
  onGoShelf: () => void;
  onGoWhims: () => void;
}

/** "My stack": one card at a time, centered, per the Figma redesign. */
export function Today({ onGoShelf, onGoWhims }: Props) {
  const { state, day, dispatch } = useApp();
  const sig = handSignature(state);

  // Deal today's stack, or re-deal unplayed cards when time/format/interests change.
  useEffect(() => {
    if (!state.hands[day] || state.handSig[day] !== sig) {
      dispatch({ type: 'update', fn: (s) => ensureHand(s, day) });
    }
  }, [day, sig, state.hands, state.handSig, dispatch]);

  const whimsBack = state.whims.filter((w) => isWhimReady(w) && day - w.createdDay <= 3 && !w.pathStarted);
  const dismissed = state.dismissedNotices ?? [];

  // Returned whims, shown as a toast in the top right until opened or closed. (Path pieces are always open, so they don't nag.)
  const notices: { key: string; tag: string; text: ReactNode; label: string; go: () => void }[] = [
    ...(whimsBack.length
      ? [{
          key: `whims:${whimsBack.map((w) => w.id).join(',')}`,
          tag: 'Whim',
          text: whimsBack.length === 1 ? <>“{whimsBack[0].text}” came back</> : <>{whimsBack.length} whims came back</>,
          label: whimsBack.length === 1 ? `“${whimsBack[0].text}” came back` : `${whimsBack.length} whims came back`,
          go: onGoWhims,
        }]
      : []),
  ].filter((n) => !dismissed.includes(n.key));

  const dismiss = (key: string) =>
    dispatch({ type: 'update', fn: (s) => ({ ...s, dismissedNotices: [...(s.dismissedNotices ?? []), key].slice(-50) }) });

  const toastList =
    notices.length > 0 ? (
<ul className="toasts" aria-label="Notifications">
          {notices.map((n) => (
            <li key={n.key} className="toast">
              <button className="toast-main" onClick={n.go}>
                  <span className="toast-text">{n.text}</span>
                <ArrowRight size={16} aria-hidden="true" className="toast-arrow" />
              </button>
              <button className="toast-close" onClick={() => dismiss(n.key)} aria-label={`Dismiss: ${n.label}`}>
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
    ) : undefined;

  return (
    <div className="stack-page">
      {/* the Figma drops the visible page header; the title stays for screen readers */}
      <h1 className="visually-hidden">My stack</h1>

      {/* top right: notices, then Refresh stack (Figma 96:49) */}
      <div className="toast-anchor">
        {toastList}
        <button className="btn refresh-btn" onClick={() => dispatch({ type: 'update', fn: refreshHand(day) })}>
          <Shuffle size={18} aria-hidden="true" /> Refresh stack
        </button>
      </div>

      <div className="stack-screen">
        {/* a new hand starts again at its first card */}
        <Hand key={(state.hands[day] ?? []).join()} onGoShelf={onGoShelf} />
      </div>
    </div>
  );
}
