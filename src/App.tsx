import { useEffect, useState } from 'react';
import { useApp } from './lib/state';
import { availableStep, isPathDone, isWhimReady } from './lib/actions';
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
  const { state, day } = useApp();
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
    paths: state.paths.filter((p) => !isPathDone(p) && availableStep(p, day) !== null).length,
    whims: state.whims.filter((w) => isWhimReady(w.createdDay, day) && day - w.createdDay <= 3 && !w.pathStarted).length,
  };

  if (!state.onboarded) return <Onboarding />;

  return (
    <Shell route={route} onNavigate={navigate} onCapture={() => setCaptureOpen(true)} badges={badges}>
      {route === 'today' && (
        <Today onGoShelf={() => navigate('shelf')} onGoPaths={() => navigate('paths')} onGoWhims={() => navigate('whims')} />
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
