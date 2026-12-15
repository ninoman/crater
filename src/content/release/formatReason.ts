import type { AlsoBoughtReason } from '../../shared/alsoBought';

/**
 * The reason line under a recommendation, e.g. "7 buyers of this release have it", plus how many
 * of them are your crate mates, since that's what lifted it in the ranking. "Buyers", not
 * "supporters": the count takes in owners found in other scans, beyond the page's supporter list.
 */
export function formatReason(reason: AlsoBoughtReason): string {
  switch (reason.kind) {
    case 'co-owned': {
      const line =
        reason.owners === 1
          ? '1 buyer of this release has it'
          : `${reason.owners} buyers of this release have it`;
      if (reason.crateMates === 0) return line;
      return `${line}, ${reason.crateMates === 1 ? '1 is your crate mate' : `${reason.crateMates} are your crate mates`}`;
    }
    case 'same-artist':
      return 'More from this artist';
    case 'same-label':
      return reason.label ? `Also on ${reason.label}` : 'From the same label';
  }
}

export function formatOverlap(count: number): string {
  return `${count} release${count === 1 ? '' : 's'} in common with you`;
}
