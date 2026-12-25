// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import {
  onFanCardHeart,
  onFanCardPlay,
  playOnBandcamp,
  pressCardHeart,
  readFanCardPlay,
  saveCardHeartOnBandcamp,
  showCardPlaying,
  showCardWishlisted,
  wishlistedCardKeys,
} from './fanCardPlayer';

const TRACK = 104837503;
const ALBUM = 2842873304;
const OWNED = 119313503;

function find(root: ParentNode, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}
const card = (id: number) => find(document, `#collection-item-container_${id}`);
const cover = (id: number) => find(card(id), '.item_link_play');

/** Stands in for Bandcamp's handler, which sits above the grids. */
let bandcamp: ReturnType<typeof vi.fn<(event: Event) => void>>;
let release: () => void;

beforeEach(() => {
  const page = new DOMParser().parseFromString(fixtureText('fan-page-in-common.html'), 'text/html');
  document.body.innerHTML = page.getElementById('grids')?.outerHTML ?? '';
  // jsdom has no layout.
  Object.assign(Element.prototype, { checkVisibility: () => true });
  bandcamp = vi.fn<(event: Event) => void>();
  document.body.addEventListener('click', bandcamp);
  release = () => undefined;
});

afterEach(() => {
  release();
  document.body.removeEventListener('click', bandcamp);
  document.body.innerHTML = '';
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
});

describe('readFanCardPlay', () => {
  it('reads a track card', () => {
    expect(readFanCardPlay(card(TRACK))).toMatchObject({
      item: { url: 'https://technokunst.bandcamp.com/album/split-series-02' },
      play: { itemKey: `t${TRACK}`, bandId: 675327826, startTrack: `t${TRACK}` },
      owned: false,
    });
  });

  it('reads an album card and the track it shows', () => {
    expect(readFanCardPlay(card(ALBUM))?.play).toEqual({
      itemKey: `a${ALBUM}`,
      bandId: 4009048036,
      startTrack: 't3574325501',
    });
  });

  it('knows what you own', () => {
    expect(readFanCardPlay(card(OWNED))?.owned).toBe(true);
  });

  it('is null for a card it cannot read', () => {
    card(TRACK).removeAttribute('data-bandid');
    expect(readFanCardPlay(card(TRACK))).toBeNull();
  });
});

describe('onFanCardPlay', () => {
  it('keeps a click it takes from Bandcamp, on cards added later too', () => {
    const take = vi.fn(() => true);
    release = onFanCardPlay(document, take);
    const later = card(TRACK).cloneNode(true) as HTMLElement;
    later.id = 'later';
    card(TRACK).after(later);

    cover(TRACK).click();
    find(later, '.item_link_play').click();

    expect(take.mock.calls).toEqual([[card(TRACK)], [later]]);
    expect(bandcamp).not.toHaveBeenCalled();
  });

  it('leaves Bandcamp a click it does not take', () => {
    release = onFanCardPlay(document, () => false);
    cover(TRACK).click();
    expect(bandcamp).toHaveBeenCalledOnce();
  });

  it('ignores a card with nothing to stream, and clicks elsewhere on a card', () => {
    const take = vi.fn(() => true);
    release = onFanCardPlay(document, take);
    card(TRACK).classList.add('no-streaming');
    cover(TRACK).click();
    find(card(ALBUM), '.item-link-alt').click();
    expect(take).not.toHaveBeenCalled();
  });

  it('lets through the click that hands a card to Bandcamp', () => {
    const take = vi.fn(() => true);
    release = onFanCardPlay(document, take);
    playOnBandcamp(card(TRACK));
    expect(take).not.toHaveBeenCalled();
    expect(bandcamp).toHaveBeenCalledOnce();
  });

  it('stops once released', () => {
    const take = vi.fn(() => true);
    onFanCardPlay(document, take)();
    cover(TRACK).click();
    expect(take).not.toHaveBeenCalled();
  });
});

describe('onFanCardHeart', () => {
  it('takes an add and a removal from Bandcamp', () => {
    const take = vi.fn();
    release = onFanCardHeart(document, take);
    find(card(TRACK), '.wishlist-msg .trigger').click();
    find(card(TRACK), '.wishlisted-msg .trigger').click();
    expect(take.mock.calls).toEqual([
      [card(TRACK), true],
      [card(TRACK), false],
    ]);
    expect(bandcamp).not.toHaveBeenCalled();
  });

  it('leaves the link to your wishlist alone', () => {
    const take = vi.fn();
    release = onFanCardHeart(document, take);
    bandcamp.mockImplementation((event) => event.preventDefault());
    find(card(TRACK), '.wishlisted-msg .view a').click();
    expect(take).not.toHaveBeenCalled();
    expect(bandcamp).toHaveBeenCalledOnce();
  });
});

describe('the heart on a card', () => {
  it('fills and empties, and lists what is filled', () => {
    showCardWishlisted(card(TRACK), true);
    expect([...wishlistedCardKeys(document)]).toEqual([`t${TRACK}`]);
    showCardWishlisted(card(TRACK), false);
    expect(wishlistedCardKeys(document).size).toBe(0);
  });

  it('is pressed for a release only where it can make the change', () => {
    expect(pressCardHeart(document, `t${TRACK}`, true)).toBe(true);
    expect(bandcamp.mock.calls[0]?.[0].target).toBe(find(card(TRACK), '.wishlist-msg'));
    // Not wishlisted, owned, and not on this page.
    expect(pressCardHeart(document, `t${TRACK}`, false)).toBe(false);
    expect(pressCardHeart(document, `t${OWNED}`, true)).toBe(false);
    expect(pressCardHeart(document, 't1', true)).toBe(false);
    expect(bandcamp).toHaveBeenCalledOnce();
  });

  it('is pressed on the card you can see when both tabs have the release', () => {
    const hidden = card(TRACK);
    const visible = hidden.cloneNode(true) as HTMLElement;
    hidden.after(visible);
    hidden.checkVisibility = () => false;
    pressCardHeart(document, `t${TRACK}`, true);
    expect(bandcamp.mock.calls[0]?.[0].target).toBe(find(visible, '.wishlist-msg'));
  });

  it('goes to Bandcamp to save only while it still shows the change', () => {
    const take = vi.fn();
    release = onFanCardHeart(document, take);
    saveCardHeartOnBandcamp(card(TRACK), true);
    expect(bandcamp).not.toHaveBeenCalled();
    showCardWishlisted(card(TRACK), true);
    saveCardHeartOnBandcamp(card(TRACK), true);
    expect(bandcamp).toHaveBeenCalledOnce();
    expect(take).not.toHaveBeenCalled();
  });
});

it('shows the pause icon on the card playing', () => {
  showCardPlaying(card(TRACK), true);
  expect(card(TRACK).classList.contains('playing')).toBe(true);
  showCardPlaying(card(TRACK), false);
  expect(card(TRACK).classList.contains('playing')).toBe(false);
});
