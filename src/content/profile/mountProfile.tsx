import { mountFollowing } from '../following/mountFollowing';
import { mountShadow } from '../shared/mountShadow';
import { pageTheme } from '../shared/pageTheme';
import sidebarCss from '../release/ReleaseSidebar.css?inline';
import stackCss from '../stack/Stack.css?inline';
import { ProfileStackSidebar } from '../stack/ProfileStackSidebar';
import { TaggingProvider } from '../shared/tagging';
import { tagBarStyles } from '../shared/tagStyles';
import { mountItemList } from '../itemList/mountItemList';
import { COLLECTION, WISHLIST } from '../itemList/lists';
import profileCss from './Profile.css?inline';
import { loadWrappedEntry } from '../../shared/wrappedStore';
import { sendMessage } from '../../shared/messages';
import { playerStore } from '../../hooks/playerStore';
import { PROFILE_TABS, ProfileApp } from './ProfileApp';
import { injectProfileTabs } from './profileTabs';
import { injectWrappedTab } from './wrappedTab';

/**
 * Adds our tabs to your own fan page, with their content under Bandcamp's tab bar. Bandcamp's
 * following, wishlist and collection tabs are taken over only while tags are on: without them,
 * ours add too little over Bandcamp's own (decisions §31).
 */
export async function mountProfile(doc: Document, tagging: boolean): Promise<void> {
  const wrapped = await loadWrappedEntry().then(
    (entry) => entry !== null,
    () => false,
  );
  const tabs = injectProfileTabs(doc, PROFILE_TABS);
  if (wrapped)
    injectWrappedTab(doc, () => {
      // Wrapped has music of its own, in its own tab.
      playerStore.stop();
      sendMessage('openWrapped', {}).catch((error: unknown) =>
        console.warn('crater: could not open Wrapped', error),
      );
    });
  if (tabs) {
    mountShadow(
      tabs.contentSlot,
      <TaggingProvider value={tagging}>
        <ProfileApp tabs={tabs} />
      </TaggingProvider>,
      profileCss + tagBarStyles,
    );
  }
  mountShadow(
    doc.body,
    <TaggingProvider value={tagging}>
      <ProfileStackSidebar />
    </TaggingProvider>,
    sidebarCss + stackCss,
    pageTheme(doc),
  );
  if (!tagging) return;
  mountFollowing(doc);
  mountItemList(doc, WISHLIST);
  mountItemList(doc, COLLECTION);
}
