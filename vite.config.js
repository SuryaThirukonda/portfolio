import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    /* public/assets holds screenshots and the résumé; keep the bundle out of it. */
    assetsDir: '_app',
    target: 'es2020',
    chunkSizeWarningLimit: 700
  },
  server: { port: 5178 },
  preview: { port: 5178 }
});
