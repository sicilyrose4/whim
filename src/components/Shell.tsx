import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import chevron from '../assets/brand/chevron.svg';
import { Wordmark } from './Wordmark';
import { QuickTime } from './QuickTime';
import { EditProfile, Profile } from './Profile';
import { Notifications } from './Notifications';
import stackOff from '../assets/nav/stack-off.svg';
import savedOff from '../assets/nav/saved-off.svg';
import whimsOff from '../assets/nav/whims-off.svg';
import './shell.css';
import './nav.css';

export type Route = 'today' | 'shelf' | 'paths' | 'history' | 'whims' | 'settings';

type TabId = 'today' | 'shelf' | 'whims';

// The tab bar (Figma 139:2415): Stack, Saved, Whims (Paths was dropped).
const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'today', label: 'My stack', icon: stackOff },
  { id: 'shelf', label: 'Saved', icon: savedOff },
  { id: 'whims', label: 'Whims', icon: whimsOff },
];

const tabFor = (r: Route): TabId | null => (r === 'history' ? 'shelf' : r === 'settings' || r === 'paths' ? null : r);

interface Props {
  route: Route;
  onNavigate: (r: Route) => void;
  onLogOut: () => void;
  onDeleteAccount: () => void;
  onAbout: () => void;
  /** the ☰ menu, a full screen of its own */
  menu: boolean;
  onMenu: (open: boolean) => void;
  /** hide the tab bar (e.g. while a sheet covers the bottom of the screen) */
  hideTabs?: boolean;
  children: ReactNode;
}

export function Shell({ route, onNavigate, onLogOut, onDeleteAccount, onAbout, menu, onMenu: setMenu, hideTabs, children }: Props) {
  const current = tabFor(route);
  // which way the fill is travelling, so its front edge can lead and its back edge follow
  const tabIndex = TABS.findIndex((t) => t.id === current);
  const lastTab = useRef(tabIndex);
  const lastDir = useRef<'left' | 'right'>('right');
  const tabDir: 'left' | 'right' =
    tabIndex >= 0 && lastTab.current >= 0 && tabIndex !== lastTab.current ? (tabIndex > lastTab.current ? 'right' : 'left') : lastDir.current;
  useEffect(() => {
    lastDir.current = tabDir;
    if (tabIndex >= 0) lastTab.current = tabIndex;
  }, [tabIndex, tabDir]);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  const [sub, setSub] = useState<'notifications' | 'profile' | null>(null);
  const close = () => {
    setSub(null);
    setMenu(false);
    menuBtn.current?.focus();
  };
  useEffect(() => {
    if (!menu) return;
    firstItem.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (sub) setSub(null);
      else close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, sub]);


  return (
    <div className={`shell shell-${route}`}>
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="topbar">
        {route === 'today' && <QuickTime />}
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

          <Profile onEdit={() => setSub('profile')} />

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
              <button className="menu-row" onClick={() => setSub('notifications')}>
                <span>
                  <span className="menu-row-label">Notifications</span>
                  <span className="menu-row-sub">Your stack and whims</span>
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
              <button className="menu-row menu-row-quiet" onClick={onLogOut}>
                <span className="menu-row-label">Log out</span>
              </button>
            </li>
            <li>
              <button className="menu-row menu-row-quiet menu-row-danger" onClick={onDeleteAccount}>
                <span className="menu-row-label">Delete account</span>
              </button>
            </li>
          </ul>
        </nav>
      )}
      {menu && sub === 'notifications' && <Notifications onBack={() => setSub(null)} />}
      {menu && sub === 'profile' && <EditProfile onBack={() => setSub(null)} />}

      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>

      <nav className={`tabbar${hideTabs ? ' tabbar-hidden' : ''}`} aria-label="Main">
        {/* the dark fill behind the current tab; it flows to a new tab through the narrow necks between the pills */}
        <span className="tab-track" aria-hidden="true">
          {tabIndex >= 0 && <span className="tab-blob" data-dir={tabDir} style={{ ['--i' as string]: tabIndex }} />}
        </span>
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            className="tab"
            aria-current={current === id ? 'page' : undefined}
            aria-label={label}
            onClick={() => onNavigate(id)}
          >
            <img className="tab-icon" src={icon} alt="" />
          </button>
        ))}
      </nav>
    </div>
  );
}
