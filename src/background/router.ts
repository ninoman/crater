import { db } from '../db';
import { BANDCAMP_MATCHES } from '../shared/bandcampHosts';
import { broadcastToTabs, type MessageHandlers } from '../shared/messages';
import { loadSettings } from '../shared/settings';
import { bpmHandlers } from './bpm';
import { getCatalog } from './catalog';
import { backupHandlers } from './backupHandlers';
import { getDiagnostics } from './diagnostics';
import { followingHandlers } from './followingHandlers';
import { hideHeardHandlers } from './hideHeardHandlers';
import { followsHandlers } from './follows/handlers';
import { fetchJson, fetchText } from './http';
import { getSyncStatus, onPageSeen, startSync } from './meSync';
import { getPageBadges } from './pageBadges';
import { freeUpSpace } from './maintenance';
import { getCardPreview, getReleasePreview } from './preview';
import { getStorageUsage } from './storageUsage';
import {
  getAlsoBought,
  getForYou,
  getCrateMateStanding,
  getCrateMateStandings,
  getCrateMatesLatest,
  getCrateMatesResult,
} from './recommend';
import {
  clearScanData,
  getScannerStatus,
  openRelease,
  pauseScanner,
  resumeScanner,
  retryBrokenParser,
} from './scanner';
import { cartHandlers } from './cartHandlers';
import { itemListHandlers } from './itemListHandlers';
import { stackHandlers } from './stackHandlers';
import { stackDeps } from './stacks';
import { getWrappedAudio } from './wrapped/audio';
import { getWrappedWait } from './wrapped/wait';
import { bandImages } from './wrapped/bandImages';
import { wrappedBuilder } from './wrapped/build';
import { openWrapped } from './wrapped/entry';
import { logError, logStepError } from './errorLog';

const wrapped = wrappedBuilder(db, Date.now);
const getBandImages = bandImages(db, fetchJson);

export const handlers: MessageHandlers = {
  ping: () => ({ version: chrome.runtime.getManifest().version }),
  pageSeen: async ({ viewer, purchaseConfirmation, ownProfile }) => {
    await onPageSeen(viewer, purchaseConfirmation, ownProfile);
    return null;
  },
  // The sender gets it back too, and ignores it: it isn't older than its own.
  playStarted: async ({ at }) => {
    await broadcastToTabs(BANDCAMP_MATCHES, 'playStarted', { at });
    return null;
  },
  getSyncStatus: () => getSyncStatus(),
  resync: () => {
    void startSync('full');
    return null;
  },
  releaseOpened: ({ item }, sender) => openRelease(item, sender.tab?.id),
  getScannerStatus: () => getScannerStatus(),
  getDiagnostics: () => getDiagnostics(),
  getAlsoBought: ({ itemKey, ...prefs }) => getAlsoBought(itemKey, prefs),
  getCatalog: (request) => getCatalog(request),
  // Read per preview, so a saved change applies from the next release played.
  getPreview: async ({ url, recommendation, card }) =>
    card
      ? getCardPreview(db, { fetchJson, fetchText }, url, card)
      : getReleasePreview(
          db,
          { fetchJson, fetchText },
          url,
          recommendation ? (await loadSettings()).previewStartTrack : 'first',
        ),
  ...bpmHandlers(db),
  ...hideHeardHandlers(db),
  getCrateMates: () => getCrateMatesResult(),
  getCrateMateStanding: ({ fanId }) => getCrateMateStanding(db, fanId),
  getCrateMateStandings: ({ fanIds }) => getCrateMateStandings(db, fanIds),
  getPageBadges: ({ links }) => getPageBadges(db, links),
  getForYou: ({ mode, hideHeard }) => getForYou(mode, hideHeard),
  getWrapped: ({ year }) =>
    wrapped.get(year).catch((error: unknown) => {
      void logStepError('wrapped-build', error);
      throw error;
    }),
  getWrappedWait: () => getWrappedWait(),
  getWrappedAudio: ({ releases, avoid }) =>
    getWrappedAudio((url) => getReleasePreview(db, { fetchJson, fetchText }, url), releases, avoid),
  getBandImages: ({ bandIds }) => getBandImages(bandIds),
  logWrappedError: async ({ source, name, message }) => {
    await logError({ at: Date.now(), source, name, message });
    return null;
  },
  getCrateMatesLatest: ({ hideHeard }) => getCrateMatesLatest(hideHeard),
  ...followingHandlers(db, stackDeps.forgetStacks),
  ...cartHandlers(db, fetchJson, fetchText),
  ...itemListHandlers(db, async () => (await loadSettings()).topCrateMatesK, fetchJson, fetchText),
  ...backupHandlers(db),
  pauseScanner: async () => {
    await pauseScanner();
    return null;
  },
  resumeScanner: async () => {
    await resumeScanner();
    return null;
  },
  retryBrokenParser: async () => {
    await retryBrokenParser();
    return null;
  },
  clearAllData: async () => {
    await clearScanData();
    return null;
  },
  getStorageUsage: () => getStorageUsage(),
  freeUpSpace: ({ keepDays }) => freeUpSpace(keepDays),
  ...followsHandlers(db),
  ...stackHandlers(db, stackDeps),
  openWrapped: () => openWrapped(),
};
