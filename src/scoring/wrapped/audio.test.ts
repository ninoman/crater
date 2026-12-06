import { describe, expect, it } from 'vitest';
import type { ItemKey } from '../../bandcamp';
import { excerptSeconds, excerptStart, pickWrappedTrack } from './audio';

const URL = 'https://a.bandcamp.com/album/x';
const track = (itemKey: string | null, duration: number) => ({
  itemKey: itemKey as ItemKey | null,
  duration,
});
const tracks = [track('t1', 200), track('t2', 40), track('t3', 300)];

describe('pickWrappedTrack', () => {
  it("takes the preview's own pick", () => {
    expect(pickWrappedTrack(tracks, 2, URL, new Set())).toBe(2);
  });

  it('moves past a track another slide played, wrapping round', () => {
    expect(pickWrappedTrack(tracks, 2, URL, new Set(['t3']))).toBe(0);
  });

  it('skips a track under a minute while a longer one is left', () => {
    expect(pickWrappedTrack(tracks, 1, URL, new Set())).toBe(2);
  });

  it('plays a short track when nothing longer is left', () => {
    expect(pickWrappedTrack(tracks, 0, URL, new Set(['t1', 't3']))).toBe(1);
  });

  it('answers null once every track was played', () => {
    expect(pickWrappedTrack(tracks, 0, URL, new Set(['t1', 't2', 't3']))).toBeNull();
    expect(pickWrappedTrack([], 0, URL, new Set())).toBeNull();
  });

  it('keys an unnamed track by the release and its place', () => {
    const unnamed = [track(null, 200), track(null, 200)];
    expect(pickWrappedTrack(unnamed, 0, URL, new Set([`${URL}#0`]))).toBe(1);
  });
});

describe('excerptStart', () => {
  it('starts about 38 % in', () => {
    expect(excerptStart(300)).toBe(114);
  });

  it('starts early enough that the excerpt fits before the end', () => {
    expect(excerptStart(60)).toBe(22);
    expect(excerptStart(45)).toBe(15);
  });

  it('starts a short or unknown-length track at 0', () => {
    expect(excerptStart(30)).toBe(0);
    expect(excerptStart(0)).toBe(0);
    expect(excerptStart(Number.NaN)).toBe(0);
  });
});

describe('excerptSeconds', () => {
  it('covers a slide and the silent slides after it, with slack', () => {
    const story = [['a'], [], [], ['b'], []];
    expect(excerptSeconds(story, 0)).toBe(60);
    expect(excerptSeconds(story, 3)).toBe(45);
  });

  it('never asks for less than the usual excerpt', () => {
    expect(excerptSeconds([['a'], ['b']], 0)).toBe(30);
  });
});

describe('excerptStart for a long run', () => {
  it('starts early enough for the whole run', () => {
    expect(excerptStart(120, 60)).toBe(45);
  });
});
