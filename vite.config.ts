import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    maxWorkers: 2,
    setupFiles: './src/test/setup.ts',
    globals: false,
    // Cold lazy-view transforms are slow while the RTP simulation runs in parallel.
    testTimeout: 20_000,
  },
});
