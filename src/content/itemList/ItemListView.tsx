import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ItemKey, MAX_REORDER_ITEMS } from '../../bandcamp';
import { notifyFollowingChanged } from '../../hooks/followingChanges';
import { useCartKeys } from '../../hooks/useCartKeys';
import { useCartLines } from '../../hooks/useCartLines';
import { useWishlistHearts } from '../../hooks/useWishlistHearts';
import { useCollectionReorder } from '../../hooks/useCollectionReorder';
import type { ListItemsView } from '../../hooks/useListItems';
import { isBoolean, PROFILE_SIDEBAR_KEY, useSharedValue } from '../../hooks/useSharedValue';
import { useStacks } from '../../hooks/useStacks';
import { useSyncReload } from '../../hooks/useSyncReload';
import { useTags } from '../../hooks/useTags';
import type { TagRecord } from '../../shared/following';
import type { ListedItem } from '../../shared/itemList';
import {
  Button,
  Dock,
  EmptyState,
  LoadMore,
  Notice,
  NowPlaying,
  SortableCardGrid,
  Toast,
} from '../../ui';
import { BulkBar } from '../shared/BulkBar';
import { FilterControls } from '../shared/FilterControls';
import { HeartTagPrompt } from '../shared/TagPrompt';
import { ReleasePreview } from '../shared/ReleasePreview';
import { bulkStackItems } from '../shared/stackMenu';
import { syncingStep } from '../shared/syncEmpty';
import { itemTagHandlers } from '../shared/tagActions';
import { actionable, isFiltering, liveTagIds, NO_FILTER, toggled } from '../shared/tagFilter';
import { EmptyItemList } from './EmptyItemList';
import { ItemCard } from './ItemCard';
import { commonItemTagIds, visibleItemKeys } from './itemListFilter';
import type { ListConfig } from './lists';

const NO_ITEMS: readonly ListedItem[] = [];
const NO_TAGS: TagRecord[] = [];
const itemKeyOf = (item: ListedItem) => item.itemKey;
const nameOf = (item: ListedItem) => `${item.artist} – ${item.title}`;
/** Cards rendered at a time. A 2,000-item list all at once is ~60k elements. */
const PAGE_SIZE = 120;

export interface ItemListViewProps {
  list: ListConfig;
  view: ListItemsView;
  /** Whether the tab is on screen; the empty state polls the sync only then. */
  open: boolean;
  showBandcampList: (shown: boolean) => void;
  /**
   * Hides the release, or on the hidden list unhides it; resolves to why Bandcamp refused.
   * Left out where cards can't be hidden.
   */
  onSetHidden?: (item: ListedItem) => Promise<string | null>;
}

/**
 * Your whole wishlist or collection in place of Bandcamp's paged one: a filter bar, then every
 * release as a grid card with its tags, one preview open at a time, and bulk tagging
 * of the checked ones (decisions §14, §24).
 */
