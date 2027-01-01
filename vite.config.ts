import { crx } from '@crxjs/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { type Browser, manifestFor } from './src/manifest.ts';

// BROWSER=firefox builds the Firefox variant into dist-firefox/.
const browser: Browser = process.env.BROWSER === 'firefox' ? 'firefox' : 'chrome';

export default defineConfig({
  plugins: [
    react(),
    crx({ manifest: manifestFor(browser, process.env.CRATER_DEV_KEY === '1'), browser }),
  ],
  build: {
    target: ['chrome120', 'firefox142'],
    outDir: browser === 'firefox' ? 'dist-firefox' : 'dist',
    // Pages the manifest doesn't name: the worker opens them with chrome.tabs.create (D44, D72).
    rollupOptions: {
      input: { wrapped: 'src/wrapped/index.html', streamAccess: 'src/streamAccess/index.html' },
    },
    // Our targets support modulepreload; a second page would otherwise add the polyfill to the popup.
    modulePreload: { polyfill: false },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    // Tests are CPU-bound (fake-indexeddb, React renders), no real waits: 1-2 s alone but 5x that
    // with a full run or a second one in parallel, so the 5 s default flakes. Not a hang guard.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
