import { afterEach, expect, it } from 'vitest';
import { type PlayerSource, type PlayItem, playerStore } from './playerStore';

const source = (id: string): PlayerSource => ({
  id,
  docked: true,
  skipIntro: false,
  advance: false,
  shop: null,
});
const item = (matchKey: PlayItem['matchKey']): PlayItem => ({
  matchKey,
  url: `https://artist.bandcamp.com/album/${matchKey}`,
  artist: 'Artist',
  title: matchKey,
});

afterEach(() => playerStore.stop());

it('replaces what is playing when another list starts, and ignores the old list after', () => {
  playerStore.start(source('collection'), [item('a1')], 'a1');
  playerStore.start(source('wishlist'), [item('a2')], 'a2');
  playerStore.setItems('collection', []);

  expect(playerStore.getSession()).toMatchObject({ id: 'wishlist', queue: { current: 'a2' } });
});
