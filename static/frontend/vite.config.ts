import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Forge serves the built files from a sub-path, so assets must use relative URLs.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@contracts': fileURLToPath(new URL('../../shared/contracts', import.meta.url)),
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
