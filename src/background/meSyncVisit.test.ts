import { beforeEach, describe, expect, it, vi } from 'vitest';

const getMe = vi.hoisted(() => vi.fn());
const saveViewer = vi.hoisted(() => vi.fn());
const load = vi.hoisted(() => vi.fn());

vi.mock('../db', () => ({
  db: {},
  getMe,
  saveViewer,
  countFollowing: vi.fn(),
  countOwnership: vi.fn(),
}));
vi.mock('./scanner/state', () => ({ chromeScannerStore: { load } }));
vi.mock('./recommend', () => ({ refreshCrateMates: vi.fn() }));

import { onPageSeen } from './meSync';

const viewer = { fanId: 1, username: 'fan' } as never;
// A sync that starts reads the scanner state first; the import flag ends it right there.
const syncsStarted = () => load.mock.calls.length;

beforeEach(() => {
  vi.clearAllMocks();
  load.mockResolvedValue({ backingUp: true });
});

describe('onPageSeen', () => {
  it('syncs on every visit to your own profile, even right after a sync', async () => {
    const me = { fanId: 1, username: 'fan', syncedAt: Date.now() };
    getMe.mockResolvedValue(me);
    saveViewer.mockResolvedValue(me);
    await onPageSeen(viewer, false, true);
    await vi.waitFor(() => expect(syncsStarted()).toBe(1));
    await onPageSeen(viewer, false, true);
    await vi.waitFor(() => expect(syncsStarted()).toBe(2));
  });

  it('leaves other pages alone while the last sync is fresh', async () => {
    const me = { fanId: 1, username: 'fan', syncedAt: Date.now() };
    getMe.mockResolvedValue(me);
    saveViewer.mockResolvedValue(me);
    await onPageSeen(viewer, false, false);
    await new Promise((resolve) => setTimeout(resolve));
    expect(syncsStarted()).toBe(0);
  });

  it('joins a sync that is already running instead of starting another', async () => {
    const me = { fanId: 1, username: 'fan', syncedAt: Date.now() };
    getMe.mockResolvedValue(me);
    saveViewer.mockResolvedValue(me);
    let release: (state: { backingUp: boolean }) => void = () => {};
    load.mockReturnValue(new Promise((resolve) => (release = resolve)));
    await onPageSeen(viewer, false, true);
    await onPageSeen(viewer, false, true);
    await vi.waitFor(() => expect(syncsStarted()).toBe(1));
    release({ backingUp: true });
  });
});
