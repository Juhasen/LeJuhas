import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    maxWorkers: 2,
    testTimeout: 15_000,
    setupFiles: './src/test/setup.ts',
    globals: false,
  },
});
