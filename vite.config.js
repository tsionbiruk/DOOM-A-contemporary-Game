import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// HTTPS is needed so phones allow motion sensors (shake) during development.
// Your phone will warn about the certificate the first time: choose "proceed / visit anyway".
export default defineConfig({
  base: './',
  plugins: [basicSsl()],
  server: { host: true },
});
