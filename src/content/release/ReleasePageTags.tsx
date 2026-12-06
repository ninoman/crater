import { useEffect, useMemo, useState } from 'react';
import {
  FOLLOW_ACTION,
  type ItemKey,
  type PageAction,
  ParserError,
  parseItemKey,
  type ReleasePageItem,
  readPageCart,
  WISHLIST_ACTION,
} from '../../bandcamp';
import { useCartLines } from '../../hooks/useCartLines';
import { useFollowTags } from '../../hooks/useFollowTags';
import { useItemTags } from '../../hooks/useItemTags';
import { useTags } from '../../hooks/useTags';
import { Badge, Button, CartButton, DiscIcon, PersonIcon, WishlistButton } from '../../ui';
import { followTagHandlers, itemTagHandlers } from '../shared/tagActions';
import { TagEditor } from '../shared/TagEditor';

export interface ReleasePageTagsProps {
  item: ReleasePageItem;
  /** The selling account's name, as its page header shows it. */
  accountName: string;
}

/** What the page's cart already holds, so the cart button starts right. */
function pageCartKeys(): ItemKey[] {
  try {
    return readPageCart(document)?.items.map((line) => line.itemKey) ?? [];
  } catch (error) {
    if (!(error instanceof ParserError)) throw error;
    console.warn('crater: cannot read the cart', error);
    return [];
  }
}

/**
 * Your tags on this release and on the account selling it, each row named for what it tags.
 * Only releases you own or wishlisted, and accounts you follow, can hold tags (decisions §14),
 * so a row without them says why and offers the heart, cart or Follow that would change that.
 * Heart and Follow press Bandcamp's own buttons, so its handlers send the request and §21's
 * watchers save it and open the picker.
 */
export function ReleasePageTags({ item, accountName }: ReleasePageTagsProps) {
  const all = useTags();
  const own = useItemTags(item.itemKey);
  const follow = useFollowTags('band', item.bandId);
  const [inCart] = useState(pageCartKeys);
  const cart = useCartLines('release-page', inCart);
  const { create, assign, assignItems } = all;
  const mutations = useMemo(() => ({ create, assign, assignItems }), [create, assign, assignItems]);

  useEffect(() => {
    if (own.state === 'unreachable') console.warn('crater: item tag lookup failed', own.error);
    if (follow.state === 'unreachable') console.warn('crater: tag lookup failed', follow.error);
    if (all.view.state === 'unreachable') console.warn('crater: tag list failed', all.view.error);
  }, [own, follow, all.view]);

  // Quiet until everything has loaded, so the sidebar never shifts (decisions §8).
  if (all.view.state !== 'ready' || own.state !== 'ready' || follow.state !== 'ready') return null;

  const onError = (message: string) => console.warn('crater: tagging failed', message);
  const press = (action: PageAction) => {
    if (!action.press(document)) console.warn("crater: Bandcamp's button isn't on the page");
  };
  const name = `${item.artist} – ${item.title}`;
  const release = own.data;
  const followed = follow.data;

  return (
    <div className="dh-release-tags">
      <span className="dh-release-tags__label">
        <DiscIcon />
        {parseItemKey(item.itemKey).type === 't' ? 'Track' : 'Album'}
      </span>
      {release ? (
        <TagEditor
          tags={all.view.data}
          assignedIds={release.tagIds}
          name={name}
          {...itemTagHandlers(mutations, [item.itemKey], release.tagIds, onError)}
        />
      ) : (
        <span className="dh-release-tags__hint">Wishlist or buy to tag</span>
      )}
      <span className="dh-release-tags__actions">
        {release?.source === 'collection' ? (
          <Badge>Owned</Badge>
        ) : (
          <>
            <WishlistButton
              name={name}
              heart={{ on: release?.source === 'wishlist', status: 'idle' }}
              onToggle={() => press(WISHLIST_ACTION)}
            />
            <CartButton
              name={name}
              line={cart.line(item.itemKey)}
              onToggle={() => cart.toggle(item.itemKey, document.location.href)}
            />
          </>
        )}
      </span>

      <span className="dh-release-tags__label">
        <PersonIcon />
        Artist
      </span>
      {followed ? (
        <TagEditor
          tags={all.view.data}
          assignedIds={followed}
          name={accountName}
          {...followTagHandlers(mutations, [['band', item.bandId]], followed, onError)}
        />
      ) : (
        <span className="dh-release-tags__hint">Follow to tag</span>
      )}
      <span className="dh-release-tags__actions">
        {followed ? (
          <Badge>Following</Badge>
        ) : (
          <Button onClick={() => press(FOLLOW_ACTION)}>Follow</Button>
        )}
      </span>
    </div>
  );
}
