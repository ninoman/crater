// Slides 5 and 6: the labels and artists you bought from most this year, with about how much of
// what you paid reached them when the Purchases page is synced.

import type { Backed, LabelsSlide, TopArtistsSlide } from '../../shared/wrapped';
import { ranked, tally, type WrappedContext } from './context';
import { BACKED_COVERS, coversOf } from './covers';
import { moneyView } from './money';
import { hidden, type Scored, type WrappedItem } from './types';

const TOP = 5;

function backers(
  context: WrappedContext,
  creditsOf: (item: WrappedItem) => { key: string; name: string; bandId: number | null }[],
): { list: Backed[]; itemsOf: (key: string) => WrappedItem[]; keys: string[] } {
  const view = moneyView(context);
  const entries: [string, number][] = [];
  const items = new Map<string, WrappedItem[]>();
  const info = new Map<string, { name: string; bandId: number | null; reached: number }>();
  for (const item of context.buys) {
    const credits = creditsOf(item);
    const reached = (view?.reachedByItem.get(item.itemKey) ?? 0) / Math.max(1, credits.length);
    for (const { key, name, bandId } of credits) {
      entries.push([key, item.addedAt]);
      items.set(key, [...(items.get(key) ?? []), item]);
      const entry = info.get(key) ?? { name, bandId, reached: 0 };
      entry.reached += reached;
      info.set(key, entry);
    }
  }
  const counts = tally(entries);
  const keys = ranked(counts);
  const list = keys.slice(0, TOP).map((key) => {
    const entry = info.get(key);
    return {
      name: entry?.name ?? '',
      bandId: entry?.bandId ?? null,
      buys: counts.get(key)?.count ?? 0,
      reached: view
        ? { amount: Math.round((entry?.reached ?? 0) * 100) / 100, currency: view.currency }
        : null,
      covers: coversOf(context.credits, [...(items.get(key) ?? [])].reverse(), BACKED_COVERS),
    };
  });
  return { list, itemsOf: (key) => items.get(key) ?? [], keys };
}

export function labels(context: WrappedContext): Scored<LabelsSlide> {
  const { list, itemsOf, keys } = backers(context, (item) =>
    item.label
      ? [{ key: String(item.label.id), name: item.label.name, bandId: item.label.id }]
      : [],
  );
  if (list.length === 0) return hidden('labels', 'no-data');
  // The top label's most recent buy keeps the sound fresh.
  return { kind: 'labels', labels: list, candidates: [...itemsOf(keys[0] ?? '')].reverse() };
}

export function topArtists(context: WrappedContext): Scored<TopArtistsSlide> {
  const { credits } = context;
  const { list, itemsOf, keys } = backers(context, (item) =>
    credits.artistsOf(item).map(({ key, bandId }) => ({ key, bandId, name: credits.nameOf(key) })),
  );
  if (list.length === 0) return hidden('top-artists', 'no-data');
  if ((list[0]?.buys ?? 0) < 2) return hidden('top-artists', 'too-few');
  // The #1 artist's first buy of the year: their way into your year.
  return { kind: 'top-artists', artists: list, candidates: itemsOf(keys[0] ?? '') };
}
