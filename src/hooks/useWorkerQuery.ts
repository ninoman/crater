import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { type EventType, onWorkerEvent } from '../shared/messages';
import { onFollowingChanged } from './followingChanges';

export type QueryView<T> =
  | { state: 'loading' }
  /** `loadedAt` stands in for now when showing how old the data is. */
  | { state: 'ready'; data: T; loadedAt: number }
  | { state: 'error'; error: string };

export interface WorkerQueryOptions<T> {
  /** Worker events that refetch in place. */
  refetchOn?: readonly EventType[];
  /** Also refetch when tags, followings or tagged wishlist items change in this page. */
  followingChanges?: boolean;
  /** False holds the query at loading, e.g. until the worker has saved the open release. */
  enabled?: boolean;
  /** Combines the data on screen with a new answer. Not called after loading or an error. */
  merge?: (shown: T, next: T) => T;
}

export interface WorkerQuery<T> {
  view: QueryView<T>;
  /** Back to loading, then asks again, e.g. after an error. */
  reload: () => void;
  /** Asks again and keeps the current data on screen until the answer lands. */
  refresh: () => void;
  /** Shows an answer the worker pushed, and drops any request still in flight. */
  supply: (data: T) => void;
  /** For optimistic edits of the rows on screen. */
  setView: Dispatch<SetStateAction<QueryView<T>>>;
}

/**
 * Runs `fetch` when `key` changes and again on `refetchOn` events. `key` must cover everything
 * `fetch` reads. Only the newest request may set the view, so a slow answer for an old key or
 * before a `reload` can't win. A `refresh` never supersedes a request in flight (a scan can
 * refresh every few seconds, which would drop every answer); it asks again once that one lands.
 */
export function useWorkerQuery<T>(
  key: string,
  fetch: () => Promise<T>,
  { refetchOn = [], followingChanges = false, enabled = true, merge }: WorkerQueryOptions<T> = {},
): WorkerQuery<T> {
  const [view, setView] = useState<QueryView<T>>({ state: 'loading' });
  const fetchRef = useRef(fetch);
  fetchRef.current = fetch;
  const mergeRef = useRef(merge);
  mergeRef.current = merge;
  const latest = useRef(0);
  const inFlight = useRef(false);
  const refreshQueued = useRef(false);

  const start = useCallback(function start() {
    const request = ++latest.current;
    inFlight.current = true;
    refreshQueued.current = false;
    const settle = (next: QueryView<T>) => {
      if (request !== latest.current) return;
      inFlight.current = false;
      setView((current) =>
        next.state === 'ready' && current.state === 'ready' && mergeRef.current
          ? { ...next, data: mergeRef.current(current.data, next.data) }
          : next,
      );
      if (refreshQueued.current) start();
    };
    fetchRef.current().then(
      (data) => settle({ state: 'ready', data, loadedAt: Date.now() }),
      (error: unknown) => settle({ state: 'error', error: String(error) }),
    );
  }, []);

  const refresh = useCallback(() => {
    if (inFlight.current) refreshQueued.current = true;
    else start();
  }, [start]);

  const reload = useCallback(() => {
    setView({ state: 'loading' });
    start();
  }, [start]);

  const supply = useCallback((data: T) => {
    latest.current++;
    inFlight.current = false;
    setView({ state: 'ready', data, loadedAt: Date.now() });
  }, []);

  const events = refetchOn.join(',');
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for what `fetch` reads; `events` for `refetchOn`
  useEffect(() => {
    if (!enabled) return;
    reload();
    const offs = events
      ? (events.split(',') as EventType[]).map((type) => onWorkerEvent(type, refresh))
      : [];
    if (followingChanges) offs.push(onFollowingChanged(refresh));
    return () => {
      // Answers still in flight belong to the old key.
      latest.current++;
      inFlight.current = false;
      for (const off of offs) off();
    };
  }, [key, enabled, events, followingChanges, reload, refresh]);

  return { view, reload, refresh, supply, setView };
}
