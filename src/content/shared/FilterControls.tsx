import type { TagMode } from '../../shared/tagFilter';
import { Button, Chip, SearchField, Segmented, type TagOption } from '../../ui';
import type { TagFilter } from './tagFilter';

const MODES = [
  { value: 'all', label: 'all' },
  { value: 'any', label: 'any' },
] as const satisfies readonly { value: TagMode; label: string }[];

export interface FilterControlsProps {
  tags: readonly TagOption[];
  filter: TagFilter;
  onChange: (filter: TagFilter) => void;
  /** Names the all/any switch, e.g. "Show follows with". */
  modeLabel: string;
  /** What the search box searches, e.g. "Search names". */
  searchLabel: string;
  /** With one tag picked: opens that tag as a stack (decisions §36). Left out, there's no button. */
  onOpenAsStack?: (tagId: number) => void;
  /** Gives each chip a × that deletes its tag. Left out, chips only filter. */
  onDeleteTag?: (tag: TagOption) => void;
}

/** Tag chips to filter by, all/any, and a search. Tag filters show once you have tags. */
export function FilterControls({
  tags,
  filter,
  onChange,
  modeLabel,
  searchLabel,
  onOpenAsStack,
  onDeleteTag,
}: FilterControlsProps) {
  const [onlyTag] = filter.tagIds.length === 1 ? filter.tagIds : [];
  function toggleTag(id: number, pressed: boolean) {
    const tagIds = pressed ? [...filter.tagIds, id] : filter.tagIds.filter((t) => t !== id);
    onChange({ ...filter, tagIds });
  }

  return (
    <div className="dh-tag-bar__filters">
      {/* Search first and the toggle always shown, so neither shifts as tags are picked. */}
      <div className="dh-tag-bar__controls">
        <SearchField
          label={searchLabel}
          placeholder={searchLabel}
          value={filter.query}
          onChange={(query) => onChange({ ...filter, query })}
        />
        {tags.length > 0 && (
          <Segmented
            label={modeLabel}
            options={MODES}
            value={filter.mode}
            disabled={filter.tagIds.length < 2}
            onChange={(mode) => onChange({ ...filter, mode })}
          />
        )}
        {onOpenAsStack && onlyTag !== undefined && (
          <Button variant="ghost" onClick={() => onOpenAsStack(onlyTag)}>
            Open as stack
          </Button>
        )}
      </div>
      {tags.length > 0 && (
        <ul className="dh-tag-bar__tags" aria-label="Filter by tag">
          {tags.map((tag) => (
            <li key={tag.id}>
              <Chip
                tag={tag}
                pressed={filter.tagIds.includes(tag.id)}
                onPressedChange={(pressed) => toggleTag(tag.id, pressed)}
                onDelete={onDeleteTag && (() => onDeleteTag(tag))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
