import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // the live site is served from sicilyrose4.github.io/whim/
  base: command === 'build' ? '/whim/' : '/',
  // listen on all addresses: works for localhost/127.0.0.1 and lets a phone on the same Wi-Fi open it
  server: { host: true, port: 5190, strictPort: true },
}));
