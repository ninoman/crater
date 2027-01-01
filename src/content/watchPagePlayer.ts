import { onPagePlayerStart, pausePagePlayers } from '../bandcamp';
import { soloPlayback } from '../hooks/soloPlayback';

/** Bandcamp's own player takes part in one-tab-sounds too (decisions §70), on every page. */
export function watchPagePlayer(doc: Document): void {
  soloPlayback.onTakenOver(() => pausePagePlayers(doc));
  onPagePlayerStart(() => {
    soloPlayback.asked();
    soloPlayback.started();
  }, doc);
}
