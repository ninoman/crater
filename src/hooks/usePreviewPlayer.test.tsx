// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, type Mock, vi } from 'vitest';
import type { PreviewTrack } from '../bandcamp';
import {
  type PreviewPlayer,
  type PreviewPlayerOptions,
  usePreviewPlayer,
} from './usePreviewPlayer';

let container: HTMLElement;
let root: Root;
let preview: HTMLAudioElement;
let bandcamp: HTMLAudioElement;
let pauseBandcamp: Mock<() => void>;
let pausePreview: Mock<() => void>;
let tracks: PreviewTrack[];
let player: PreviewPlayer;
let storedSettings: Record<string, unknown>;
let sent: { type: string; payload: unknown }[];
/** What a preview waits for, to hold one back. */
let previewReady: Promise<void>;
/** The worker's events, as this tab's listeners get them. */
let listeners: Set<(message: unknown) => void>;
// Only ever forward, so one test's other tab is older than the next test's own play.
let clock = 0;

type PlayerProps = PreviewPlayerOptions & { url?: string };

function Player({ url = 'https://artist.bandcamp.com/album/one', ...options }: PlayerProps) {
  player = usePreviewPlayer(url, options);
  return null;
}

function track(title: string): PreviewTrack {
  return { itemKey: null, title, streamUrl: `https://bcbits.test/${title}`, duration: 100 };
}

/** An audio element whose `paused` is set by hand, since jsdom doesn't play media. */
function fakeAudio(paused: boolean): HTMLAudioElement {
  const audio = document.createElement('audio');
  Object.defineProperty(audio, 'paused', { value: paused, writable: true });
  return audio;
}

function reply(type: string): unknown {
  if (type === 'getPreview')
    return { tracks, startIndex: 0, matchKey: 'a1', trackCount: tracks.length };
  if (type === 'markTrackHeard') return { releaseHeard: false };
  return null;
}

async function openPreview(options: PlayerProps = {}) {
  await act(async () => root.render(<Player {...options} />));
}

function loadMetadata() {
  act(() => {
    preview.dispatchEvent(new Event('loadedmetadata'));
  });
}

/** Plays from `from` to `to` seconds in steps a browser would report. */
function playThrough(from: number, to: number) {
  act(() => {
    Object.assign(preview, { paused: false });
    preview.dispatchEvent(new Event('play'));
    for (let time = from; time <= to; time += 0.25) {
      preview.currentTime = time;
      preview.dispatchEvent(new Event('timeupdate'));
    }
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  tracks = [track('One')];
  storedSettings = {};
  sent = [];
  previewReady = Promise.resolve();
  listeners = new Set();
  vi.spyOn(Date, 'now').mockImplementation(() => ++clock);
  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: {
        addListener: (listener: (message: unknown) => void) => listeners.add(listener),
        removeListener: (listener: (message: unknown) => void) => listeners.delete(listener),
      },
      sendMessage: async (message: { type: string; payload: unknown }) => {
        sent.push(message);
        if (message.type === 'getPreview') await previewReady;
        return {
          ok: true,
          data: reply(message.type),
        };
      },
    },
    storage: { local: { get: async () => ({ settings: storedSettings }) } },
  });
  preview = fakeAudio(true);
  pausePreview = vi.fn<() => void>();
  preview.pause = pausePreview;
  // A real constructor call, so `new Audio()` returns the element built here.
  vi.stubGlobal(
    'Audio',
    vi.fn(function audio() {
      return preview;
    }),
  );
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);

  // Bandcamp's player: an audio element in the page.
  bandcamp = fakeAudio(false);
  pauseBandcamp = vi.fn<() => void>();
  bandcamp.pause = pauseBandcamp;
  document.body.append(bandcamp);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  bandcamp.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('pauses Bandcamp when the preview starts playing', async () => {
  await openPreview();
  expect(pauseBandcamp).not.toHaveBeenCalled();

  act(() => {
    preview.dispatchEvent(new Event('play'));
  });
  expect(pauseBandcamp).toHaveBeenCalledOnce();
});

it('pauses the preview when Bandcamp starts playing', async () => {
  await openPreview();
  pausePreview.mockClear();

  bandcamp.dispatchEvent(new Event('play'));
  expect(pausePreview).toHaveBeenCalledOnce();
});

it('stops watching Bandcamp once closed', async () => {
  await openPreview();
  act(() => root.render(null));
  pausePreview.mockClear();

  bandcamp.dispatchEvent(new Event('play'));
  expect(pausePreview).not.toHaveBeenCalled();
});

it('leaves an already paused Bandcamp player alone', async () => {
  Object.defineProperty(bandcamp, 'paused', { value: true });
  await openPreview();

  act(() => {
    preview.dispatchEvent(new Event('play'));
  });
  expect(pauseBandcamp).not.toHaveBeenCalled();
});

