import { memo } from 'react';
import { type ItemKey, parseItemKey } from '../../bandcamp';
import type { ListedItem, ListSource } from '../../shared/itemList';
import { useCollectionNote } from '../../hooks/useCollectionNote';
import {
  Button,
  Card,
  Checkbox,
  LinkButton,
  PlayableCover,
  type SortableSlot,
  type TagOption,
} from '../../ui';
import { itemTagHandlers, type TagMutations } from '../shared/tagActions';
import { TagEditor } from '../shared/TagEditor';
import { CollectionCardDetails } from './CollectionCardDetails';
import { cardMeta } from './itemCardText';

export interface ItemCardProps {
  item: ListedItem;
  source: ListSource;
  tags: readonly TagOption[];
  mutations: TagMutations;
  selected: boolean;
  previewing: boolean;
  /** Its drag handle and state in a sortable grid; null when the list can't be reordered. */
  sortable?: SortableSlot | null;
  /** Hides it from your collection on Bandcamp, or unhides it on the hidden list; else left out. */
  onSetHidden?: (item: ListedItem) => void;
  onSelect: (itemKey: ItemKey, selected: boolean) => void;
  onPreview: (itemKey: ItemKey, open: boolean) => void;
  onError: (message: string) => void;
}

/**
 * One release as a grid card: playable cover with a select box, title, artist, date, and your
 * tags. Memoised, since a list can hold hundreds and re-renders as a whole.
 */
export const ItemCard = memo(function ItemCard({
  item,
  source,
  tags,
  mutations,
  selected,
  previewing,
  sortable = null,
  onSetHidden,
  onSelect,
  onPreview,
  onError,
}: ItemCardProps) {
  const name = `${item.artist} – ${item.title}`;
  const handlers = itemTagHandlers(mutations, [item.itemKey], item.tagIds, onError);
  const note = useCollectionNote(item.itemKey, item.card, onError);
  // Bandcamp's card parts show on your own lists, not the wishlist (decisions §33, §34).
  const owned = source !== 'wishlist';
  const hideAction = source === 'hidden' ? 'unhide' : 'hide';
  const kind = parseItemKey(item.itemKey).type === 'a' ? 'album' : 'track';
  return (
    <Card
      ref={sortable?.ref}
      handle={sortable?.handle}
      dragState={sortable?.dragState}
      media={
        <PlayableCover
          src={item.coverUrl}
          size="fill"
          playing={previewing}
          label={name}
          onToggle={() => onPreview(item.itemKey, !previewing)}
        />
      }
      select={
        <Checkbox
          label={`Select ${name}`}
          hideLabel
          checked={selected}
          onChange={(checked) => onSelect(item.itemKey, checked)}
        />
      }
      title={
        <a href={item.url} title={name}>
          {item.title}
        </a>
      }
      meta={cardMeta(item, source)}
      details={
        owned && (
          <CollectionCardDetails
            item={item}
            card={note.card}
            saving={note.saving}
            onSave={note.save}
          />
        )
      }
      badges={<TagEditor tags={tags} assignedIds={item.tagIds} name={name} {...handlers} />}
      actions={
        owned && (
          <>
            {note.card?.downloadUrl && (
              <LinkButton
                variant="quiet"
                href={note.card.downloadUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Download ${name}`}
              >
                download
              </LinkButton>
            )}
            {/* A gift is hidden with its gift ids, which we don't send (decisions §34). */}
            {onSetHidden && !note.card?.gift && (
              <Button
                variant="quiet"
                aria-label={
                  source === 'hidden'
                    ? `Unhide ${name}, back into your collection`
                    : `Hide ${name} from your collection`
                }
                onClick={() => onSetHidden(item)}
              >
                {hideAction} {kind}
              </Button>
            )}
          </>
        )
      }
    />
  );
});
