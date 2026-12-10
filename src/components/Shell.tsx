import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import chevron from '../assets/brand/chevron.svg';
import { Wordmark } from './Wordmark';
import { QuickTime } from './QuickTime';
import { EditProfile, Profile } from './Profile';
import { Notifications } from './Notifications';
import { Settings } from '../screens/Settings';
import stackOff from '../assets/nav/stack-off.svg';
import stackOn from '../assets/nav/stack-on.svg';
import savedOn from '../assets/nav/saved-on.svg';
import whimsOn from '../assets/nav/whims-on.svg';
import savedOff from '../assets/nav/saved-off.svg';
import whimsOff from '../assets/nav/whims-off.svg';
import './shell.css';
import './nav.css';

export type Route = 'today' | 'shelf' | 'paths' | 'history' | 'whims' | 'settings';

type TabId = 'today' | 'shelf' | 'whims';

// The tab bar (Figma 139:2415): Stack, Saved, Whims (Paths was dropped).
const TABS: { id: TabId; label: string; icon: string; on: string }[] = [
  { id: 'today', label: 'My stack', icon: stackOff, on: stackOn },
  { id: 'shelf', label: 'Saved', icon: savedOff, on: savedOn },
  { id: 'whims', label: 'Whims', icon: whimsOff, on: whimsOn },
];

// tabs sit 90px apart; the sage pill is 73 wide, 7.5px in from its tab's edge
const TAB_STEP = 90;
const DOT_X = 7.5;

