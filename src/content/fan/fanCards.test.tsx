// @vitest-environment jsdom
// Someone's profile against a fake worker and a stand-in for Bandcamp's handlers: plays go to our
// player, hearts are saved through the worker, and both fall back to Bandcamp.
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fixtureText } from '../../../tests/fixtures';
import { playerStore } from '../../hooks/playerStore';
import { PlayerHost } from '../player/PlayerHost';
import { mountShadow } from '../shared/mountShadow';
import { FanCardTagPrompt } from '../shared/TagPrompt';
import { FanCardHearts } from './FanCardHearts';
import { FanCardPlayer } from './FanCardPlayer';

// One per test: hearts changed on a page are remembered for as long as it's open.
const [PLAYED, NEXT, HEARTED, BOTH, REFUSED, QUICK] = [
  104837503, 2284741502, 3140676607, 4045326253, 3138472352, 1063739107,
];
const OWNED = 119313503;

type Message = { type: string; payload: Record<string, unknown> };
let sent: Message[];
let wishlistAnswer: string;
let previewFails: boolean;
let wishlisted: boolean;
let bandcampPlays: Element[];
let bandcampHearts: Element[];
let audio: HTMLAudioElement;
let unmount: () => void;

async function answer({ type, payload }: Message): Promise<unknown> {
  switch (type) {
    case 'getPreview': {
      if (previewFails) throw new Error('blocked');
      const { itemKey } = payload.card as { itemKey: string };
      const track = { itemKey, title: 'One', streamUrl: 'https://bcbits.test/1', duration: 100 };
      return { tracks: [track], startIndex: 0, matchKey: itemKey, trackCount: 1 };
    }
    case 'setWishlisted':
      return { status: wishlistAnswer };
    case 'markCardWishlisted':
      wishlisted = true;
      return true;
    case 'listTags':
      return [{ id: 1, name: 'dub', nameKey: 'dub' }];
    case 'getItemTags':
      return wishlisted ? { source: 'wishlist', tagIds: [] } : null;
    case 'cartKeys':
      return [];
    default:
      return null;
  }
}

