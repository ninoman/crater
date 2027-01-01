// Typed message bus between UI surfaces (content script, popup) and the service worker.
// Add a message by extending MessageMap; both sides get checked types for free.
// Worker-to-tab events go the other way and are listed in EventMap.

import type {
  Cart,
  FanCardPlay,
  FanItemCard,
  ItemKey,
  ReleasePageItem,
  ReleasePreview,
  Viewer,
} from '../bandcamp';
import type { Bpm, StreamAccessAnswer, TrackAudio } from './bpm';
import type { AlsoBoughtPrefs, AlsoBoughtResult } from './alsoBought';
import type { CatalogResult, CatalogWant } from './catalog';
import type { BackupSummary, ImportNotice, ImportRun } from './backupFile';
import type { Diagnostics } from './diagnostics';
import type { ForYouMode, ForYouResult } from './forYou';
import type { HeardSource } from './heard';
import type { HiddenEntry, HideTarget } from './hide';
import type { ForgotOldData, KeepDays, StorageUsage } from './storageUsage';
import type { ListActionSource } from './listActionSource';
import type {
  FollowingRecord,
  FollowingKey,
  FollowKind,
  SyncedFollowing,
  TagRecord,
  TagAction,
  TagImportSummary,
  TagResult,
} from './following';
import type { TagBackup } from './tagBackup';
import type { TagMode } from './tagFilter';
import type { PageBadge, ReleaseRef } from './pageBadges';
import type { ScannerStatus, ScanProgress, StackReadStatus } from './scan';
import type { SyncStatus } from './sync';
import type { CrateMatesResult, CrateMateStanding } from './crateMates';
import type {
  CollectionNote,
  CollectionPostResult,
  CollectionReorderResult,
  Collectors,
  ItemTags,
  ListedItem,
  ListSource,
} from './itemList';
import type { CrateMatesLatestResult } from './crateMatesLatest';
import type { FollowsDigestResult, FollowsDigestVisit } from './followsDigest';
import type { StackMode, StackPicksResult, StackSummary } from './stacks';
import type { WrappedRelease } from './wrapped';
import type { WrappedAudio } from './wrappedAudio';
import type { WrappedResult } from './wrappedResult';
import type { WrappedWait } from './wrappedWait';

type NoPayload = Record<string, never>;

