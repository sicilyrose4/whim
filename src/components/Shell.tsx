import type { ReactNode } from 'react';
import { BookMarked, Feather, History, Layers, Plus, Route as RouteIcon, Settings } from 'lucide-react';
import { Wordmark } from './Wordmark';
import './shell.css';

export type Route = 'today' | 'shelf' | 'paths' | 'history' | 'whims' | 'settings';

type NavId = Exclude<Route, 'settings'>;

// Sidebar order: My stack, Whims, Paths, Shelf, History.
const NAV: { id: NavId; label: string; short: string; Icon: typeof Layers }[] = [
  { id: 'today', label: 'My stack', short: 'Stack', Icon: Layers },
  { id: 'whims', label: 'Whims', short: 'Whims', Icon: Feather },
  { id: 'paths', label: 'Paths', short: 'Paths', Icon: RouteIcon },
  { id: 'shelf', label: 'Shelf', short: 'Shelf', Icon: BookMarked },
  { id: 'history', label: 'History', short: 'History', Icon: History },
];
const nav = (id: NavId) => NAV.find((n) => n.id === id)!;

interface Props {
  route: Route;
  onNavigate: (r: Route) => void;
  onCapture: () => void;
  /** small counts shown beside nav items (e.g. whims back) */
  badges?: Partial<Record<NavId, number>>;
  children: ReactNode;
}

export function Shell({ route, onNavigate, onCapture, badges = {}, children }: Props) {
  const badge = (id: NavId, label: string) =>
    badges[id] ? (
      <span className="nav-badge" aria-label={`${badges[id]} new in ${label}`}>
        {badges[id]}
      </span>
    ) : null;

  return (
    <div className="shell">
      <div className="haze" aria-hidden="true" />
      <a href="#main" className="skip-link">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="sidebar">
        <button className="side-logo" onClick={() => onNavigate('today')} aria-label="Whim, go to My stack">
          <Wordmark size="m" />
        </button>

        <nav className="side-nav" aria-label="Main">
          {NAV.map((n) => (
            <button
              key={n.id}
              className="side-item"
              aria-current={route === n.id ? 'page' : undefined}
              onClick={() => onNavigate(n.id)}
            >
              <span className="side-icon" aria-hidden="true">
                <n.Icon size={18} strokeWidth={1.8} />
              </span>
              <span className="side-label">{n.label}</span>
              {badge(n.id, n.label)}
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <button
            className="side-item side-settings"
            aria-current={route === 'settings' ? 'page' : undefined}
            onClick={() => onNavigate('settings')}
          >
            <Settings size={18} strokeWidth={1.7} aria-hidden="true" />
            <span className="side-label">Settings</span>
          </button>
          <button className="side-capture" onClick={onCapture}>
            <Plus size={20} aria-hidden="true" /> Whim
          </button>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="topbar">
        <button className="topbar-home" onClick={() => onNavigate('today')} aria-label="Whim, go to My stack">
          <Wordmark size="m" />
        </button>
        <div className="topbar-actions">
        <button
          className="icon-btn"
          aria-label={badges.whims ? `Whims, ${badges.whims} came back` : 'Whims'}
          aria-current={route === 'whims' ? 'page' : undefined}
          onClick={() => onNavigate('whims')}
        >
          <Feather size={20} strokeWidth={1.6} aria-hidden="true" />
          {badges.whims ? <span className="nav-badge topbar-badge" aria-hidden="true">{badges.whims}</span> : null}
        </button>
        <button
          className="icon-btn"
          aria-label="Settings"
          aria-current={route === 'settings' ? 'page' : undefined}
          onClick={() => onNavigate('settings')}
        >
          <Settings size={20} strokeWidth={1.6} aria-hidden="true" />
        </button>
        </div>
      </header>

      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>

      {/* Phone tab bar */}
      <nav className="tabbar" aria-label="Main">
        {[nav('today'), nav('paths')].map((n) => (
          <TabButton key={n.id} n={n} route={route} onNavigate={onNavigate} badge={badge(n.id, n.label)} />
        ))}
        <button className="capture-tab" onClick={onCapture} aria-label="Catch a new whim">
          <Plus size={26} strokeWidth={2} aria-hidden="true" />
        </button>
        {[nav('shelf'), nav('history')].map((n) => (
          <TabButton key={n.id} n={n} route={route} onNavigate={onNavigate} badge={badge(n.id, n.label)} />
        ))}
      </nav>
    </div>
  );
}

function TabButton({
  n,
  route,
  onNavigate,
  badge,
}: {
  n: (typeof NAV)[number];
  route: Route;
  onNavigate: (r: Route) => void;
  badge: ReactNode;
}) {
  return (
    <button className="nav-tab" aria-current={route === n.id ? 'page' : undefined} onClick={() => onNavigate(n.id)}>
      <span className="nav-tab-icon">
        <n.Icon size={22} strokeWidth={1.6} aria-hidden="true" />
        {badge}
      </span>
      <span>{n.short}</span>
    </button>
  );
}
