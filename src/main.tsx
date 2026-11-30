import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StateProvider } from './lib/state';
import App from './App';
import { PhoneFrame, showFrame } from './PhoneFrame';
import './styles/global.css';

{
  const m = new Date().getMonth();
  document.documentElement.dataset.season = m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showFrame() ? (
      <PhoneFrame />
    ) : (
      <StateProvider>
        <App />
      </StateProvider>
    )}
  </StrictMode>,
);
