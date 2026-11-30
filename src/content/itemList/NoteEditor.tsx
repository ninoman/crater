import { useState } from 'react';
import { type EntryCard, MAX_WHY_LENGTH } from '../../bandcamp';
import type { CollectionNote } from '../../shared/itemList';
import { Button, Select, TextArea } from '../../ui';

export interface NoteEditorProps {
  card: EntryCard;
  /** "album" or "track", for the placeholder. */
  kind: 'album' | 'track';
  saving: boolean;
  onSave: (note: CollectionNote) => void;
  onCancel: () => void;
}

// Bandcamp's own select has a blank first choice: keep the featured track.
const KEEP = '';

/** Bandcamp's card editor: your note, and on an album the track you love most. */
export function NoteEditor({ card, kind, saving, onSave, onCancel }: NoteEditorProps) {
  const startFavorite =
    card.favoriteIsCustom && card.featuredTrack ? String(card.featuredTrack.id) : KEEP;
  const [why, setWhy] = useState(card.why ?? '');
  const [favorite, setFavorite] = useState(startFavorite);
  const changed = why.trim() !== (card.why ?? '') || favorite !== startFavorite;
  const picksTrack = card.tracks.length > 1 && !card.isPrivate;
  const tooLong = why.length > MAX_WHY_LENGTH;
  return (
    <div className="crater-note-editor">
      {picksTrack && (
        <Select
          label="favorite track"
          value={favorite}
          options={[
            { value: KEEP, label: '' },
            ...card.tracks.map((track) => ({ value: String(track.id), label: track.title })),
          ]}
          onChange={setFavorite}
        />
      )}
      <TextArea
        label={`Why do you love this ${kind}?`}
        value={why}
        onChange={setWhy}
        max={MAX_WHY_LENGTH}
        autoFocus
      />
      <div className="crater-note-editor__buttons">
        <Button
          variant="primary"
          disabled={saving || tooLong || !changed}
          onClick={() =>
            onSave({
              why: why.trim(),
              favoriteTrackId: favorite === KEEP ? null : Number(favorite),
            })
          }
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
