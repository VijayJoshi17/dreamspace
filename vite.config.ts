import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths let the build be served from any folder.
  base: './',
  plugins: [react()],
  // three.js alone is larger than the default warning threshold.
  build: { chunkSizeWarningLimit: 1600 },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
