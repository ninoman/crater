// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderSlideVideo } from '../wrapped/renderSlideVideo';
import { saveFile } from './saveFile';
import { type SlideVideoRequest, useSlideVideo } from './useSlideVideo';
import type { ReadyAudio } from './useWrappedAudio';

vi.mock('../wrapped/renderSlideVideo', () => ({ renderSlideVideo: vi.fn() }));
vi.mock('../wrapped/slideMusic', () => ({
  decodeTrack: vi.fn(async () => ({ duration: 300 })),
  mixMusic: vi.fn(async () => ({})),
}));
vi.mock('./saveFile', () => ({ saveFile: vi.fn() }));

let container: HTMLElement;
let root: Root;
let hook: ReturnType<typeof useSlideVideo>;
let audioGranted: boolean;

function Harness() {
  hook = useSlideVideo(2026);
  return null;
}

const music: ReadyAudio = {
  status: 'ready',
  release: {
    itemKey: 'a1',
    title: 'One',
    artist: 'Someone',
    url: 'https://x.bandcamp.com/album/one',
    artId: null,
  },
  trackKey: 't1',
  title: 'Track',
  streamUrl: 'https://t4.bcbits.com/stream/1',
  duration: 300,
};
const request: SlideVideoRequest = {
  slide: null,
  name: 'top-artists',
  music,
  overlay: null,
  endCard: false,
};

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  audioGranted = true;
  vi.mocked(renderSlideVideo).mockReset();
  vi.mocked(saveFile).mockReset();
  vi.stubGlobal('chrome', {
    permissions: {
      contains: async () => false,
      request: async ({ origins }: { origins: string[] }) =>
        origins.includes('https://t4.bcbits.com/*') ? audioGranted : true,
    },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  });
  container = document.createElement('div');
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("renders the slide's plan with its track line and saves an .mp4 named like the image", async () => {
  vi.mocked(renderSlideVideo).mockResolvedValue(new Blob(['mp4']));
  const overlay = <p>Track — Artist</p>;
  await act(() => hook.save({ ...request, overlay }));
  expect(vi.mocked(renderSlideVideo).mock.calls[0]?.[1]).toMatchObject({
    plan: { frames: 450, startS: 114 },
    overlay,
    withArt: true,
  });
  expect(saveFile).toHaveBeenCalledWith('crater-wrapped-2026-top-artists.mp4', expect.any(Blob));
  expect(hook.status).toEqual({ state: 'idle' });
});

it('stops with a message, never a silent video, when the audio permission is declined', async () => {
  audioGranted = false;
  await act(() => hook.save(request));
  expect(hook.status).toEqual({ state: 'no-sound' });
  expect(renderSlideVideo).not.toHaveBeenCalled();
});

it('says so when the slide has no music', async () => {
  await act(() => hook.save({ ...request, music: null }));
  expect(hook.status.state).toBe('error');
  expect(renderSlideVideo).not.toHaveBeenCalled();
});

it('goes back to idle without saving when cancelled', async () => {
  vi.mocked(renderSlideVideo).mockImplementation(
    (_slide, { signal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(signal.reason)),
      ),
  );
  let saving: Promise<void> = Promise.resolve();
  await act(async () => {
    saving = hook.save(request);
  });
  await act(async () => {
    hook.cancel();
    await saving;
  });
  expect(hook.status).toEqual({ state: 'idle' });
  expect(saveFile).not.toHaveBeenCalled();
});

it('reports a failed render', async () => {
  vi.mocked(renderSlideVideo).mockRejectedValue(new Error("this browser can't write MP4 video"));
  await act(() => hook.save(request));
  expect(hook.status).toEqual({ state: 'error', error: "this browser can't write MP4 video" });
});
