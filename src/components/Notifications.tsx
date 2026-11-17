import { useApp } from '../lib/state';
import type { AppState } from '../lib/types';
import chevron from '../assets/brand/chevron.svg';
import './profile.css';

type Notify = NonNullable<AppState['notify']>;
export const NOTIFY_DEFAULTS: Notify = { stack: true, stackTime: '08:00', whims: true, paths: true, replies: false };

const ROWS: { key: Exclude<keyof Notify, 'stackTime'>; label: string; sub: string }[] = [
  { key: 'stack', label: 'Your daily stack', sub: 'When a new stack is ready' },
  { key: 'whims', label: 'Whim results', sub: 'When Whim finds things for a question you caught' },
  { key: 'paths', label: 'Path steps', sub: 'A nudge when the next step of a path is waiting' },
  { key: 'replies', label: 'Comments', sub: 'When people reply on pieces you’ve commented on' },
];

/** Notifications, from the menu: its own screen, back chevron top left, a switch per kind. */
export function Notifications({ onBack }: { onBack: () => void }) {
  const { state, dispatch } = useApp();
  const n = { ...NOTIFY_DEFAULTS, ...state.notify };
  const set = (patch: Partial<Notify>) => {
    const next = { ...n, ...patch };
    dispatch({ type: 'patch', patch: { notify: next } });
    // turning one on asks the browser once, so Whim can actually tell you
    const turnedOn = Object.entries(patch).some(([, v]) => v === true);
    if (turnedOn && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };
  const blocked = 'Notification' in window && Notification.permission === 'denied';

  return (
    <nav className="menu-page menu-sub" aria-labelledby="notify-h">
      <div className="menu-top">
        <button className="menu-back" onClick={onBack} aria-label="Back to the menu">
          <img src={chevron} width={7.33} height={12.83} alt="" />
        </button>
        <h1 id="notify-h" className="menu-title">Notifications</h1>
      </div>

      <ul className="menu-group">
        {ROWS.map((r) => (
          <li key={r.key}>
            <label className="menu-row notify-row">
              <span>
                <span className="menu-row-label">{r.label}</span>
                <span className="menu-row-sub">{r.sub}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={n[r.key]}
                onChange={(e) => set({ [r.key]: e.target.checked })}
              />
            </label>
            {r.key === 'stack' && n.stack && (
              <label className="notify-time">
                <span>At</span>
                <input type="time" value={n.stackTime} onChange={(e) => set({ stackTime: e.target.value || '08:00' })} />
              </label>
            )}
          </li>
        ))}
      </ul>

      <p className="notify-note">
        {blocked
          ? 'Your browser is blocking notifications from Whim. You can allow them in its site settings.'
          : 'Whim only sends what’s switched on here. Never ads, never streaks.'}
      </p>
    </nav>
  );
}
