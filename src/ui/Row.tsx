import { createContext, type ReactNode, useContext } from 'react';
import { cx } from './cx';
import { TruncatedText } from './TruncatedText';

export function RowList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className="dh-row-list" aria-label={label}>
      {children}
    </ul>
  );
}

/** Where a row sits when its list renders only part of itself (VirtualRowList). */
interface RowSlot {
  ref: (element: HTMLLIElement | null) => void;
  index: number;
  count: number;
  top: number;
  onFocus: () => void;
}

const RowSlotContext = createContext<RowSlot | null>(null);
export const RowSlotProvider = RowSlotContext.Provider;

export interface RowProps {
  media?: ReactNode;
  title: ReactNode;
  /** Short lines under the title, e.g. artist and label, then a reason. */
  meta?: ReactNode[];
  /** Small tags after the meta lines. */
  badges?: ReactNode;
  /** Buttons shown at the right. */
  actions?: ReactNode;
  /** Shown right above `children`, at the right, e.g. the open player's tempo. */
  controls?: ReactNode;
  /** Content under the row, e.g. an open preview player. */
  children?: ReactNode;
  /** Marks the row as the one in the player. */
  playback?: 'playing' | 'paused' | null;
}

/** One item in a RowList: artwork, text and actions. */
export function Row({
  media,
  title,
  meta = [],
  badges,
  actions,
  controls,
  children,
  playback,
}: RowProps) {
  const slot = useContext(RowSlotContext);
  return (
    <li
      className={cx('dh-row', playback && `dh-row--${playback}`)}
      aria-current={playback ? true : undefined}
      {...(slot && {
        ref: slot.ref,
        'data-index': slot.index,
        'aria-posinset': slot.index + 1,
        'aria-setsize': slot.count,
        style: { top: slot.top },
        onFocus: slot.onFocus,
      })}
    >
      <div className="dh-row__main">
        {media}
        <div className="dh-row__text">
          <span className="dh-row__title">{title}</span>
          {meta.map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: meta lines are static and never reorder.
            <TruncatedText key={i} className="dh-row__meta">
              {line}
            </TruncatedText>
          ))}
          {badges && <span className="dh-row__badges">{badges}</span>}
        </div>
        {(actions || controls) && (
          <div className="dh-row__side">
            {actions && <div className="dh-row__actions">{actions}</div>}
            {controls && <div className="dh-row__controls">{controls}</div>}
          </div>
        )}
      </div>
      {children}
    </li>
  );
}