it("steps between the release's tracks and stops at either end", async () => {
  tracks = [track('One'), track('Two')];
  await openPreview();
  const title = () => (player.view.state === 'ready' ? player.view.track.title : null);

  act(() => player.previousTrack());
  expect(title()).toBe('One');
  act(() => player.nextTrack());
  expect(title()).toBe('Two');
  expect(preview.src).toBe('https://bcbits.test/Two');
  act(() => player.nextTrack());
  expect(title()).toBe('Two');
  act(() => player.previousTrack());
  expect(title()).toBe('One');
});

it('starts past the intro when asked, by the saved percent', async () => {
  storedSettings = { previewStartPercent: 30 };
  await openPreview({ skipIntro: true });
  loadMetadata();
  expect(preview.currentTime).toBe(30);
  expect(player.view.state === 'ready' && player.view.position).toBe(30);
});

it('stays muted until the seek lands, and leaves the volume alone', async () => {
  storedSettings = { previewStartPercent: 30 };
  await openPreview({ skipIntro: true });
  preview.volume = 0.4;
  expect(preview.muted).toBe(true);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();

  loadMetadata();
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
  act(() => {
    preview.currentTime = 0.1; // a blip from the start of the file
    preview.dispatchEvent(new Event('timeupdate'));
  });
  expect(preview.muted).toBe(true);

  act(() => {
    preview.currentTime = 30.1;
    preview.dispatchEvent(new Event('timeupdate'));
  });
  expect(preview.muted).toBe(false);
  expect(preview.volume).toBe(0.4);
});

it('unmutes when the stream fails', async () => {
  await openPreview({ skipIntro: true });
  expect(preview.muted).toBe(true);
  act(() => {
    preview.dispatchEvent(new Event('error'));
  });
  expect(preview.muted).toBe(false);
});

it('unmutes when play is refused', async () => {
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new Error('blocked'));
  await openPreview({ skipIntro: true });
  loadMetadata();
  await act(async () => {});
  expect(preview.muted).toBe(false);
});

it('unmutes on a track change, and mutes the next track again', async () => {
  tracks = [track('One'), track('Two')];
  await openPreview({ skipIntro: true });
  loadMetadata();
  expect(preview.muted).toBe(true);

  act(() => player.nextTrack());
  expect(pausePreview).toHaveBeenCalled();
  expect(preview.src).toBe('https://bcbits.test/Two');
  expect(preview.muted).toBe(true);
  // The first track's metadata arriving late must not start the second one early.
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
});

it('asks for a recommendation start only with skipIntro (decisions §63)', async () => {
  await openPreview({ skipIntro: true });
  expect(sent.find((m) => m.type === 'getPreview')?.payload).toMatchObject({
    recommendation: true,
  });
  sent = [];
  act(() => root.unmount());
  root = createRoot(container);
  await openPreview();
  expect(sent.find((m) => m.type === 'getPreview')?.payload).toMatchObject({
    recommendation: false,
  });
});

it('plays from the start without skipIntro, whatever the setting', async () => {
  storedSettings = { previewStartPercent: 30 };
  await openPreview();
  expect(preview.currentTime).toBe(0);
});

it('counts half a track against the part that played after the intro', async () => {
  storedSettings = { previewStartPercent: 80 };
  Object.defineProperty(preview, 'duration', { value: 100 });
  await openPreview({ skipIntro: true });

  // 20 s are left after the intro: 10 s is half of that, though short of 30 s or half of 100.
  playThrough(80, 90);
  act(() => {
    preview.dispatchEvent(new Event('ended'));
  });
  await act(async () => {});
  expect(sent.some((message) => message.type === 'markTrackHeard')).toBe(true);
});

it('sends each track heard on its own, so the release waits for all of them', async () => {
  tracks = [track('One'), track('Two')];
  await openPreview();
  playThrough(0, 31);
  playThrough(31, 40);
  act(() => player.nextTrack());
  playThrough(0, 31);
  await act(async () => {});

  expect(sent.filter((message) => message.type === 'markTrackHeard')).toEqual([
    {
      type: 'markTrackHeard',
      payload: { matchKey: 'a1', trackKey: '#0', trackCount: 2, source: 'preview' },
    },
    {
      type: 'markTrackHeard',
      payload: { matchKey: 'a1', trackKey: '#1', trackCount: 2, source: 'preview' },
    },
  ]);
});

it("doesn't resume the last release while the next one loads", async () => {
  await openPreview();
  const play = vi.spyOn(preview, 'play');
  previewReady = new Promise(() => undefined);
  await openPreview({ url: 'https://artist.bandcamp.com/album/two' });

  act(() => player.toggle());
  expect(player.view.state).toBe('loading');
  expect(play).not.toHaveBeenCalled();
});

