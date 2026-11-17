import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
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
  /** hide the tab bar (e.g. while a sheet covers the bottom of the screen) */
  hideTabs?: boolean;
  children: ReactNode;
}

export function Shell({ route, onNavigate, onStartOver, onAbout, hideTabs, children }: Props) {
  const current = tabFor(route);
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menu) return;
    firstItem.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false);
        menuBtn.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const pick = (fn: () => void) => {
    setMenu(false);
    fn();
  };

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
          aria-label={menu ? 'Close menu' : 'Menu'}
          onClick={() => setMenu((m) => !m)}
        >
          {menu ? <X size={24} strokeWidth={1.6} aria-hidden="true" /> : <Menu size={24} strokeWidth={1.6} aria-hidden="true" />}
        </button>
      </header>

      {menu && (
        <>
          <div className="menu-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
          <nav id="app-menu" className="menu" aria-label="More">
            <button ref={firstItem} className="menu-item" onClick={() => pick(() => onNavigate('settings'))}>Settings</button>
            <button className="menu-item" onClick={() => pick(onStartOver)}>Start over</button>
            <button className="menu-item" onClick={() => pick(onAbout)}>About Whim</button>
          </nav>
        </>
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
