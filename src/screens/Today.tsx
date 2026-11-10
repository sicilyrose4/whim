import { useEffect, type ReactNode } from 'react';
import { ArrowRight, X } from 'lucide-react';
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
  const dismissed = state.dismissedNotices ?? [];

  // Ready path steps and returned whims, shown as toasts in the top right until opened or closed.
  const notices: { key: string; tag: string; text: ReactNode; label: string; go: () => void }[] = [
    ...readyPaths.map((p) => {
      const k = availableStep(p, day)!;
      return {
        key: `path:${p.id}:${k}`,
        tag: 'Path',
        text: <>Day {k + 1} of <em>{p.topic}</em> is ready</>,
        label: `Day ${k + 1} of ${p.topic} is ready`,
        go: onGoPaths,
      };
    }),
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
                <span className="toast-tag">{n.tag}</span>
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
      <header className="stack-header">
        <h1 className="stack-title">My stack</h1>
        <TodayControls />
      </header>

      {toastList && <div className="toast-anchor">{toastList}</div>}

      <div className="stack-screen">
      <Hand onGoShelf={onGoShelf} />

      </div>
    </div>
  );
}
