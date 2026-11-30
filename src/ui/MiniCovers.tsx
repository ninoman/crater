import { Cover } from './Cover';

/** A strip of tiny covers, e.g. the releases a pick came from. Decorative: text says how many. */
export function MiniCovers({ covers }: { covers: readonly (string | null)[] }) {
  return (
    <span className="dh-mini-covers" aria-hidden="true">
      {covers.map((src, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: covers may repeat or be missing.
        <Cover key={i} src={src} />
      ))}
    </span>
  );
}