function find(root: ParentNode, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}
const card = (id: number) => find(document, `#collection-item-container_${id}`);
const inShadow = (selector: string) =>
  [...document.querySelectorAll('crater-root')].flatMap((host) => [
    ...(host.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
  ]);
const dock = () => inShadow('.dh-player-dock')[0];
const playerHeart = () => inShadow('.dh-player-dock button[aria-label^="Wishlist"]')[0];
const pickers = () => inShadow('.dh-tag-picker');
const isHearted = (id: number) =>
  find(card(id), '.collection-item-actions').classList.contains('wishlisted');
const saves = () => sent.filter((m) => m.type === 'setWishlisted').map((m) => m.payload);

/** Clicks, then lets observers fire, the fake worker answer and React commit. */
async function click(element: HTMLElement | undefined): Promise<void> {
  if (!element) throw new Error('nothing to click');
  await act(async () => {
    element.click();
    for (let i = 0; i < 8; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
const play = (id: number) => click(find(card(id), '.item_link_play'));
const clickHeart = (id: number, on: boolean) =>
  click(find(card(id), on ? '.wishlist-msg .trigger' : '.wishlisted-msg .trigger'));

/** Records what reaches Bandcamp's own handlers. */
function bandcampHandler({ target }: Event) {
  if (!(target instanceof Element)) return;
  const item = target.closest('.collection-item-container');
  if (!item) return;
  if (target.closest('.track_play_auxiliary')) bandcampPlays.push(item);
  if (target.closest('.wishlist-msg, .wishlisted-msg')) bandcampHearts.push(item);
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(Element.prototype, { checkVisibility: () => true });
  const page = new DOMParser().parseFromString(fixtureText('fan-page-in-common.html'), 'text/html');
  document.body.innerHTML = page.getElementById('grids')?.outerHTML ?? '';
  sent = [];
  wishlistAnswer = 'done';
  previewFails = false;
  wishlisted = false;
  bandcampPlays = [];
  bandcampHearts = [];
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  audio = document.createElement('audio');
  Object.defineProperty(audio, 'paused', { value: true, writable: true });
  // As a browser does; jsdom plays no media.
  audio.play = async () => {
    Object.assign(audio, { paused: false });
    audio.dispatchEvent(new Event('play'));
  };
  audio.pause = () => {
    if (audio.paused) return;
    Object.assign(audio, { paused: true });
    audio.dispatchEvent(new Event('pause'));
  };
  vi.stubGlobal(
    'Audio',
    vi.fn(function newAudio() {
      return audio;
    }),
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: { addListener: () => {}, removeListener: () => {} },
      sendMessage: async (message: Message) => {
        sent.push(message);
        try {
          return { ok: true, data: await answer(message) };
        } catch (error) {
          return { ok: false, error: String(error) };
        }
      },
    },
    storage: {
      local: { get: async () => ({}) },
      onChanged: { addListener: () => undefined, removeListener: () => undefined },
    },
  });
  document.body.addEventListener('click', bandcampHandler);
  await act(async () => {
    unmount = mountShadow(
      document.body,
      <>
        <PlayerHost />
        <FanCardPlayer />
        <FanCardHearts />
        <FanCardTagPrompt />
      </>,
    );
  });
});

afterEach(async () => {
  await act(async () => {
    playerStore.stop();
    unmount();
  });
  document.body.removeEventListener('click', bandcampHandler);
  document.body.innerHTML = '';
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const startPlaying = () => act(async () => void audio.dispatchEvent(new Event('loadedmetadata')));

it('plays a card in our player, and a second click pauses it', async () => {
  await play(PLAYED);
  await startPlaying();
  expect(dock()?.textContent).toContain('Claudio PRC - Grainphase');
  expect(sent.find((m) => m.type === 'getPreview')?.payload).toMatchObject({
    card: { itemKey: `t${PLAYED}`, bandId: 675327826 },
  });
  expect(card(PLAYED).classList.contains('playing')).toBe(true);

  await play(PLAYED);
  expect(audio.paused).toBe(true);
  expect(card(PLAYED).classList.contains('playing')).toBe(false);
  expect(bandcampPlays).toEqual([]);
});

it('replaces the card playing with the next one', async () => {
  await play(PLAYED);
  await startPlaying();
  await play(NEXT);
  await startPlaying();
  expect(inShadow('.dh-player-dock')).toHaveLength(1);
  expect(dock()?.textContent).toContain('Anxsrv');
  expect(card(PLAYED).classList.contains('playing')).toBe(false);
  expect(card(NEXT).classList.contains('playing')).toBe(true);
});

it('has no heart or cart for what you own', async () => {
  await play(OWNED);
  expect(dock()?.textContent).toContain('Expectation Vol. 1');
  expect(playerHeart()).toBeUndefined();
  expect(inShadow('.dh-player-dock button[aria-label$="in cart"]')).toEqual([]);
});

it('hands a card it cannot play to Bandcamp, with its next clicks', async () => {
  previewFails = true;
  await play(PLAYED);
  expect(bandcampPlays).toEqual([card(PLAYED)]);

  // Bandcamp's own player starts, and closes ours.
  const theirs = document.createElement('audio');
  document.body.append(theirs);
  await act(async () => void theirs.dispatchEvent(new Event('play')));
  expect(dock()).toBeUndefined();

  await play(PLAYED);
  expect(bandcampPlays).toHaveLength(2);
  previewFails = false;
  await play(NEXT);
  expect(bandcampPlays).toHaveLength(2);
  expect(dock()?.textContent).toContain('Anxsrv');
});

it('saves a card heart through the worker, never through Bandcamp', async () => {
  await clickHeart(HEARTED, true);
  expect(isHearted(HEARTED)).toBe(true);
  expect(pickers()).toHaveLength(1);
  await clickHeart(HEARTED, false);
  expect(isHearted(HEARTED)).toBe(false);
  expect(pickers()).toEqual([]);

  expect(saves()).toMatchObject([
    { release: { itemKey: `t${HEARTED}` }, wishlisted: true, source: 'fan-page' },
    { release: { itemKey: `t${HEARTED}` }, wishlisted: false, source: 'fan-page' },
  ]);
  expect(bandcampHearts).toEqual([]);
});

it("keeps the player's heart and the card's the same, with one picker and one save", async () => {
  await play(BOTH);
  await click(playerHeart());
  expect(isHearted(BOTH)).toBe(true);
  expect(playerHeart()?.getAttribute('aria-pressed')).toBe('true');
  expect(pickers()).toHaveLength(1);
  expect(saves()).toHaveLength(1);

  await clickHeart(BOTH, false);
  expect(isHearted(BOTH)).toBe(false);
  expect(playerHeart()?.getAttribute('aria-pressed')).toBe('false');
  expect(pickers()).toEqual([]);
  expect(saves()).toHaveLength(2);
});

it('asks Bandcamp to save a heart the worker could not', async () => {
  wishlistAnswer = 'signed-out';
  await clickHeart(REFUSED, true);
  expect(saves()).toHaveLength(1);
  expect(bandcampHearts).toEqual([card(REFUSED)]);
  expect(isHearted(REFUSED)).toBe(true);
});

it('saves a quick add and removal in order', async () => {
  find(card(QUICK), '.wishlist-msg').click();
  await click(find(card(QUICK), '.wishlisted-msg'));
  expect(saves().map((payload) => payload.wishlisted)).toEqual([true, false]);
  expect(isHearted(QUICK)).toBe(false);
});
