import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// React client lives in ./client and is built into ./client/dist,
// which the Express server serves on the same port (5000).
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
