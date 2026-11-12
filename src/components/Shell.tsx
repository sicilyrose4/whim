import type { ReactNode } from 'react';
import { BookMarked, Feather, Layers, Route as RouteIcon } from 'lucide-react';
import './shell.css';

export type Route = 'today' | 'shelf' | 'paths' | 'history' | 'whims' | 'settings';

type TabId = 'today' | 'shelf' | 'paths' | 'whims';

// The floating tab bar (Figma 137:2358): My stack, Shelf, Paths, Whims.
const TABS: { id: TabId; label: string; Icon: typeof Layers }[] = [
  { id: 'today', label: 'My stack', Icon: Layers },
  { id: 'shelf', label: 'Shelf', Icon: BookMarked },
  { id: 'paths', label: 'Paths', Icon: RouteIcon },
  { id: 'whims', label: 'Whims', Icon: Feather },
];

/** History and Settings open from the Shelf, so its tab stays lit there. */
const tabFor = (r: Route): TabId => (r === 'history' || r === 'settings' ? 'shelf' : r);

interface Props {
  route: Route;
  onNavigate: (r: Route) => void;
  /** small counts on tab icons (e.g. whims back) */
  badges?: Partial<Record<TabId, number>>;
  /** hide the tab bar (e.g. while a sheet covers the bottom of the screen) */
  hideTabs?: boolean;
  children: ReactNode;
}

export function Shell({ route, onNavigate, badges = {}, hideTabs, children }: Props) {
  const current = tabFor(route);
  return (
    <div className={`shell shell-${route}`}>
      <div className="haze" aria-hidden="true" />
      <a href="#main" className="skip-link">Skip to content</a>

      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>

      <nav className={`tabbar${hideTabs ? ' tabbar-hidden' : ''}`} aria-label="Main">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className="tab"
            aria-current={current === id ? 'page' : undefined}
            aria-label={badges[id] ? `${label}, ${badges[id]} new` : label}
            onClick={() => onNavigate(id)}
          >
            <span className="tab-icon" aria-hidden="true">
              <Icon size={22} strokeWidth={1.47} />
              {badges[id] ? <span className="tab-badge">{badges[id]}</span> : null}
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
