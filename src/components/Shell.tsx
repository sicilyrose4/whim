import { useEffect, useRef, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import chevron from '../assets/brand/chevron.svg';
import { Wordmark } from './Wordmark';
import tabStack from '../assets/brand/tab-stack.svg';
import tabSaved from '../assets/brand/tab-saved.svg';
import tabPaths from '../assets/brand/tab-paths.svg';
import tabWhims from '../assets/brand/tab-whims.svg';
import './shell.css';

export type Route = 'today' | 'shelf' | 'paths' | 'history' | 'whims' | 'settings';

type TabId = 'today' | 'shelf' | 'paths' | 'whims';

// The tab bar (Figma 139:2415): Stack, Saved, Paths, Whims.
const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'today', label: 'My stack', icon: tabStack },
  { id: 'shelf', label: 'Saved', icon: tabSaved },
  { id: 'paths', label: 'Paths', icon: tabPaths },
  { id: 'whims', label: 'Whims', icon: tabWhims },
];

const tabFor = (r: Route): TabId | null => (r === 'history' ? 'shelf' : r === 'settings' ? null : r);

interface Props {
  route: Route;
  onNavigate: (r: Route) => void;
  onStartOver: () => void;
  onAbout: () => void;
  /** the ☰ menu, a full screen of its own */
  menu: boolean;
  onMenu: (open: boolean) => void;
  /** hide the tab bar (e.g. while a sheet covers the bottom of the screen) */
  hideTabs?: boolean;
  children: ReactNode;
}

export function Shell({ route, onNavigate, onStartOver, onAbout, menu, onMenu: setMenu, hideTabs, children }: Props) {
  const current = tabFor(route);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  const close = () => {
    setMenu(false);
    menuBtn.current?.focus();
  };
  useEffect(() => {
    if (!menu) return;
    firstItem.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  return (
    <div className={`shell shell-${route}`}>
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="topbar">
        <Wordmark />
        <button
          ref={menuBtn}
          className="topbar-menu"
          aria-expanded={menu}
          aria-controls="app-menu"
          aria-label="Menu"
          onClick={() => setMenu(true)}
        >
          <Menu size={24} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </header>

      {/* the menu: its own full screen, with a back chevron (like Instagram's, in Whim's cream and sand) */}
      {menu && (
        <nav id="app-menu" className="menu-page" aria-labelledby="menu-h">
          <div className="menu-top">
            <button className="menu-back" onClick={close} aria-label="Back">
              <img src={chevron} width={7.33} height={12.83} alt="" />
            </button>
            <h1 id="menu-h" className="menu-title">Menu</h1>
          </div>

          <ul className="menu-group">
            <li>
              <button ref={firstItem} className="menu-row" onClick={() => { setMenu(false); onNavigate('settings'); }}>
                <span>
                  <span className="menu-row-label">Settings</span>
                  <span className="menu-row-sub">Interests, formats and time</span>
                </span>
                <img src={chevron} width={7.33} height={12.83} alt="" />
              </button>
            </li>
            <li>
              <button className="menu-row" onClick={onAbout}>
                <span>
                  <span className="menu-row-label">About Whim</span>
                  <span className="menu-row-sub">What it is and where things come from</span>
                </span>
                <img src={chevron} width={7.33} height={12.83} alt="" />
              </button>
            </li>
          </ul>

          <ul className="menu-group">
            <li>
              <button className="menu-row menu-row-quiet" onClick={onStartOver}>
                <span className="menu-row-label">Start over</span>
              </button>
            </li>
          </ul>
        </nav>
      )}

      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>

      <nav className={`tabbar${hideTabs ? ' tabbar-hidden' : ''}`} aria-label="Main">
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            className="tab"
            aria-current={current === id ? 'page' : undefined}
            aria-label={label}
            onClick={() => onNavigate(id)}
          >
            <img className="tab-icon" src={icon} width={22} height={22} alt="" />
          </button>
        ))}
      </nav>
    </div>
  );
}
