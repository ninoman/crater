import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RowList, RowSlotProvider } from './Row';

export interface VirtualRowListProps<R> {
  label: string;
  rows: readonly R[];
  keyOf: (row: R) => string;
  /** The playing row's key: it stays rendered, and is scrolled into view when it changes. */
  activeKey: string | null;
  /** Renders the row's `Row` (directly or through a component built on it). */
  children: (row: R) => ReactNode;
}

/** Shorter lists render whole: they don't lag, and find-in-page keeps working. */
const VIRTUAL_FROM = 60;
/** A first guess; every rendered row is measured. */
const ROW_HEIGHT = 75;
const OVERSCAN = 8;

/** A RowList that renders only the rows near the view of the `Panel` it scrolls in. */
export function VirtualRowList<R>(props: VirtualRowListProps<R>) {
  if (props.rows.length >= VIRTUAL_FROM) return <Virtual {...props} />;
  return <RowList label={props.label}>{props.rows.map(props.children)}</RowList>;
}

function Virtual<R>({ label, rows, keyOf, activeKey, children }: VirtualRowListProps<R>) {
  const list = useRef<HTMLUListElement>(null);
  const [scroller, setScroller] = useState<Element | null>(null);
  // Where the list starts in the scrolled content: tabs, notices and the toolbar sit above it.
  const [top, setTop] = useState(0);
  // Kept rendered, so focus, an open menu or a tag picker doesn't go with a scroll.
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const measureTop = useCallback(() => {
    const el = list.current;
    if (!el || !scroller) return;
    setTop(
      Math.round(
        el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop,
      ),
    );
  }, [scroller]);
  useLayoutEffect(() => {
    setScroller(list.current?.closest('.dh-panel__body') ?? null);
  }, []);
  useLayoutEffect(measureTop);
  // What's above can change height without this list rendering.
  useEffect(() => {
    scroller?.addEventListener('scroll', measureTop, { passive: true });
    return () => scroller?.removeEventListener('scroll', measureTop);
  }, [scroller, measureTop]);

  const keys = rows.map(keyOf);
  const active = activeKey === null ? -1 : keys.indexOf(activeKey);
  const focused = focusedKey === null ? -1 : keys.indexOf(focusedKey);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => keys[index] ?? index,
    overscan: OVERSCAN,
    scrollMargin: top,
    rangeExtractor: (range) => {
      // First and last too, so Tab and Shift+Tab enter the list at its real ends.
      const kept = [0, range.count - 1, active, focused].filter((i) => i >= 0);
      return [...new Set([...defaultRangeExtractor(range), ...kept])].sort((a, b) => a - b);
    },
  });

  // Next and previous can land on a row far from the view.
  const scrolledTo = useRef(activeKey);
  useEffect(() => {
    if (!scroller || activeKey === scrolledTo.current) return;
    scrolledTo.current = activeKey;
    if (active >= 0) virtualizer.scrollToIndex(active);
  });

  return (
    <ul
      ref={list}
      className="dh-row-list dh-row-list--virtual"
      aria-label={label}
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((item) => {
        const row = rows[item.index];
        const key = keys[item.index];
        if (row === undefined || key === undefined) return null;
        return (
          <RowSlotProvider
            key={key}
            value={{
              ref: virtualizer.measureElement,
              index: item.index,
              count: rows.length,
              top: item.start - top,
              onFocus: () => setFocusedKey(key),
            }}
          >
            {children(row)}
          </RowSlotProvider>
        );
      })}
    </ul>
  );
}