// the bar's outline (Figma 270:2882): three bulbs joined by narrow necks, 268×48
export const TABBAR_PATH =
  'M66.72 0C75.21 0 82.67 4.41 86.93 11.05C88.01 12.73 91.46 12.73 92.53 11.05C96.8 4.41 104.26 0 112.74 0H155.47C163.95 0 171.41 4.4 175.68 11.05C176.74 12.7 180.01 12.7 181.07 11.05C185.34 4.4 192.79 0 201.28 0H244C257.25 0 268 10.75 268 24C268 37.25 257.25 48 244 48H201.28C192.79 48 185.34 43.6 181.07 36.95C180.01 35.3 176.74 35.3 175.68 36.95C171.41 43.6 163.95 48 155.47 48H112.74C104.26 48 96.8 43.59 92.53 36.95C91.46 35.27 88.01 35.27 86.93 36.95C82.67 43.59 75.21 48 66.72 48H24C10.75 48 0 37.25 0 24C0 10.75 10.75 0 24 0H66.72Z';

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
  // the sage fill behind the current tab: two soft dots blended into one liquid shape (the goo filter below). Changing
  // tabs, the front dot sets off first and the back one follows, so a thin waist stretches between them; each dot
  // shrinks as it passes a neck, so the fill never touches the bar's outline
  const tabIndex = TABS.findIndex((t) => t.id === current);
  const lastTab = useRef(tabIndex);
  const leadDot = useRef<HTMLSpanElement>(null);
  const trailDot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const from = lastTab.current;
    if (tabIndex >= 0) lastTab.current = tabIndex;
    if (from < 0 || tabIndex < 0 || from === tabIndex) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = (i: number) => i * TAB_STEP + DOT_X;
    const d = Math.abs(tabIndex - from);
    const at = (f: number) => x(from) + (x(tabIndex) - x(from)) * f;
    const frames: Keyframe[] = [{ offset: 0, transform: `translateX(${x(from)}px) scale(1)` }];
    for (let m = 0; m < d; m++) {
      const f = (m + 0.5) / d; // crossing a neck: small enough to slip through it
      frames.push({ offset: f, transform: `translateX(${at(f)}px) scale(0.42, 0.5)` });
      if (m < d - 1) frames.push({ offset: (m + 1) / d, transform: `translateX(${at((m + 1) / d)}px) scale(0.8)` });
    }
    frames.push({ offset: 1, transform: `translateX(${x(tabIndex)}px) scale(1)` });
    const timing = { duration: 380 + 120 * (d - 1), easing: 'cubic-bezier(0.55, 0, 0.3, 1)', fill: 'backwards' as const };
    const a1 = leadDot.current?.animate(frames, timing);
    const a2 = trailDot.current?.animate(frames, { ...timing, delay: 120 });
    return () => {
      a1?.cancel();
      a2?.cancel();
    };
  }, [tabIndex]);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  // a screen inside the menu (Settings, Notifications, Edit profile): slides in over it from the right, and back out
  const [sub, setSub] = useState<'settings' | 'notifications' | 'profile' | null>(null);
  const [subLeaving, setSubLeaving] = useState(false);
  const closeSub = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setSub(null); return; }
    setSubLeaving(true);
    window.setTimeout(() => { setSub(null); setSubLeaving(false); }, 340);
  };
  // the menu stays on screen while it slides back out to the right
  const [menuShown, setMenuShown] = useState(menu);
  const [menuLeaving, setMenuLeaving] = useState(false);
  useEffect(() => {
    if (menu) { setMenuShown(true); setMenuLeaving(false); return; }
    if (!menuShown) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setMenuShown(false); return; }
    setMenuLeaving(true);
    const t = window.setTimeout(() => { setMenuShown(false); setMenuLeaving(false); setSub(null); }, 340);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);
  const close = () => {
    setMenu(false);
    menuBtn.current?.focus();
  };
  useEffect(() => {
    if (!menu) return;
    firstItem.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (sub === 'settings') return; // Settings asks first if there are unsaved changes
      if (sub) closeSub();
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
      {menuShown && (
        <nav id="app-menu" className={`menu-page${menuLeaving ? ' is-leaving' : ''}`} aria-labelledby="menu-h" {...(menuLeaving ? { inert: '' } : {})}>
          <div className="menu-top">
            <button className="menu-back" onClick={close} aria-label="Back">
              <img src={chevron} width={7.33} height={12.83} alt="" />
            </button>
            <h1 id="menu-h" className="menu-title">Menu</h1>
          </div>

          <Profile onEdit={() => setSub('profile')} />

          <ul className="menu-group">
            <li>
              <button ref={firstItem} className="menu-row" onClick={() => setSub('settings')}>
                <span className="menu-row-label">Settings</span>
                <img src={chevron} width={7.33} height={12.83} alt="" />
              </button>
            </li>
            <li>
              <button className="menu-row" onClick={() => setSub('notifications')}>
                <span className="menu-row-label">Notifications</span>
                <img src={chevron} width={7.33} height={12.83} alt="" />
              </button>
            </li>
            <li>
              <button className="menu-row" onClick={onAbout}>
                <span className="menu-row-label">About Whim</span>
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
      {menu && sub && (
        <div className={`menu-sub-wrap${subLeaving ? ' is-leaving' : ''}`} {...(subLeaving ? { inert: '' } : {})}>
          {sub === 'settings' && (
            <div className="menu-page menu-sub">
              <Settings inMenu onBack={closeSub} />
            </div>
          )}
          {sub === 'notifications' && <Notifications onBack={closeSub} />}
          {sub === 'profile' && <EditProfile onBack={closeSub} />}
        </div>
      )}

      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>

      <nav className={`tabbar${hideTabs ? ' tabbar-hidden' : ''}`} aria-label="Main">
        <svg className="tab-shape" viewBox="0 0 268 48" width="268" height="48" aria-hidden="true">
          <path d={TABBAR_PATH} />
        </svg>
        <svg className="tab-goo-defs" width="0" height="0" aria-hidden="true">
          <filter id="tab-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft" />
            <feColorMatrix in="soft" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
        </svg>
        <span className="tab-goo" aria-hidden="true">
          {tabIndex >= 0 &&
            [leadDot, trailDot].map((r, k) => (
              <span key={k} ref={r} className="tab-dot" style={{ transform: `translateX(${tabIndex * TAB_STEP + DOT_X}px)` }} />
            ))}
        </span>
        {TABS.map(({ id, label, icon, on }, i) => (
          <button
            key={id}
            className="tab"
            style={{ ['--i' as string]: i }}
            aria-current={current === id ? 'page' : undefined}
            aria-label={label}
            onClick={() => onNavigate(id)}
          >
            <img className="tab-icon" src={icon} alt="" />
            <img className="tab-icon tab-icon-on" src={on} alt="" />
          </button>
        ))}
      </nav>
    </div>
  );
}
