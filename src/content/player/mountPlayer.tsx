import { mountShadow } from '../shared/mountShadow';
import { pageTheme } from '../shared/pageTheme';
import { PlayerHost } from './PlayerHost';
import playerCss from './PlayerHost.css?inline';

export function mountPlayer(doc: Document): void {
  mountShadow(doc.body, <PlayerHost />, playerCss, pageTheme(doc));
}
