// Small stacks for the Stack tab's tests.

import type { ItemKey } from '../../bandcamp';
import type { StackReadStatus } from '../../shared/scan';
import type {
  StackPickRow,
  StackPicksResult,
  StackReleaseView,
  StackSummary,
} from '../../shared/stacks';

export function status(over: Partial<StackReadStatus> = {}): StackReadStatus {
  return {
    releases: {},
    ready: 3,
    reading: 0,
    unread: 0,
    ahead: 0,
    waitingForBudget: false,
    buyersLeft: 0,
    ...over,
  };
}

export function release(itemKey: ItemKey, over: Partial<StackReleaseView> = {}): StackReleaseView {
  return {
    itemKey,
    title: `Title ${itemKey}`,
    artist: 'Artist',
    url: `https://x.bandcamp.com/album/${itemKey}`,
    coverUrl: null,
    read: 'ready',
    thin: false,
    skipped: false,
    noBuyers: false,
    ...over,
  };
}

export function pick(matchKey: ItemKey, over: Partial<StackPickRow> = {}): StackPickRow {
  return {
    matchKey,
    title: `Pick ${matchKey}`,
    artist: 'Someone',
    label: null,
    url: `https://y.bandcamp.com/album/${matchKey}`,
    coverUrl: null,
    followed: null,
    heard: false,
    hide: { band: { kind: 'band', bandId: 1, name: 'Someone' }, label: null },
    agreeing: 2,
    viaCovers: [null, null],
    buyers: 7,
    ...over,
  };
}

export function picks(over: Partial<StackPicksResult> = {}): StackPicksResult {
  return {
    stackId: 1,
    name: 'Late night dub',
    kind: 'own',
    mode: 'common-ground',
    releases: [release('a1'), release('a2'), release('a3')],
    counted: 3,
    rows: [pick('a101'), pick('a102')],
    lately: null,
    status: status(),
    everythingFiltered: false,
    ...over,
  };
}

export function summary(over: Partial<StackSummary> = {}): StackSummary {
  return {
    id: 1,
    name: 'Late night dub',
    releases: 3,
    mode: 'common-ground',
    openedAt: 0,
    updatedAt: 0,
    status: status(),
    kind: 'own',
    stale: false,
    ...over,
  } as StackSummary;
}
