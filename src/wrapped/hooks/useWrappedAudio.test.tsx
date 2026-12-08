// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ItemKey } from '../../bandcamp';
import type { WrappedRelease, WrappedTrack } from '../../shared/wrapped';
import type { WrappedAudio } from '../../shared/wrappedAudio';
import {
  useWrappedAudio,
  type WrappedAudioControls,
  type WrappedAudioInput,
} from './useWrappedAudio';

let container: HTMLElement;
let root: Root;
let audios: HTMLAudioElement[];
let sent: { releases: WrappedRelease[]; avoid: string[] }[];
let controls: WrappedAudioControls;

const release = (n: number): WrappedRelease => ({
  itemKey: `a${n}` as ItemKey,
  title: `R${n}`,
  artist: 'X',
  url: `https://x.bandcamp.com/album/r${n}`,
  artId: null,
});
const story: WrappedTrack[] = [[release(0)], [], [release(2)]];

function Player(input: WrappedAudioInput) {
  controls = useWrappedAudio(input);
  return null;
}

async function render(
  input: Omit<WrappedAudioInput, 'tracks' | 'fadeOutBy'> & { fadeOutBy?: number | null },
) {
  await act(async () => root.render(<Player tracks={story} fadeOutBy={null} {...input} />));
}

/** Animation frames run by hand; a cancelled frame doesn't run. */
function manualFrames() {
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++next, callback);
    return next;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  return (at: number) => {
    for (const [id, callback] of [...frames]) {
      if (!frames.delete(id)) continue;
      callback(at);
    }
  };
}

/** The element now playing gets its metadata: a 300 s track. */
function loadMetadata(audio: HTMLAudioElement) {
  Object.defineProperty(audio, 'duration', { value: 300 });
  Object.defineProperty(audio, 'readyState', { value: HTMLMediaElement.HAVE_METADATA });
  act(() => {
    audio.dispatchEvent(new Event('loadedmetadata'));
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  audios = [];
  sent = [];
  vi.stubGlobal(
    'Audio',
    vi.fn(function audio() {
      const element = document.createElement('audio');
      audios.push(element);
      return element;
    }),
  );
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: async ({ payload }: { payload: (typeof sent)[number] }) => {
        sent.push(payload);
        const key = `t${payload.releases[0]?.title}`;
        const data: WrappedAudio = {
          status: 'ready',
          release: payload.releases[0] ?? release(9),
          trackKey: key,
          title: key,
          streamUrl: `https://stream.test/${key}`,
          duration: 300,
        };
        return { ok: true, data };
      },
    },
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('loads the first track before Start, from about 38 % in, and plays only after it', async () => {
  await render({ index: 0, playing: false });
  const loaded = audios.find((audio) => audio.src.endsWith('/tR0'));
  expect(loaded).toBeDefined();
  if (!loaded) return;
  loadMetadata(loaded);
  expect(loaded.currentTime).toBe(114);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();

  await render({ index: 0, playing: true });
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
  expect(controls.nowPlaying?.title).toBe('tR0');
});

it('keeps the track through a step with no music, and avoids tracks already picked', async () => {
  await render({ index: 0, playing: true });
  await render({ index: 1, playing: true });
  expect(controls.nowPlaying?.title).toBe('tR0');

  await render({ index: 2, playing: true });
  expect(sent.map((payload) => payload.avoid)).toEqual([[], ['tR0']]);
  expect(controls.nowPlaying?.title).toBe('tR2');
});

it('mutes both players, on by default', async () => {
  await render({ index: 0, playing: true });
  expect(controls.muted).toBe(false);
  act(() => controls.toggleMute());
  expect(controls.muted).toBe(true);
  expect(audios.every((audio) => audio.muted)).toBe(true);
});

it('fades the old track out on a frame stamped before the crossfade began', async () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  await render({ index: 0, playing: true });
  const first = audios.find((audio) => audio.src.endsWith('/tR0'));
  if (!first) throw new Error('no first track');
  first.volume = 1;
  await render({ index: 2, playing: true });
  const fadeOut = frames.splice(0).at(-1);
  if (!fadeOut) throw new Error('no fade-out');
  // A frame's timestamp is when the frame began, which can be just before the fade started.
  expect(() => fadeOut(performance.now() - 5)).not.toThrow();
  frames.splice(0).at(-1)?.(performance.now() + 1000);
  expect(first.volume).toBe(0);
});

it("fades a slide's track with the clock before the next track, and holds the fade while paused", async () => {
  const runFrames = manualFrames();
  await render({ index: 0, playing: true, fadeOutBy: 15000 });
  const first = audios.find((audio) => audio.src.endsWith('/tR0'));
  if (!first) throw new Error('no first track');
  // Step 1 keeps the track; step 2 changes it, so step 1's end fades.
  await render({ index: 1, playing: true, fadeOutBy: 15000 });
  runFrames(performance.now() + 14100);
  expect(first.volume).toBeCloseTo(0.5);

  await render({ index: 1, playing: false, fadeOutBy: 15000 });
  runFrames(performance.now() + 5000);
  await render({ index: 1, playing: true, fadeOutBy: 15000 });
  runFrames(performance.now() + 450);
  expect(first.volume).toBeCloseTo(0.25);
});

it("doesn't resume the old track when a paused story moves to a step with another", async () => {
  await render({ index: 0, playing: true });
  const first = audios.find((audio) => audio.src.endsWith('/tR0'));
  if (!first) throw new Error('no first track');
  loadMetadata(first);
  await render({ index: 0, playing: false });
  vi.mocked(HTMLMediaElement.prototype.play).mockClear();

  // Next unpauses the story in the same render as the step change.
  await render({ index: 2, playing: true });
  expect(vi.mocked(HTMLMediaElement.prototype.play).mock.contexts).not.toContain(first);
  expect(controls.nowPlaying?.title).toBe('tR2');
});
