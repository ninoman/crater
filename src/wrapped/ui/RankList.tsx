import type { ReactNode } from 'react';
import { delay } from './motion';

export interface RankItem {
  key: string;
  name: ReactNode;
  detail: ReactNode;
}

/** A numbered top list whose rows step in one by one. */
export const RankList = ({
  items,
  at = 500,
  start = 1,
}: {
  items: RankItem[];
  at?: number;
  /** The first row's number, when the top item sits above the list. */
  start?: number;
}) => (
  <ol className="wr-rank" start={start}>
    {items.map((item, n) => (
      <li key={item.key} className="wr-rank__row wr-rise" style={delay(at + n * 160)}>
        <span className="wr-rank__n">{start + n}</span>
        <span className="wr-rank__name">{item.name}</span>
        <span className="wr-rank__detail">{item.detail}</span>
      </li>
    ))}
  </ol>
);