export function ItemListView({
  list,
  view,
  open,
  showBandcampList,
  onSetHidden: setHidden,
}: ItemListViewProps) {
  const { source, noun } = list;
  const tagsQuery = useTags();
  const { create, assign, assignItems } = tagsQuery;
  const mutations = useMemo(() => ({ create, assign, assignItems }), [create, assign, assignItems]);
  const loaded = view.state === 'ready' ? view.data : NO_ITEMS;
  const [error, setError] = useState<string | null>(null);
  // Only the collection has an order of its own on Bandcamp; the wishlist is newest first.
  const reordering = useCollectionReorder(loaded, setError);
  const items = source === 'collection' ? reordering.items : loaded;
  const onSetHidden = useCallback(
    (item: ListedItem) => {
      setError(null);
      void setHidden?.(item).then((message) => message && setError(message));
    },
    [setHidden],
  );
  const tags = tagsQuery.view.state === 'ready' ? tagsQuery.view.data : NO_TAGS;
  const sync = useSyncReload(open, list.countOf);
  const stillSyncing = sync.state === 'ready' && syncingStep(sync.status, list.step);

  const cart = useCartLines('profile-list', useCartKeys());
  // The wishlist's own releases start filled; tracks of them start empty.
  const wishlisted = useMemo(
    () => (source === 'wishlist' ? new Set(loaded.map(itemKeyOf)) : undefined),
    [source, loaded],
  );
  const hearts = useWishlistHearts('profile-list', wishlisted);
  const stacks = useStacks();
  // The profile's Stack sidebar is another shadow root: it follows this key.
  const [, setStackOpen] = useSharedValue(PROFILE_SIDEBAR_KEY, false, isBoolean);
  const showStack = () => setStackOpen(true);
  const stackError = (error: unknown) => setError(`Couldn't update the stack: ${String(error)}`);

  const [rawFilter, setFilter] = useState(NO_FILTER);
  const filter = useMemo(
    () => ({ ...rawFilter, tagIds: liveTagIds(rawFilter.tagIds, tags) }),
    [rawFilter, tags],
  );
  const visible = useMemo(() => visibleItemKeys(items, filter), [items, filter]);
  const shown = useMemo(() => items.filter((item) => visible.has(item.itemKey)), [items, visible]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  // A new filter starts from the top. Keyed on the raw filter: tag refetches rebuild `filter`.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when what's shown changes
  useEffect(() => setLimit(PAGE_SIZE), [rawFilter]);
  const rendered = useMemo(() => shown.slice(0, limit), [shown, limit]);
  const [selected, setSelected] = useState<ReadonlySet<ItemKey>>(new Set());
  const [previewing, setPreviewing] = useState<ItemKey | null>(null);
  // Like Bandcamp's grid: the whole list, so not while a filter hides some of it.
  const tooBig = items.length > MAX_REORDER_ITEMS;
  const sortable = source === 'collection' && !isFiltering(filter) && !stillSyncing && !tooBig;
  const { reorder } = reordering;
  const onReorder = useCallback(
    (keys: ItemKey[]) => {
      setError(null);
      // The grid holds the cards shown so far; the rest keep their order after them.
      const moved = new Set(keys);
      reorder([
        ...keys,
        ...items.flatMap((item) => (moved.has(item.itemKey) ? [] : [item.itemKey])),
      ]);
    },
    [items, reorder],
  );

  // Ours can't stand in for Bandcamp's list until it has loaded; an empty list decides itself.
  useEffect(() => {
    if (view.state === 'unreachable') showBandcampList(true);
    else if (view.state === 'loading' || items.length > 0) showBandcampList(false);
  }, [view.state, items.length, showBandcampList]);

  const onSelect = useCallback(
    (itemKey: ItemKey, on: boolean) => setSelected((keys) => toggled(keys, itemKey, on)),
    [],
  );
  const onPreview = useCallback(
    (itemKey: ItemKey, on: boolean) => setPreviewing(on ? itemKey : null),
    [],
  );

  const picked = actionable(selected, visible);
  const common = commonItemTagIds(items, picked);
  // From the whole list, so a preview keeps playing when a filter hides its card.
  // A release you un-heart from the player leaves the list but keeps playing, so it can be re-added.
  const lastPlaying = useRef<ListedItem | undefined>(undefined);
  const listed = previewing ? items.find((item) => item.itemKey === previewing) : undefined;
  if (listed) lastPlaying.current = listed;
  const nowPlaying =
    listed ??
    (previewing && lastPlaying.current?.itemKey === previewing ? lastPlaying.current : undefined);

  function emptyShown() {
    if (shown.length === 0) {
      return (
        <EmptyState
          title="No releases match these filters"
          action={<Button onClick={() => setFilter(NO_FILTER)}>Clear filters</Button>}
        />
      );
    }
    return isFiltering(filter) ? (
      <p className="dh-tag-bar__note" aria-live="polite">
        Showing {shown.length} of {items.length}
      </p>
    ) : null;
  }

  function body() {
    switch (view.state) {
      case 'loading':
        return <EmptyState title={`Loading your ${noun}…`} />;
      case 'unreachable':
        return (
          <EmptyState
            tone="error"
            title={`Couldn't load your ${noun}`}
            description="Crater's background worker didn't answer, so Bandcamp's own list is below. Try again, or reload the extension from your browser’s extensions page."
            action={<Button onClick={notifyFollowingChanged}>Try again</Button>}
          />
        );
      case 'ready':
        if (items.length === 0) {
          if (list.empty) return <EmptyState title={list.empty} />;
          return (
            open && <EmptyItemList list={list} view={sync} showBandcampList={showBandcampList} />
          );
        }
        return (
          <>
            <FilterControls
              tags={tags}
              filter={filter}
              onChange={setFilter}
              modeLabel="Show releases with"
              searchLabel="Search artists, titles and labels"
              onOpenAsStack={(tagId) => stacks.openTag(tagId).then(showStack, stackError)}
            />
            {stillSyncing && (
              <p className="dh-tag-bar__note" aria-live="polite">
                Still syncing your {noun}: {items.length} releases so far. The rest show up here as
                they arrive.
              </p>
            )}
            {source === 'collection' && tooBig && !isFiltering(filter) && (
              <p className="dh-tag-bar__note">
                Bandcamp doesn’t sort collections over {MAX_REORDER_ITEMS.toLocaleString()} items,
                so these can’t be dragged into a new order.
              </p>
            )}
            {tags.length === 0 && (
              <p className="dh-tag-bar__note">
                No tags yet. Use “+ tag” on a release to make your first, or check a few to tag them
                together.
              </p>
            )}
            {emptyShown()}
          </>
        );
    }
  }

  return (
    <>
      <section className="dh-tag-bar" aria-label={`Crater: ${list.label}`}>
        {error && (
          <Notice tone="error" title="Couldn't save that change.">
            {error}
          </Notice>
        )}
        {body()}
      </section>
      {shown.length > 0 && (
        <div className="dh-itemlist__list">
          <SortableCardGrid
            label={`Your ${noun}`}
            items={rendered}
            getId={itemKeyOf}
            describe={nameOf}
            enabled={sortable}
            onReorder={onReorder}
            renderCard={(item, slot) => (
              <ItemCard
                key={item.itemKey}
                item={item}
                source={source}
                tags={tags}
                mutations={mutations}
                selected={selected.has(item.itemKey)}
                previewing={previewing === item.itemKey}
                sortable={slot}
                onSetHidden={setHidden && onSetHidden}
                onSelect={onSelect}
                onPreview={onPreview}
                onError={setError}
              />
            )}
          />
          <LoadMore
            remaining={shown.length - rendered.length}
            onMore={() => setLimit((current) => current + PAGE_SIZE)}
          />
        </div>
      )}
      {reordering.saving && source === 'collection' && <Toast busy>Saving collection order…</Toast>}
      {(picked.length > 0 || nowPlaying) && (
        <Dock>
          {picked.length > 0 && (
            <BulkBar
              label="Selected releases"
              count={picked.length}
              tags={tags}
              commonIds={common}
              onClear={() => setSelected(new Set())}
              stackItems={bulkStackItems(
                stacks.view.state === 'ready' ? stacks.view.stacks : [],
                stacks.active,
                (stackId) => stacks.add(picked, stackId).then(showStack, stackError),
                () => stacks.create(picked).then(showStack, stackError),
              )}
              {...itemTagHandlers(mutations, picked, common, setError)}
            />
          )}
          {nowPlaying && (
            <NowPlaying
              name={`${nowPlaying.artist} – ${nowPlaying.title}`}
              href={nowPlaying.url}
              onStop={() => setPreviewing(null)}
            >
              {/* Keyed so a new release remounts the player, which starts it playing. */}
              <ReleasePreview
                key={nowPlaying.itemKey}
                url={nowPlaying.url}
                name={`${nowPlaying.artist} – ${nowPlaying.title}`}
                // Going through a wishlist: heart or buy from the player (D41). Nothing to do in a collection.
                shop={
                  source === 'wishlist'
                    ? {
                        release: {
                          matchKey: nowPlaying.itemKey,
                          url: nowPlaying.url,
                          artist: nowPlaying.artist,
                          title: nowPlaying.title,
                        },
                        hearts,
                        cart,
                      }
                    : undefined
                }
              />
            </NowPlaying>
          )}
        </Dock>
      )}
      {hearts.prompt && <HeartTagPrompt prompt={hearts.prompt} close={hearts.closePrompt} />}
    </>
  );
}
