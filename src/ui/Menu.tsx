import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import { Fragment, type ReactNode } from 'react';
import { cx } from './cx';
import { usePortalContainer } from './portal';
import { Tooltip } from './Tooltip';

export type MenuItem =
  | {
      label: string;
      onSelect: () => void;
      /** Shown but not pickable; `hint` says why, under the label. */
      disabled?: boolean;
      hint?: string;
      /** Starts something new (e.g. "New stack…") rather than picking an entry: drawn last, below a divider, with a plus. */
      create?: boolean;
    }
  /** Opens a sub-menu of more items, e.g. "Add to another stack…". */
  | { label: string; items: readonly MenuItem[] };

export interface MenuProps {
  /** One focusable element that opens it, e.g. an icon Button. */
  trigger: ReactNode;
  /** A short heading above the items, e.g. "Hide from recommendations". */
  title?: string;
  /** A hover and focus hint on the trigger. */
  hint?: string;
  items: readonly MenuItem[];
  /** Told when it opens or closes, e.g. to pause a story while it's open. */
  onOpenChange?: (open: boolean) => void;
  /** Where it opens; Radix flips it when there's no room. Default below. */
  side?: 'bottom' | 'right';
}

/**
 * A small dropdown of actions (Radix), rendered into our shadow root so it keeps our styles.
 * Arrow keys move between items, Enter picks one, Escape closes and refocuses the trigger.
 */
export function Menu({ trigger, title, hint, items, onOpenChange, side = 'bottom' }: MenuProps) {
  const container = usePortalContainer();
  const button = <RadixMenu.Trigger asChild>{trigger}</RadixMenu.Trigger>;
  return (
    <RadixMenu.Root modal={false} onOpenChange={onOpenChange}>
      {hint ? <Tooltip content={hint}>{button}</Tooltip> : button}
      <RadixMenu.Portal container={container}>
        <RadixMenu.Content
          className="dh-menu"
          side={side}
          align={side === 'bottom' ? 'end' : 'start'}
          sideOffset={4}
          collisionPadding={8}
        >
          {title && <RadixMenu.Label className="dh-menu__title">{title}</RadixMenu.Label>}
          <MenuItems items={items} container={container} />
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}

function MenuItems({
  items,
  container,
}: {
  items: readonly MenuItem[];
  container: ReturnType<typeof usePortalContainer>;
}) {
  return items.map((item) =>
    'items' in item ? (
      <RadixMenu.Sub key={item.label}>
        <RadixMenu.SubTrigger className="dh-menu__item dh-menu__item--sub">
          {item.label}
        </RadixMenu.SubTrigger>
        <RadixMenu.Portal container={container}>
          <RadixMenu.SubContent className="dh-menu" sideOffset={4} collisionPadding={8}>
            <MenuItems items={item.items} container={container} />
          </RadixMenu.SubContent>
        </RadixMenu.Portal>
      </RadixMenu.Sub>
    ) : (
      <Fragment key={item.label}>
        {item.create && <RadixMenu.Separator className="dh-menu__separator" />}
        <RadixMenu.Item
          className={cx('dh-menu__item', item.create && 'dh-menu__item--create')}
          disabled={item.disabled}
          onSelect={item.onSelect}
        >
          {item.label}
          {item.hint && <span className="dh-menu__hint">{item.hint}</span>}
        </RadixMenu.Item>
      </Fragment>
    ),
  );
}
