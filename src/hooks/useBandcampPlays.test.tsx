// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReleasePreview } from '../bandcamp';
import { useBandcampPlays } from './useBandcampPlays';

let container: HTMLElement;
let root: Root;
let audio: HTMLAudioElement;
let sent: { type: string; payload: unknown }[];

const stream = (trackId: number) => `https://t4.bcbits.test/stream/x/mp3-128/${trackId}`;
const PAGE: ReleasePreview = {
  matchKey: 'a1',
  tracks: [
    { itemKey: 't1', title: 'One', duration: 100, streamUrl: `${stream(1)}?token=old` },
    { itemKey: 't2', title: 'Two', duration: 100, streamUrl: `${stream(2)}?token=old` },
  ],
  trackCount: 2,
  startIndex: 0,
};

function Recorder() {
  useBandcampPlays(PAGE);
  return null;
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  sent = [];
  vi.stubGlobal('chrome', {
    runtime: {
      sendMessage: async (message: { type: string; payload: unknown }) => {
        sent.push(message);
        return { ok: true, data: null };
      },
    },
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Recorder />));
  // Bandcamp's player: an audio element in the page, its playhead moved by hand here.
  audio = document.createElement('audio');
  document.body.append(audio);
  Object.defineProperty(audio, 'paused', { value: false, writable: true });
  playing(1);
});

/** Bandcamp's player on a track, its stream signed afresh. */
function playing(trackId: number) {
  Object.defineProperty(audio, 'currentSrc', {
    value: `${stream(trackId)}?token=new`,
    configurable: true,
  });
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  audio.remove();
  vi.unstubAllGlobals();
});

function playTo(seconds: number) {
  Object.defineProperty(audio, 'currentTime', { value: seconds, configurable: true });
  audio.dispatchEvent(new Event('timeupdate'));
}

const heardTrack = (trackKey: string) => ({
  type: 'markTrackHeard',
  payload: { matchKey: 'a1', trackKey, trackCount: 2, source: 'bandcamp' },
});

it('records each track Bandcamp’s player plays for 30 seconds', () => {
  for (let t = 0; t <= 29; t += 0.5) playTo(t);
  expect(sent).toEqual([]);

  for (let t = 29.5; t <= 32; t += 0.5) playTo(t);
  expect(sent).toEqual([heardTrack('t1')]);

  playing(2);
  for (let t = 0; t <= 31; t += 0.5) playTo(t);
  expect(sent).toEqual([heardTrack('t1'), heardTrack('t2')]);
});

it('starts the count over on a new track', () => {
  for (let t = 0; t <= 20; t += 0.5) playTo(t);
  playing(2);
  for (let t = 0; t <= 20; t += 0.5) playTo(t);
  expect(sent).toEqual([]);
});

it('doesn’t count seeking through a track as listening', () => {
  playTo(0);
  audio.dispatchEvent(new Event('seeking'));
  playTo(120);
  playTo(240);

  expect(sent).toEqual([]);
});
