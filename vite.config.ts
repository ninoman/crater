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
    // Pages the manifest doesn't name: the worker opens Wrapped with chrome.tabs.create (D44).
    rollupOptions: { input: { wrapped: 'src/wrapped/index.html' } },
    // Our targets support modulepreload; a second page would otherwise add the polyfill to the popup.
    modulePreload: { polyfill: false },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
  },
});