export interface MessageMap {
  ping: { request: NoPayload; response: { version: string } };
  /** Sound started in this tab; `at` is when its user asked for it (decisions §70). */
  playStarted: { request: { at: number }; response: null };
  /** Sent by the content script on every Bandcamp page. */
  pageSeen: {
    request: { viewer: Viewer | null; purchaseConfirmation: boolean; ownProfile: boolean };
    response: null;
  };
  getSyncStatus: { request: NoPayload; response: SyncStatus };
  /** Full re-sync of your collection and wishlist, from the popup. */
  resync: { request: NoPayload; response: null };
  /**
   * A release page opened: save what the page says about it and scan its supporters first.
   * Answers with the progress so far.
   */
  releaseOpened: { request: { item: ReleasePageItem }; response: ScanProgress };
  getScannerStatus: { request: NoPayload; response: ScannerStatus };
  /** Version, scanner state and recent errors, for a bug report. */
  getDiagnostics: { request: NoPayload; response: Diagnostics };
  /** Scores Also bought for a release from what's in the database now. */
  getAlsoBought: {
    request: { itemKey: ItemKey } & Required<AlsoBoughtPrefs>;
    response: AlsoBoughtResult;
  };
  /**
   * The open release's Artist or Label tab (decisions §60). `read` queues the reads still missing;
   * false answers from the cache only.
   */
  getCatalog: {
    request: { kind: CatalogWant['kind']; itemKey: ItemKey; albumBuyers: boolean; read: boolean };
    response: CatalogResult;
  };
  /** A release's streamable tracks, read fresh from its page because stream URLs expire. */
  /** A recommendation starts on the chosen start track; your own music on the first (§63). */
  /** `card`: played from someone's profile, from the card's own track (decisions §69). */
  getPreview: {
    request: { url: string; recommendation: boolean; card?: FanCardPlay };
    response: ReleasePreview;
  };
  // The player's BPM (decisions §72).
  /** A track's saved result, or null if it was never analysed. */
  getTrackBpm: { request: { trackKey: ItemKey }; response: { bpm: Bpm } | null };
  saveTrackBpm: { request: { trackKey: ItemKey; bpm: Bpm }; response: null };
  /** One of three short parts of a track. A tab's next request cancels its last. */
  getTrackAudio: {
    request: { streamUrl: string; duration: number; part: 0 | 1 | 2 };
    response: TrackAudio;
  };
  stopTrackAudio: { request: NoPayload; response: null };
  /** Send it straight from a click, which the browser's question needs. */
  askForStreamAccess: { request: NoPayload; response: StreamAccessAnswer };
  // Hide from recommendations and heard it (decisions §22).
  /** Never recommend this release, artist or label again, in any list. */
  hide: { request: { target: HideTarget }; response: null };
  /** Undoes a hide, from the popup's Hidden list. */
  unhide: { request: { target: HideTarget }; response: null };
  /** Everything hidden, newest first. */
  listHidden: { request: NoPayload; response: HiddenEntry[] };
  /** A play past the threshold, or a manual mark. A track of an album marks the album. */
  markHeard: { request: { itemKey: ItemKey; source: HeardSource }; response: null };
  /** A track played past the threshold. Its release is heard once all its tracks are. */
  markTrackHeard: {
    request: {
      matchKey: ItemKey;
      trackKey: string;
      trackCount: number | null;
      source: 'preview' | 'bandcamp';
    };
    response: { releaseHeard: boolean };
  };
  unmarkHeard: { request: { matchKey: ItemKey }; response: null };
  /** The crate-mates leaderboard as last computed, with the fans' names and avatars. */
  getCrateMates: { request: NoPayload; response: CrateMatesResult };
  /** Releases your top crate mates own and you don't, for the For you tab on your profile. */
  getForYou: {
    request: { mode: ForYouMode; hideHeard: boolean };
    response: ForYouResult;
  };
  /** Your Crater Wrapped for a calendar year (decisions §44), for the Wrapped page. */
  getWrapped: { request: { year: number }; response: WrappedResult };
  /** How far your first sync is, while the Wrapped page waits for it (decisions §52). */
  getWrappedWait: { request: NoPayload; response: WrappedWait };
  /**
   * A stream for one Wrapped slide: the first of its `releases` with a track not in `avoid` (the
   * story's earlier picks). Read fresh because stream URLs expire.
   */
  getWrappedAudio: {
    request: { releases: WrappedRelease[]; avoid: string[] };
    response: WrappedAudio;
  };
  /** Profile pictures of band or label accounts, for Wrapped's labels; null where there's none. */
  getBandImages: {
    request: { bandIds: number[] };
    response: { bandId: number; url: string | null }[];
  };
  /** A Save → Image or Save → Video failure on the Wrapped page, for Copy diagnostics (D53). */
  logWrappedError: {
    request: { source: 'wrapped-save-image' | 'wrapped-save-video'; name: string; message: string };
    response: null;
  };
  /** What your top crate mates bought lately that you don't own, for Crate mates' latest on your profile. */
  getCrateMatesLatest: {
    request: { hideHeard: boolean };
    response: CrateMatesLatestResult;
  };
  /** Where a fan stands on your leaderboard, or null if they aren't on it. */
  getCrateMateStanding: { request: { fanId: number }; response: CrateMateStanding | null };
  /** `getCrateMateStanding` for many fans in one board read. Fans not on the board are left out. */
  getCrateMateStandings: {
    request: { fanIds: number[] };
    response: Record<number, CrateMateStanding>;
  };
  /** Badges for a page's release links, one per link in order; null for an unknown release. */
  getPageBadges: { request: { links: ReleaseRef[] }; response: (PageBadge | null)[] };
  /** Your crate mates who own a release, for the sidebar's "Crate mates who own this" tab. */
  /** Your tags, by name. */
  listTags: { request: NoPayload; response: TagRecord[] };
  /** A name that already exists answers with that tag. */
  createTag: { request: { name: string }; response: TagResult };
  renameTag: { request: { id: number; name: string }; response: TagResult };
  /** Also takes the tag off every following and wishlist item. */
  deleteTag: { request: { id: number }; response: null };
  /** Adds a tag to, or removes it from, many followings at once. Answers with how many changed. */
  assignTag: {
    request: { tagId: number; keys: FollowingKey[]; action: TagAction };
    response: number;
  };
  /** Followings of one kind passing the tag filter, newest first. No tags selected keeps all. */
  listFollowing: {
    request: { kind: FollowKind; tagIds: number[]; mode: TagMode };
    response: FollowingRecord[];
  };
  /** The tag ids on an account you follow, or null when you don't follow it. */
  getFollowTags: {
    request: { kind: FollowKind; id: number };
    response: number[] | null;
  };
  /** A follow made on an account's own page, before the next sync lists it (decisions §21). */
  markFollowed: { request: { account: SyncedFollowing }; response: null };
  /** Marks or clears an unfollow made on the tab or on the account's page. */
  setUnfollowed: {
    request: { key: FollowingKey; unfollowed: boolean };
    response: null;
  };
  /** Your wishlist or collection with your tags, newest first. Empty before your first sync. */
  listItems: { request: { source: ListSource }; response: ListedItem[] };
  /**
   * Saves a new order for your collection on Bandcamp, as dragging a card on your fan page does,
   * then here. `itemKeys` is the releases in their new order.
   */
  reorderCollection: { request: { itemKeys: ItemKey[] }; response: CollectionReorderResult };
  /**
   * Hides a release from your collection on Bandcamp, as its "hide album" link does, or brings it
   * back, then here (decisions §33, §35).
   */
  setCollectionHidden: {
    request: { itemKey: ItemKey; hidden: boolean };
    response: CollectionPostResult;
  };
  /** Saves your note and favourite track on a release in your collection, on Bandcamp then here. */
  editCollectionNote: {
    request: { itemKey: ItemKey; note: CollectionNote };
    response: CollectionPostResult;
  };
  /** Who else has a release, for "appears in N other collections"; null when signed out. */
  getCollectors: { request: { itemKey: ItemKey }; response: Collectors | null };
  /** Your tags on an item you own or wishlisted, or null when it's in neither list. */
  getItemTags: { request: { itemKey: ItemKey }; response: ItemTags | null };
  /** Adds a tag to, or removes it from, many wishlist items at once. Answers with how many changed. */
  assignItemTag: {
    request: { tagId: number; itemKeys: ItemKey[]; action: TagAction };
    response: number;
  };
  /**
   * A heart clicked on a release page, before the next sync sees it. Answers false when we
   * don't know who you are yet, so there's nothing to tag.
   */
  markWishlisted: {
    request: { release: Pick<ReleasePageItem, 'itemKey' | 'albumKey'> };
    response: boolean;
  };
  /** A heart clicked on an item card on someone's profile; like `markWishlisted`. */
  markCardWishlisted: { request: { card: FanItemCard }; response: boolean };
  markUnwishlisted: { request: { itemKey: ItemKey }; response: null };
  /**
   * Adds `release` to your Bandcamp wishlist or takes it off, from a recommendation row or its
   * player, and records it. `url` is a page of it, its album or one of its tracks, for the crumb.
   * `signed-out` when Bandcamp gave no session to post with; `unavailable` for a release on a
   * custom domain whose seller we don't know.
   */
  setWishlisted: {
    request: {
      url: string;
      release: Pick<ReleasePageItem, 'itemKey' | 'albumKey'>;
      wishlisted: boolean;
      source: ListActionSource;
    };
    response: { status: 'done' | 'signed-out' | 'unavailable' };
  };
  /**
   * Adds the digital release `itemKey` to your Bandcamp cart at its minimum price, or takes it
   * out. `url` is its page or one of its tracks'. `free` when it has nothing to pay: open its
   * page instead.
   */
  setInCart: {
    request: { url: string; itemKey: ItemKey; inCart: boolean; source: ListActionSource };
    /** `albumOnly`: the worker opened the album's page in a background tab instead. */
    response: { status: 'done' } | { status: 'albumOnly' } | { status: 'free'; url: string };
  };
  /** The cart a Bandcamp page shows, so lists leave out what's in it. */
  cartSeen: { request: { cart: Cart }; response: null };
  /** The albums and tracks in the cart as last seen; empty before any page showed it. */
  cartKeys: { request: NoPayload; response: ItemKey[] };
  exportTags: { request: NoPayload; response: TagBackup };
  importTags: { request: { backup: TagBackup }; response: TagImportSummary };
  /** Writes a full backup to the staging file (shared/backupStaging.ts); the popup saves it. */
  exportBackup: { request: NoPayload; response: BackupSummary };
  /**
   * Starts replacing the whole database with the staged file the popup wrote, and returns at once:
   * the import runs on in the worker after the popup closes. Refused while one is running.
   */
  importBackup: { request: NoPayload; response: null };
  /** The running import, or how the last one ended; an ended one is reported once, then dropped. */
  getImportRun: { request: NoPayload; response: ImportRun | null };
  /** What startup recovery did about an interrupted import, until dismissed. */
  getImportNotice: { request: NoPayload; response: ImportNotice | null };
  dismissImportNotice: { request: NoPayload; response: null };
  /** Stops the scanner until resumed, from the popup. */
  pauseScanner: { request: NoPayload; response: null };
  resumeScanner: { request: NoPayload; response: null };
  retryBrokenParser: { request: NoPayload; response: null };
  /** Deletes everything Crater has stored except settings. Your collection re-syncs on the next Bandcamp page. */
  clearAllData: { request: NoPayload; response: null };
  /** How much disk the database takes, for the popup's *Free up space* (decisions §68). */
  getStorageUsage: { request: NoPayload; response: StorageUsage };
  /** Runs the daily forget now, keeping `keepDays` of fans, and says what went (decisions §68). */
  freeUpSpace: { request: { keepDays: KeepDays }; response: ForgotOldData };
  // New from your follows (decisions §23).
  /** The digest, with rows found after `previousVisitAt` marked new, heard ones left out if asked. */
  getFollowsDigest: {
    request: { previousVisitAt: number | null; hideHeard: boolean };
    response: FollowsDigestResult;
  };
  /** The tab opened: records the visit, and reads your follows' releases next. */
  followsDigestOpened: { request: NoPayload; response: FollowsDigestVisit };
  /** Hides an account's releases from the digest, or brings them back. */
  setFollowMute: { request: { bandId: number; muted: boolean }; response: null };
  // Stacks (decisions §36). Edits answer false when the stack is gone or refuses the edit.
  /** A stack's picks in its mode. Null when the stack, or its tag, is gone. */
  getStackPicks: {
    request: { stackId: number; hideHeard: boolean };
    response: StackPicksResult | null;
  };
  /** Your stacks (fresh newest first, then stale), then tag stacks that have been opened. */
  listStacks: { request: NoPayload; response: StackSummary[] };
  /** A new own stack. No name takes the first release's artist. */
  createStack: { request: { itemKeys: ItemKey[]; name?: string }; response: StackSummary };
  addStackItem: { request: { stackId: number; itemKey: ItemKey }; response: boolean };
  removeStackItem: { request: { stackId: number; itemKey: ItemKey }; response: boolean };
  /** An own stack with the same releases, named "<name> copy". Works on tag stacks too. */
  duplicateStack: { request: { stackId: number }; response: StackSummary | null };
  renameStack: { request: { stackId: number; name: string }; response: boolean };
  deleteStack: { request: { stackId: number }; response: null };
  /** "Not for this stack": hides a pick in this stack only. */
  setStackMuted: {
    request: { stackId: number; matchKey: ItemKey; muted: boolean };
    response: boolean;
  };
  setStackMode: { request: { stackId: number; mode: StackMode }; response: boolean };
  /** The stack was shown: keeps it from sinking in the picker. */
  markStackOpened: { request: { stackId: number }; response: boolean };
  /** The tag's stack, made on first open. Null when the tag is gone. */
  openTagStack: { request: { tagId: number }; response: StackSummary | null };
  /** "Read these": reads the stack's unread releases within the caps. Null when it's gone. */
  readStack: { request: { stackId: number }; response: StackReadStatus | null };
  /** Opens the Wrapped page in a new tab and ends its promotion (decisions §44). */
  openWrapped: { request: NoPayload; response: null };
}

