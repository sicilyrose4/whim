import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // listen on all addresses: works for localhost/127.0.0.1 and lets a phone on the same Wi-Fi open it
  server: { host: true, port: 5190, strictPort: true },
});
