// What the Stack tab says (decisions §33), as pure functions over the worker's shapes.

import type { StackReadStatus } from '../../shared/scan';
import type { StackPickRow, StackPicksResult, StackReleaseView } from '../../shared/stacks';

/** Over this many releases, rows say "via 14 of your <name> releases" (§33). */
const LARGE_STACK = 10;

/** The picker's word on a stack: ready / 11 buyers left / waiting for budget / queued behind 2. */
export function readStatusText(status: StackReadStatus): string {
  if (status.waitingForBudget) return 'waiting for budget';
  if (status.ahead > 0) return `queued behind ${status.ahead}`;
  // A release is ready only once its last buyer is read, so count buyers, not releases.
  if (status.reading > 0) return status.buyersLeft > 0 ? buyersLeft(status.buyersLeft) : 'reading';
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
  if (status.buyersLeft > 0) return `Reading buyers · ${buyersLeft(status.buyersLeft)}`;
  const total = status.ready + status.reading + status.unread;
  return `Reading buyer lists · ${status.ready} of ${total} releases ready`;
}

function buyersLeft(count: number): string {
  return `${count} ${count === 1 ? 'buyer' : 'buyers'} left`;
}

export function queuedText(ahead: number): string {
  return `Queued behind ${ahead} ${ahead === 1 ? 'stack' : 'stacks'}`;
}

/**
 * "6 releases", or once there are picks "Built from 4 of 6 releases". Lately says how few buyers
 * count: "Built from 6 of 312 buyers of 6 releases" (decisions §33).
 */
export function builtText(result: StackPicksResult): string {
  const total = result.releases.length;
  const all = `${total} ${total === 1 ? 'release' : 'releases'}`;
  const reading = result.status.reading > 0 || result.status.ahead > 0;
  if (result.rows.length === 0 || reading) return all;
  const releases = result.counted === total ? all : `${result.counted} of ${all}`;
  const buyers = result.lately && `${result.lately.countingBuyers} of ${result.lately.totalBuyers}`;
  return buyers ? `Built from ${buyers} buyers of ${releases}` : `Built from ${releases}`;
}

/** A stack release's mark under its cover. Null when ready: that's the normal case, and faded covers already flag the others. */
export function releaseMark(release: StackReleaseView): string | null {
  if (release.noBuyers) return 'No buyers listed';
  if (release.thin) return 'counts little';
  switch (release.read) {
    case 'ready':
      return null;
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
  /** One release has nothing to agree with: the stack needs another. */
  | { kind: 'one-release' }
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
  if (result.mode === 'common-ground' && result.releases.length === 1)
    return { kind: 'one-release' };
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