export type MessageType = keyof MessageMap;
export type MessageRequest<K extends MessageType> = MessageMap[K]['request'];
export type MessageResponse<K extends MessageType> = MessageMap[K]['response'];

interface Envelope<K extends MessageType> {
  type: K;
  payload: MessageRequest<K>;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type MessageHandlers = {
  [K in MessageType]: (
    payload: MessageRequest<K>,
    sender: chrome.runtime.MessageSender,
  ) => Promise<MessageResponse<K>> | MessageResponse<K>;
};

export async function sendMessage<K extends MessageType>(
  type: K,
  payload: MessageRequest<K>,
): Promise<MessageResponse<K>> {
  const envelope: Envelope<K> = { type, payload };
  const result = (await chrome.runtime.sendMessage(envelope)) as Result<MessageResponse<K>>;
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

/** Registers handlers in the service worker. Errors are returned to the sender, not thrown. */
export function listenForMessages(handlers: MessageHandlers): void {
  chrome.runtime.onMessage.addListener((message: Envelope<MessageType>, sender, sendResponse) => {
    const handler = handlers[message.type] as
      | ((payload: unknown, sender: chrome.runtime.MessageSender) => unknown)
      | undefined;
    if (!handler) return false;
    // Called right away: a click carries over to the worker only until the first await (§72).
    const answer = async () => handler(message.payload, sender);
    answer().then(
      (data) => sendResponse({ ok: true, data }),
      (error: unknown) => sendResponse({ ok: false, error: String(error) }),
    );
    return true; // keep the channel open for the async response
  });
}

/** Events the worker pushes to Bandcamp tabs. */
export interface EventMap {
  /** A tab's `playStarted`, passed on to every tab (decisions §70). */
  playStarted: { at: number };
  /** Track streams can be read from now on (decisions §72). */
  streamAccessAllowed: NoPayload;
  scanProgress: ScanProgress;
  /** A watched release was re-scored. */
  alsoBought: AlsoBoughtResult;
  /** Sent with `alsoBought`: the crate mates owning that release, after the same scans. */
  /** New leaderboards are stored. The tab asks for them, so a board isn't sent to every fan page. */
  crateMatesRecomputed: NoPayload;
  /** An Artist or Label tab's catalogue read on; built with the default switches (decisions §60). */
  catalog: CatalogResult;
  /** A reading stack was re-scored as its buyers came in. Tabs showing another stack ignore it. */
  stackPicks: StackPicksResult;
}

export type EventType = keyof EventMap;

interface EventEnvelope<K extends EventType> {
  event: K;
  payload: EventMap[K];
}

function isEventEnvelope(message: unknown): message is EventEnvelope<EventType> {
  return typeof message === 'object' && message !== null && 'event' in message;
}

/**
 * A message to a frozen tab waits until the tab thaws, which can be never. The scan loop awaits
 * broadcasts, so one such tab would stall scanning for good.
 */
export const TAB_MESSAGE_TIMEOUT_MS = 2_000;

/** Sends an event to every open tab matching `urlPatterns`. Tabs without our script are skipped. */
export async function broadcastToTabs<K extends EventType>(
  urlPatterns: string[],
  event: K,
  payload: EventMap[K],
): Promise<void> {
  const envelope: EventEnvelope<K> = { event, payload };
  // Frozen and discarded tabs can't run our listener anyway. `frozen` is filtered here, not in
  // the query: Firefox has no such tab property and rejects the whole query (decisions §26).
  const tabs = await chrome.tabs.query({ url: urlPatterns, discarded: false });
  await Promise.all(
    tabs.map(async ({ id, frozen }) => {
      if (id === undefined || frozen) return;
      // A tab opened before the extension loaded has no listener; that's fine. The timeout
      // covers a tab that freezes between the query and the send.
      await Promise.race([
        chrome.tabs.sendMessage(id, envelope),
        new Promise((resolve) => setTimeout(resolve, TAB_MESSAGE_TIMEOUT_MS)),
      ]).catch(() => undefined);
    }),
  );
}

/** Listens for one kind of worker event in a content script. Returns an unsubscribe function. */
export function onWorkerEvent<K extends EventType>(
  event: K,
  listener: (payload: EventMap[K]) => void,
): () => void {
  const handle = (message: unknown) => {
    if (isEventEnvelope(message) && message.event === event) {
      listener(message.payload as EventMap[K]);
    }
  };
  chrome.runtime.onMessage.addListener(handle);
  return () => chrome.runtime.onMessage.removeListener(handle);
}
