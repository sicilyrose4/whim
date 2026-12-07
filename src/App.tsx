import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from './lib/state';
import { SEARCH_VERSION, searchWhim } from './lib/searching';
import { askConfirm } from './lib/confirm';
import { ConfirmHost } from './components/ConfirmHost';
import { Onboarding } from './onboarding/Onboarding';
import { Shell, type Route } from './components/Shell';
import { Today } from './screens/Today';
import { Settings } from './screens/Settings';
import { FinishDialog } from './components/FinishDialog';
import { Shelf } from './screens/Shelf';
import { Whims } from './screens/Whims';
import { CaptureSheet } from './components/CaptureSheet';
import { GrowScreen } from './components/GrowScreen';
import type { PlantFrom } from './components/CaptureSheet';
import { SaveLinkSheet } from './components/SaveLinkSheet';
import { findUrl } from './lib/saveLink';
import { getItem } from './lib/library';
import { About } from './components/About';

const ROUTES: Route[] = ['today', 'shelf', 'history', 'whims', 'settings'];

function readHash(): Route {
  const h = window.location.hash.replace('#/', '').split('?')[0] as Route;
  return ROUTES.includes(h) ? h : 'today';
}

/** A link handed to Whim from outside: the phone's share sheet (?url= / ?text=) or a bookmarklet or Shortcut (#/save?url=). */
let sharedOnce: string | null | undefined; // read once: React may run start-up code twice in development
function readSharedLink(): string | null {
  if (sharedOnce !== undefined) return sharedOnce;
  const search = new URLSearchParams(window.location.search);
  const hashQuery = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const isSave = window.location.hash.startsWith('#/save') || search.has('url') || search.has('text');
  if (!isSave) return (sharedOnce = null);
  const url =
    findUrl(hashQuery.get('url')) ?? findUrl(search.get('url')) ?? findUrl(search.get('text')) ?? findUrl(search.get('title'));
  // tidy the address bar so a reload doesn't save it twice
  history.replaceState(null, '', `${window.location.pathname}#/shelf`);
  sharedOnce = url;
  return url;
}

export default function App() {
  const { state, dispatch } = useApp();
  // a link shared to Whim opens Saved with it already saving
  const [shared, setShared] = useState(readSharedLink);
  const [saveLinkOpen, setSaveLinkOpen] = useState(() => shared !== null);
  const [route, setRoute] = useState<Route>(() => (shared ? 'shelf' : readHash()));
  const [captureOpen, setCaptureOpen] = useState(false);
  // a whim just caught: its planting screen, over Whims, until the results are revealed
  const [growing, setGrowing] = useState<{ id: string; text: string; from?: PlantFrom } | null>(null);
  const endGrow = useCallback(() => setGrowing(null), []);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Each screen gets its own tab title (also announced by screen readers on navigation).
  useEffect(() => {
    const names: Record<Route, string> = { today: 'My stack', shelf: 'Saved', paths: 'Paths', history: 'History', whims: 'Whims', settings: 'Settings' };
    document.title = state.onboarded ? `${names[route]} · Whim` : 'Whim · Follow a passing curiosity';
  }, [route, state.onboarded]);

  // A whim with nothing found (caught offline, say) gets one more search per visit.
  const retried = useRef(new Set<string>());
  useEffect(() => {
    for (const w of state.whims) {
      // nothing found, everything found has since gone, or found by an older, weaker search: search again
      const fine = w.matchedItemIds.some((id) => getItem(id)) && w.searchV === SEARCH_VERSION;
      if (fine || retried.current.has(w.id)) continue;
      retried.current.add(w.id);
      searchWhim(w.id, w.text, state, dispatch, 3600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.whims]);

  const navigate = (r: Route) => {
    window.location.hash = `/${r}`;
    setRoute(r);
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  const logOut = () => {
    setMenuOpen(false);
    dispatch({ type: 'patch', patch: { signedOut: true } });
    window.location.hash = '/today';
  };

  const deleteAccount = async () => {
    if (
      await askConfirm({
        title: 'Delete your account?',
        body: 'This erases your name, interests, saved pieces, whims, notes and comments. It can’t be undone.',
        yes: 'Delete',
        danger: true,
      })
    ) {
      setMenuOpen(false);
      dispatch({ type: 'reset' });
      window.location.hash = '/today';
    }
  };

  if (!state.onboarded) return <Onboarding />;
  if (state.signedOut) return <Onboarding returning />;

  return (
    <Shell
      route={route}
      onNavigate={navigate}
      onLogOut={logOut}
      onDeleteAccount={deleteAccount}
      onAbout={() => setAboutOpen(true)}
      menu={menuOpen}
      onMenu={setMenuOpen}
      hideTabs={route === 'settings'}
    >
      {route === 'today' && <Today />}
      {(route === 'shelf' || route === 'history') && (
        <Shelf onSaveLink={() => setSaveLinkOpen(true)} />
      )}
      {route === 'whims' && <Whims onCapture={() => setCaptureOpen(true)} />}
      {route === 'settings' && <Settings
          onBack={() => {
            // back out of Settings lands on the menu again, like a stack of screens
            if (window.history.length > 1) window.history.back();
            else navigate('today');
            setMenuOpen(true);
          }}
        />}
      <FinishDialog />
      <About open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <ConfirmHost />
      <CaptureSheet
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onPlant={(id, text, from) => {
          navigate('whims');
          setGrowing({ id, text, from });
        }}
      />
      {growing && <GrowScreen key={growing.id} whimId={growing.id} text={growing.text} from={growing.from} onDone={endGrow} />}
      <SaveLinkSheet open={saveLinkOpen} initialUrl={shared ?? undefined} onClose={() => {
          setSaveLinkOpen(false);
          setShared(null);
        }}
      />
    </Shell>
  );
}
