import { useCallback, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useCollectionHide } from '../../hooks/useCollectionHide';
import { type ListItemsView, useListItems } from '../../hooks/useListItems';
import type { ListedItem } from '../../shared/itemList';
import { PortalContainerProvider, Tabs } from '../../ui';
import type { ItemListTab } from './itemListTab';
import { ItemListView } from './ItemListView';
import { GIFTS_GIVEN, HIDDEN, type ListConfig } from './lists';

const NO_BANDCAMP_LIST = () => {};

/** A list tab's React root. Once taken over, the list stays mounted, filters and all. */
export function ItemListApp({ tab, list }: { tab: ItemListTab; list: ListConfig }) {
  const { open, taken } = useSyncExternalStore(tab.subscribe, tab.getState);
  if (!taken) return null;
  const { container } = taken.slot;
  const props = { list, open, showBandcampList: taken.showBandcampList };
  return createPortal(
    <PortalContainerProvider container={container}>
      {list.source === 'collection' ? <CollectionLists {...props} /> : <SingleList {...props} />}
    </PortalContainerProvider>,
    container,
  );
}

interface ListProps {
  list: ListConfig;
  open: boolean;
  showBandcampList: (shown: boolean) => void;
}

function SingleList(props: ListProps) {
  return <ItemListView {...props} view={useListItems(props.list.source)} />;
}

const countOf = (view: ListItemsView) => (view.state === 'ready' ? ` ${view.data.length}` : '');

/**
 * The collection with your hidden items and gifts given beside it, each a full list of its own
 * (decisions §35). Only the collection stands in for Bandcamp's list.
 */
function CollectionLists({ list, open, showBandcampList }: ListProps) {
  const [shown, setShown] = useState<string>(list.source);
  // Hiding moves a card between the visible and hidden lists at once, so both counts follow.
  const moving = useCollectionHide(useListItems(list.source), useListItems(HIDDEN.source));
  const { setHidden } = moving;
  const hide = useCallback((item: ListedItem) => setHidden(item, true), [setHidden]);
  const unhide = useCallback((item: ListedItem) => setHidden(item, false), [setHidden]);
  const visible = moving.collection;
  const owners = [
    { list: HIDDEN, view: moving.hidden, onSetHidden: unhide },
    { list: GIFTS_GIVEN, view: useListItems(GIFTS_GIVEN.source), onSetHidden: undefined },
  ];
  return (
    <Tabs
      label="Your collection's lists"
      value={shown}
      onValueChange={setShown}
      items={[
        {
          value: list.source,
          label: `visible${countOf(visible)}`,
          content: (
            <ItemListView
              list={list}
              view={visible}
              open={open}
              showBandcampList={showBandcampList}
              onSetHidden={hide}
            />
          ),
        },
        ...owners.map((owner) => ({
          value: owner.list.source,
          label: `${owner.list.noun}${countOf(owner.view)}`,
          content: (
            <ItemListView
              list={owner.list}
              view={owner.view}
              open={open}
              showBandcampList={NO_BANDCAMP_LIST}
              onSetHidden={owner.onSetHidden}
            />
          ),
        })),
      ]}
    />
  );
}
