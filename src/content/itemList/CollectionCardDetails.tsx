import { useState } from 'react';
import { type EntryCard, parseItemKey } from '../../bandcamp';
import { useCollectors } from '../../hooks/useCollectors';
import type { CollectionNote, ListedItem } from '../../shared/itemList';
import { Button } from '../../ui';
import { CollectorsList } from './CollectorsList';
import { NoteEditor } from './NoteEditor';

export interface CollectionCardDetailsProps {
  item: ListedItem;
  card: EntryCard | null;
  saving: boolean;
  onSave: (note: CollectionNote) => Promise<boolean>;
}

/**
 * What Bandcamp's own collection card shows under the title: the featured or favourite track,
 * your note (or the question that opens its editor), and who else has it (decisions §33). A gift
 * you gave shows who it went to instead of a note (decisions §34).
 */
export function CollectionCardDetails({ item, card, saving, onSave }: CollectionCardDetailsProps) {
  const [editing, setEditing] = useState(false);
  const [showCollectors, setShowCollectors] = useState(false);
  const collectors = useCollectors(item.itemKey, showCollectors);
  const kind = parseItemKey(item.itemKey).type === 'a' ? 'album' : 'track';
  const featured = card?.featuredTrack ?? null;

  return (
    <>
      {card && editing && (
        <NoteEditor
          card={card}
          kind={kind}
          saving={saving}
          onCancel={() => setEditing(false)}
          onSave={async (note) => {
            if (await onSave(note)) setEditing(false);
          }}
        />
      )}
      {card?.gift && <span>gift{card.gift.to && ` to ${card.gift.to}`}</span>}
      {card && !card.gift && !editing && (
        <>
          {kind === 'track' && <span className="crater-card-kind">track</span>}
          {kind === 'album' && featured && card.tracks.length > 1 && (
            <span>
              {card.favoriteIsCustom ? 'favorite track' : 'featured track'}: {featured.title}
            </span>
          )}
          {card.why ? (
            <span className="crater-card-why">
              {card.why}{' '}
              <Button variant="quiet" onClick={() => setEditing(true)}>
                edit
              </Button>
            </span>
          ) : (
            <Button variant="link" onClick={() => setEditing(true)}>
              Why do you love this {kind}?
            </Button>
          )}
        </>
      )}
      {item.otherOwners !== null && item.otherOwners > 0 && (
        <span>
          appears in{' '}
          <Button
            variant="link"
            aria-expanded={showCollectors}
            onClick={() => setShowCollectors((open) => !open)}
          >
            {item.otherOwners} other {item.otherOwners === 1 ? 'collection' : 'collections'}
          </Button>
        </span>
      )}
      {showCollectors && collectors && <CollectorsList view={collectors} releaseUrl={item.url} />}
    </>
  );
}
