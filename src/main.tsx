import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StateProvider } from './lib/state';
import App from './App';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StateProvider>
      <App />
    </StateProvider>
  </StrictMode>,
);
