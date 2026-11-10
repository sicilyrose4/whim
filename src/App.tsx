import { useEffect, useState } from 'react';
import { useApp } from './lib/state';
import { Onboarding } from './onboarding/Onboarding';
import { Shell, type Route } from './components/Shell';
import { Today } from './screens/Today';
import { Placeholder } from './screens/Placeholder';
import { Settings } from './screens/Settings';
import { FinishDialog } from './components/FinishDialog';

const ROUTES: Route[] = ['today', 'shelf', 'paths', 'whims', 'settings'];

function readHash(): Route {
  const h = window.location.hash.replace('#/', '') as Route;
  return ROUTES.includes(h) ? h : 'today';
}

export default function App() {
  const { state } = useApp();
  const [route, setRoute] = useState<Route>(readHash);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (r: Route) => {
    window.location.hash = `/${r}`;
    setRoute(r);
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  if (!state.onboarded) return <Onboarding />;

  return (
    <Shell route={route} onNavigate={navigate} onCapture={() => navigate('whims')}>
      {route === 'today' && <Today onGoShelf={() => navigate('shelf')} />}
      {route === 'shelf' && <Placeholder title="Shelf" stage={3} note="Everything you save for later, with format and length filters." />}
      {route === 'paths' && <Placeholder title="Paths" stage={4} note="Name a curiosity, get five pieces, one a day." />}
      {route === 'whims' && <Placeholder title="Whims" stage={5} note="Quick capture for passing questions; they come back tomorrow with something to explore." />}
      {route === 'settings' && <Settings />}
      <FinishDialog />
    </Shell>
  );
}
