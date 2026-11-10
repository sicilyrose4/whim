import type { ReactNode } from 'react';
import { BookMarked, Feather, Plus, Route as RouteIcon, Settings, Sun } from 'lucide-react';
import { Wordmark } from './Wordmark';
import './shell.css';

export type Route = 'today' | 'shelf' | 'paths' | 'whims' | 'settings';

const NAV: { id: Exclude<Route, 'settings'>; label: string; Icon: typeof Sun }[] = [
  { id: 'today', label: 'Today', Icon: Sun },
  { id: 'shelf', label: 'Shelf', Icon: BookMarked },
  { id: 'paths', label: 'Paths', Icon: RouteIcon },
  { id: 'whims', label: 'Whims', Icon: Feather },
];

interface Props {
  route: Route;
  onNavigate: (r: Route) => void;
  onCapture: () => void;
  children: ReactNode;
}

export function Shell({ route, onNavigate, onCapture, children }: Props) {
  const navButton = (n: (typeof NAV)[number], variant: 'top' | 'tab') => (
    <button
      key={n.id}
      className={`nav-${variant}`}
      aria-current={route === n.id ? 'page' : undefined}
      onClick={() => onNavigate(n.id)}
    >
      {variant === 'tab' && <n.Icon size={22} strokeWidth={1.6} aria-hidden="true" />}
      <span>{n.label}</span>
    </button>
  );

  return (
    <div className="shell">
      <div className="haze" aria-hidden="true" />
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="topbar">
        <button className="topbar-home" onClick={() => onNavigate('today')} aria-label="Whim, go to Today">
          <Wordmark size="m" />
        </button>

        <nav className="topnav" aria-label="Main">
          {NAV.map((n) => navButton(n, 'top'))}
        </nav>

        <div className="topbar-actions">
          <button className="btn capture-top" onClick={onCapture}>
            <Plus size={18} aria-hidden="true" /> New whim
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

      <nav className="tabbar" aria-label="Main">
        {navButton(NAV[0], 'tab')}
        {navButton(NAV[1], 'tab')}
        <button className="capture-tab" onClick={onCapture} aria-label="Capture a new whim">
          <Plus size={26} strokeWidth={2} aria-hidden="true" />
        </button>
        {navButton(NAV[2], 'tab')}
        {navButton(NAV[3], 'tab')}
      </nav>
    </div>
  );
}
