// The row menu's stack entries (decisions §36): add to the active stack or another, and mute.

import type { ItemKey } from '../../bandcamp';
import type { HideScopes } from '../../shared/hide';
import type { StackSummary } from '../../shared/stacks';
import type { MenuItem } from '../../ui';

export const NO_SELLER_HINT = 'Open the release on Bandcamp to add it';

const newStackItem = (create: () => void): MenuItem => ({
  label: 'New stack…',
  onSelect: create,
  create: true,
});

export interface StackMenuInput {
  matchKey: ItemKey;
  hide: HideScopes;
  /** Your stacks, as the picker lists them. */
  stacks: readonly StackSummary[];
  active: StackSummary | null;
  add: (stackId?: number) => void;
  create: () => void;
  mute: () => void;
}

/**
 * The scanner reads a release through its selling account, so a release with no known seller
 * can't be added. Its hide scopes stand for that: they come from the stored band and label ids.
 */
export function stackMenuItems({
  hide,
  stacks,
  active,
  add,
  create,
  mute,
}: StackMenuInput): MenuItem[] {
  const sellerKnown = hide.band !== null || hide.label !== null;
  const noSeller = sellerKnown ? {} : { disabled: true, hint: NO_SELLER_HINT };
  // Tag stacks grow with their tag, so releases aren't added to them by hand.
  const others = stacks.filter((stack) => stack.kind === 'own' && stack.id !== active?.id);
  const addItems: MenuItem[] =
    active?.kind === 'own'
      ? [{ label: `Add to ${active.name}`, onSelect: () => add(active.id), ...noSeller }]
      : [];
  const another: MenuItem = sellerKnown
    ? {
        label: addItems.length > 0 ? 'Add to another stack…' : 'Add to stack…',
        items: [
          ...others.map((stack) => ({ label: stack.name, onSelect: () => add(stack.id) })),
          newStackItem(create),
        ],
      }
    : { label: 'Add to stack', onSelect: () => undefined, ...noSeller };
  return [
    ...addItems,
    ...(addItems.length > 0 && !sellerKnown ? [] : [another]),
    ...(active ? [{ label: 'Not for this stack', onSelect: mute }] : []),
  ];
}

/** The bulk bar's *Add to stack* menu: the active stack first, then the rest, then New stack. */
export function bulkStackItems(
  stacks: readonly StackSummary[],
  active: StackSummary | null,
  add: (stackId: number) => void,
  create: () => void,
): MenuItem[] {
  const current = active?.kind === 'own' ? active : null;
  const others = stacks.filter((stack) => stack.kind === 'own' && stack.id !== current?.id);
  return [
    ...(current
      ? [{ label: current.name, hint: 'Current stack', onSelect: () => add(current.id) }]
      : []),
    ...others.map((stack) => ({ label: stack.name, onSelect: () => add(stack.id) })),
    newStackItem(create),
  ];
}
