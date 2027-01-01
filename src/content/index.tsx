// Content script entry: detects the page type and mounts the matching UI.
// Content scripts never fetch; all network goes through the service worker (decisions §5).

import { mountPageBadges } from './badges/mountPageBadges';
import { mountBand } from './band/mountBand';
import { mountFan } from './fan/mountFan';
import { detectPageKind } from '../bandcamp';
import { mountPlayer } from './player/mountPlayer';
import { mountProfile } from './profile/mountProfile';
import { ReleaseSidebar } from './release/ReleaseSidebar';
import { ReleaseTagPrompts } from './release/ReleaseTagPrompts';
import sidebarCss from './release/ReleaseSidebar.css?inline';
import stackCss from './stack/Stack.css?inline';
import { reportCart } from './reportCart';
import { reportPage } from './reportPage';
import { watchPagePlayer } from './watchPagePlayer';
import { pageTagsStyles } from './shared/tagStyles';
import { mountShadow } from './shared/mountShadow';
import { pageTheme } from './shared/pageTheme';
import { TaggingProvider } from './shared/tagging';
import { loadSettings } from '../shared/settings';

const kind = detectPageKind(document);
reportPage(kind);
reportCart();
watchPagePlayer(document);
loadSettings()
  .catch((error: unknown) => {
    console.warn('crater: could not read settings; tags stay on', error);
    return { tagging: true };
  })
  .then(({ tagging }) => mountPage(tagging));

function mountPage(tagging: boolean): void {
  if (kind === 'release' || kind === 'own-fan' || kind === 'fan') mountPlayer(document);
  switch (kind) {
    case 'release':
      mountShadow(
        document.body,
        <TaggingProvider value={tagging}>
          <ReleaseSidebar />
        </TaggingProvider>,
        sidebarCss + stackCss + pageTagsStyles,
        pageTheme(document),
      );
      // Apart from the sidebar, which renders nothing inside while collapsed.
      mountShadow(document.body, <ReleaseTagPrompts />, '', pageTheme(document));
      break;
    case 'band':
      mountBand(document, tagging);
      break;
    case 'own-fan':
      mountProfile(document, tagging).catch((error: unknown) =>
        console.warn('crater: profile tabs failed to mount', error),
      );
      break;
    case 'fan':
      mountFan(document, tagging);
      break;
    case 'other':
      break;
  }
}

mountPageBadges(document, kind).catch((error: unknown) => {
  console.warn('crater: page badges failed to start', error);
});
