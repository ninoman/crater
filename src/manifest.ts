import { defineManifest } from '@crxjs/vite-plugin';
import pkg from '../package.json' with { type: 'json' };
import { DEV_KEY } from './devKey';
import { BANDCAMP_MATCHES } from './shared/bandcampHosts';

export type Browser = 'chrome' | 'firefox';

const WORKER = 'src/background/index.ts';

// Firefox MV3 has no extension service workers, only event pages (decisions §26).
// 142 is the first version (desktop and Android) that reads data_collection_permissions,
// which AMO requires on new listings.
const firefox = {
  background: { scripts: [WORKER] },
  browser_specific_settings: {
    gecko: {
      // Permanent once listed on AMO.
      id: 'crater@ninoman',
      strict_min_version: '142.0',
      data_collection_permissions: { required: ['none' as const] },
    },
  },
};

const chrome = {
  background: { service_worker: WORKER, type: 'module' },
};

// devKey pins the Chrome ID for unpacked dev builds (CRATER_DEV_KEY=1); release builds never set it.
export const manifestFor = (browser: Browser, devKey = false) =>
  defineManifest({
    manifest_version: 3,
    name: 'Crater – Music discovery for Bandcamp',
    description:
      'Find your next record through what real Bandcamp fans bought. Picks, crate mates and your year, wrapped. Private and free.',
    version: pkg.version,
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
    // declarativeNetRequest sets the Origin Bandcamp requires on wishlist POSTs (decisions §6).
    // The WithHostAccess variant adds no install warning beyond the Bandcamp host access.
    // unlimitedStorage lifts the per-site IndexedDB cap, so a big scan isn't cut off at a quota
    // (decisions §68). It shows no install or update prompt in Chrome or Firefox 77+.
    permissions: ['storage', 'unlimitedStorage', 'alarms', 'declarativeNetRequestWithHostAccess'],
    host_permissions: BANDCAMP_MATCHES,
    // Cover art for Wrapped, asked for on its first open (decisions §44), and its music for a
    // slide's video (§46) or a track's BPM (§72). Optional, so an update doesn't disable Crater for existing users.
    optional_host_permissions: ['https://f4.bcbits.com/*', 'https://t4.bcbits.com/*'],
    content_scripts: [
      {
        matches: BANDCAMP_MATCHES,
        js: ['src/content/index.tsx'],
        run_at: 'document_idle',
      },
    ],
    action: {
      default_popup: 'src/popup/index.html',
      default_title: 'Crater',
      default_icon: {
        16: 'icons/icon-16.png',
        32: 'icons/icon-32.png',
      },
    },
    ...(browser === 'firefox' ? firefox : chrome),
    ...(devKey && browser === 'chrome' ? { key: DEV_KEY } : {}),
  });
