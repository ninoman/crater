// What the Stack tab says (decisions §32), as pure functions over the worker's shapes.

import type { StackReadStatus } from '../../shared/scan';
import type { StackPickRow, StackPicksResult, StackReleaseView } from '../../shared/stacks';

/** Over this many releases, rows say "via 14 of your <name> releases" (§32). */
const LARGE_STACK = 10;
const MINUTE_MS = 60_000;

/** The picker's word on a stack: ready / reading 40% / waiting for budget / queued behind 2. */
export function readStatusText(status: StackReadStatus): string {
  const total = status.ready + status.reading + status.unread;
  if (status.waitingForBudget) return 'waiting for budget';
  if (status.ahead > 0) return `queued behind ${status.ahead}`;
  if (status.reading > 0) return `reading ${Math.round((status.ready / total) * 100)}%`;
  if (status.unread > 0) return `${status.unread} not read`;
  return 'ready';
}

/** "via 3 of 5 · 12 buyers". */
export function viaText(row: StackPickRow, counted: number, name: string): string {
  const via =
    counted > LARGE_STACK
      ? `via ${row.agreeing} of your ${name} releases`
      : `via ${row.agreeing} of ${counted}`;
  return `${via} · ${row.buyers} ${row.buyers === 1 ? 'buyer' : 'buyers'}`;
}

export function readingText(status: StackReadStatus): string {
  const total = status.ready + status.reading + status.unread;
  return `Reading buyers · ${status.ready} of ${total} releases ready`;
}

export function queuedText(ahead: number): string {
  return `Queued behind ${ahead} ${ahead === 1 ? 'stack' : 'stacks'}`;
}

/** "Built from 6 releases · updated 2 min ago". Common ground's result has no buyer total. */
export function builtText(result: StackPicksResult, receivedAt: number, now: number): string {
  const minutes = Math.floor((now - receivedAt) / MINUTE_MS);
  const ago =
    minutes < 1
      ? 'just now'
      : minutes < 60
        ? `${minutes} min ago`
        : `${Math.floor(minutes / 60)} h ago`;
  const releases = `${result.counted} ${result.counted === 1 ? 'release' : 'releases'}`;
  const from = result.lately
    ? `${result.lately.countingBuyers} of ${result.lately.totalBuyers} buyers of ${releases}`
    : releases;
  return `Built from ${from} · updated ${ago}`;
}

/** A stack release's mark under its cover. */
export function releaseMark(release: StackReleaseView): string {
  if (release.noBuyers) return 'No buyers listed';
  if (release.thin) return 'counts little';
  switch (release.read) {
    case 'ready':
      return 'ready';
    case 'reading':
      return 'reading';
    case 'unread':
      return 'not read';
    case 'unreadable':
      return 'can’t be read';
  }
}

/** Why a Stack tab has no rows, or that it has them; checked in this order. */
export type StackBody =
  | { kind: 'rows'; label: string; early: boolean }
  /** Reading, or queued, with nothing to show yet: skeleton rows under the reading line. */
  | { kind: 'reading' }
  | { kind: 'nothing-in-common' }
  | { kind: 'nothing-recent' }
  | { kind: 'filtered' };

export function stackBody(result: StackPicksResult): StackBody {
  const { status, rows } = result;
  const reading = status.reading > 0 || status.ahead > 0;
  if (rows.length > 0) {
    if (isDraft(result)) return { kind: 'rows', label: 'So far, just this one', early: reading };
    return { kind: 'rows', label: reading ? 'Early picks' : 'Stack picks', early: reading };
  }
  if (reading) return { kind: 'reading' };
  if (result.everythingFiltered) return { kind: 'filtered' };
  return result.mode === 'lately' ? { kind: 'nothing-recent' } : { kind: 'nothing-in-common' };
}

/** An own stack of one release: that release's picks so far. */
export function isDraft(result: StackPicksResult): boolean {
  return result.kind === 'own' && result.releases.length === 1;
}

/** A tag stack too large to score whole: it leans toward your overall taste. */
export function isLargeTag(result: StackPicksResult): boolean {
  return result.kind === 'tag' && result.releases.some((release) => release.skipped);
}