it('says so when nothing of the release can be played, but not once it has', async () => {
  const onFailed = vi.fn();
  await openPreview({ onFailed });
  playThrough(0, 1);
  act(() => void preview.dispatchEvent(new Event('error')));
  expect(onFailed).not.toHaveBeenCalled();

  await openPreview({ onFailed, url: 'https://artist.bandcamp.com/album/two' });
  act(() => void preview.dispatchEvent(new Event('error')));
  expect(onFailed).toHaveBeenCalledOnce();

  tracks = [];
  await openPreview({ onFailed, url: 'https://artist.bandcamp.com/album/three' });
  expect(onFailed).toHaveBeenCalledTimes(2);
});

/** Sound started in another tab, asked for at `at`. */
function playElsewhere(at = Date.now()) {
  act(() => {
    for (const listener of listeners) listener({ event: 'playStarted', payload: { at } });
  });
}

const announced = () => sent.filter((message) => message.type === 'playStarted');

it('tells the other tabs when it plays, and pauses for a later play there', async () => {
  await openPreview();
  act(() => void preview.dispatchEvent(new Event('play')));
  expect(announced()).toEqual([{ type: 'playStarted', payload: { at: clock } }]);
  pausePreview.mockClear();
  pauseBandcamp.mockClear();

  playElsewhere();
  expect(pausePreview).toHaveBeenCalledOnce();
});

it("keeps playing through its own echo and another tab's older play", async () => {
  await openPreview();
  const before = Date.now();
  act(() => void preview.dispatchEvent(new Event('play')));
  pausePreview.mockClear();

  playElsewhere(clock);
  playElsewhere(before);
  expect(pausePreview).not.toHaveBeenCalled();
});

it('keeps its track and position once another tab takes over', async () => {
  tracks = [track('One'), track('Two')];
  await openPreview();
  act(() => player.nextTrack());
  loadMetadata();
  playThrough(0, 5);
  preview.pause = () => void preview.dispatchEvent(new Event('pause'));

  playElsewhere();
  expect(player.view).toMatchObject({ playing: false, position: 5, trackIndex: 1 });
});

it('loads the next track paused once another tab took over', async () => {
  tracks = [track('One'), track('Two')];
  await openPreview({ skipIntro: true });
  loadMetadata();
  playElsewhere();
  vi.mocked(HTMLMediaElement.prototype.play).mockClear();

  act(() => void preview.dispatchEvent(new Event('ended')));
  loadMetadata();
  expect(preview.src).toBe('https://bcbits.test/Two');
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  expect(preview.muted).toBe(false);
});

it('announces a track it moved on to as the old request, not a new one', async () => {
  tracks = [track('One'), track('Two')];
  await openPreview();
  loadMetadata();
  act(() => void preview.dispatchEvent(new Event('play')));
  const [first] = announced();

  act(() => void preview.dispatchEvent(new Event('ended')));
  loadMetadata();
  act(() => void preview.dispatchEvent(new Event('play')));
  expect(announced().at(-1)).toEqual(first);
});

it('says when the track changes, before the next one loads, but not on pause or seek', async () => {
  tracks = [track('One'), track('Two')];
  const loaded: string[] = [];
  const onTrackChange = vi.fn(() => void loaded.push(preview.src));
  await openPreview({ onTrackChange });
  loadMetadata();
  onTrackChange.mockClear();
  loaded.length = 0;

  act(() => {
    preview.dispatchEvent(new Event('pause'));
    player.toggle();
    player.seek(30);
    preview.dispatchEvent(new Event('seeking'));
  });
  expect(onTrackChange).not.toHaveBeenCalled();

  act(() => player.nextTrack());
  act(() => player.previousTrack());
  // The queue moving on by itself.
  act(() => {
    preview.dispatchEvent(new Event('ended'));
  });
  expect(loaded).toEqual([
    'https://bcbits.test/One',
    'https://bcbits.test/Two',
    'https://bcbits.test/One',
  ]);

  onTrackChange.mockClear();
  await openPreview({ onTrackChange, url: 'https://artist.bandcamp.com/album/two' });
  expect(onTrackChange).toHaveBeenCalled();
});

it('plays at the tempo, with or without the key', async () => {
  const at = (percent: number, keyLock: boolean) =>
    openPreview({ tempo: { percent, range: 100, keyLock } });
  await at(-3, false);
  expect(preview).toMatchObject({ playbackRate: 0.97, defaultPlaybackRate: 0.97 });
  expect(preview.preservesPitch).toBe(false);
  await at(8, true);
  expect(preview.playbackRate).toBe(1.08);
  expect(preview.preservesPitch).toBe(true);
});
