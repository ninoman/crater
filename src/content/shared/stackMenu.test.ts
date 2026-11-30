// The row menu's stack entries (decisions §36).
import { expect, it, vi } from 'vitest';
import type { MenuItem } from '../../ui';
import { summary } from '../stack/stackFixtures';
import { bulkStackItems, NO_SELLER_HINT, stackMenuItems } from './stackMenu';

const band = { kind: 'band', bandId: 1, name: 'B' } as const;
const dub = summary({ id: 1, name: 'Dub' });
const techno = summary({ id: 2, name: 'Techno' });
const tag = summary({ id: 3, name: 'warehouse', kind: 'tag', tagId: 9 });

function items(over: Partial<Parameters<typeof stackMenuItems>[0]> = {}) {
  return stackMenuItems({
    matchKey: 'a101',
    hide: { band, label: null },
    stacks: [dub, techno, tag],
    active: dub,
    add: vi.fn(),
    create: vi.fn(),
    mute: vi.fn(),
    ...over,
  });
}

const labels = (list: readonly MenuItem[]) => list.map((item) => item.label);

it('adds to the active stack or another, and mutes in it', () => {
  const add = vi.fn();
  const list = items({ add });
  expect(labels(list)).toEqual(['Add to Dub', 'Add to another stack…', 'Not for this stack']);
  const another = list[1];
  if (!another || !('items' in another)) throw new Error('no sub-menu');
  // Tag stacks grow with their tag, so they're not on offer.
  expect(labels(another.items)).toEqual(['Techno', 'New stack…']);
  const first = list[0];
  if (first && 'onSelect' in first) first.onSelect();
  expect(add).toHaveBeenCalledWith(1);
});

it('offers a new stack with no active one, and no mute', () => {
  expect(labels(items({ active: null }))).toEqual(['Add to stack…']);
});

it('disables Add with a hint when no seller is known', () => {
  const [add] = items({ hide: { band: null, label: null } });
  expect(add).toMatchObject({ label: 'Add to Dub', disabled: true, hint: NO_SELLER_HINT });
  expect(labels(items({ hide: { band: null, label: null }, active: null }))).toEqual([
    'Add to stack',
  ]);
});

it('lists the current stack first and New stack last, as an action', () => {
  const create = vi.fn();
  const list = bulkStackItems([dub, techno, tag], dub, vi.fn(), create);
  expect(labels(list)).toEqual(['Dub', 'Techno', 'New stack…']);
  expect(list.at(-1)).toMatchObject({ create: true, onSelect: create });
});
