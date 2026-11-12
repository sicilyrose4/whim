import { useEffect, useRef, useState } from 'react';
import { useApp } from './lib/state';
import { isWhimReady, settleWhimSearch } from './lib/actions';
import { webGenerator } from './lib/generator';
import { Onboarding } from './onboarding/Onboarding';
import { Shell, type Route } from './components/Shell';
import { Today } from './screens/Today';
import { Settings } from './screens/Settings';
import { FinishDialog } from './components/FinishDialog';
import { Shelf } from './screens/Shelf';
import { Paths } from './screens/Paths';
import { Whims } from './screens/Whims';
import { CaptureSheet } from './components/CaptureSheet';
import type { Whim } from './lib/types';

const ROUTES: Route[] = ['today', 'shelf', 'paths', 'history', 'whims', 'settings'];

function readHash(): Route {
  const h = window.location.hash.replace('#/', '') as Route;
  return ROUTES.includes(h) ? h : 'today';
}

export default function App() {
  const { state, day, dispatch } = useApp();
  const [route, setRoute] = useState<Route>(readHash);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [pathSeed, setPathSeed] = useState<{ topic: string; whimId: string } | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Each screen gets its own tab title (also announced by screen readers on navigation).
  useEffect(() => {
    const names: Record<Route, string> = { today: 'My stack', shelf: 'Shelf', paths: 'Paths', history: 'History', whims: 'Whims', settings: 'Settings' };
    document.title = state.onboarded ? `${names[route]} · Whim` : 'Whim · Follow a passing curiosity';
  }, [route, state.onboarded]);

  // Whims caught with the finder on search the web in the background. A search that couldn't
  // reach the finder stays pending and is tried again on the next visit.
  const searching = useRef(new Set<string>());
  useEffect(() => {
    if (!webGenerator) return;
    for (const w of state.whims) {
      if (w.search !== 'pending' || searching.current.has(w.id)) continue;
      searching.current.add(w.id);
      webGenerator.searchWhim(w.text, state).then((ids) => {
        if (ids) dispatch({ type: 'update', fn: settleWhimSearch(w.id, ids) });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.whims]);

  const navigate = (r: Route) => {
    window.location.hash = `/${r}`;
    setRoute(r);
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  const makePath = (w: Whim) => {
    setPathSeed({ topic: w.text, whimId: w.id });
    navigate('paths');
  };

  // quiet counts beside nav items
  const badges = {
    whims: state.whims.filter((w) => isWhimReady(w) && day - w.createdDay <= 3 && !w.pathStarted).length,
  };

  if (!state.onboarded) return <Onboarding />;

  return (
    <Shell route={route} onNavigate={navigate} onCapture={() => setCaptureOpen(true)} badges={badges}>
      {route === 'today' && (
        <Today onGoShelf={() => navigate('shelf')} onGoWhims={() => navigate('whims')} />
      )}
      {route === 'shelf' && <Shelf view="saved" onGoToday={() => navigate('today')} />}
      {route === 'history' && <Shelf view="finished" onGoToday={() => navigate('today')} />}
      {route === 'paths' && <Paths seed={pathSeed} onSeedUsed={() => setPathSeed(null)} />}
      {route === 'whims' && <Whims onCapture={() => setCaptureOpen(true)} onMakePath={makePath} />}
      {route === 'settings' && <Settings />}
      <FinishDialog />
      <CaptureSheet open={captureOpen} onClose={() => setCaptureOpen(false)} />
    </Shell>
  );
}
