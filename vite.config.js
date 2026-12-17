import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    sourcemap: false,
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
  esbuild: { drop: ['console', 'debugger'], legalComments: 'none' },
  server: { host: true },
});
