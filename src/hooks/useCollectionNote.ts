import { useCallback, useRef, useState } from 'react';
import type { EntryCard, ItemKey } from '../bandcamp';
import { type CollectionNote, cardWithNote } from '../shared/itemList';
import { sendMessage } from '../shared/messages';

const SIGNED_OUT =
  'Bandcamp didn’t give Crater a session to save with. Check you’re logged in, then try again.';

export interface CollectionNoteEditor {
  /** The card as last saved here, else as the list read it. */
  card: EntryCard | null;
  saving: boolean;
  /** Resolves true once Bandcamp saved it; on failure reports why and resolves false. */
  save: (note: CollectionNote) => Promise<boolean>;
}

/** Saves your note and favourite track on a release, as Bandcamp's card editor does (§34). */
export function useCollectionNote(
  itemKey: ItemKey,
  listed: EntryCard | null,
  onError: (message: string) => void,
): CollectionNoteEditor {
  const [saved, setSaved] = useState<EntryCard | null>(null);
  const [saving, setSaving] = useState(false);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const card = saved ?? listed;

  const save = useCallback(
    async (note: CollectionNote) => {
      setSaving(true);
      try {
        const result = await sendMessage('editCollectionNote', { itemKey, note });
        if (result.status !== 'done') {
          onErrorRef.current(SIGNED_OUT);
          return false;
        }
        if (card) setSaved(cardWithNote(card, note));
        return true;
      } catch {
        onErrorRef.current('Bandcamp didn’t save your note. Try again.');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [itemKey, card],
  );

  return { card, saving, save };
}
