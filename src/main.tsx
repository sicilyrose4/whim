import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StateProvider } from './lib/state';
import App from './App';
import { PhoneFrame, showFrame } from './PhoneFrame';
import './styles/global.css';
import './lib/sheetMotion';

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
