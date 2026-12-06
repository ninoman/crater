import { artUrl } from '../../bandcamp';
import { cx } from '../../ui';
import type { WrappedRelease } from '../../shared/wrapped';

const FIELDS = 6;

const fieldOf = (title: string) =>
  ([...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % FIELDS) + 1;

/**
 * A release's cover as a record sleeve. Without art (or without the art permission, D44) it is a
 * colour field with the title, so slides and their exports never show a hole.
 */
export function Sleeve({ release, className }: { release: WrappedRelease; className?: string }) {
  return release.artId ? (
    <img className={cx('wr-sleeve', className)} src={artUrl(release.artId, 5)} alt="" />
  ) : (
    <span
      className={cx(
        'wr-sleeve',
        'wr-sleeve--field',
        `wr-sleeve--f${fieldOf(release.title)}`,
        className,
      )}
      aria-hidden="true"
    >
      <span className="wr-sleeve__title">{release.title}</span>
    </span>
  );
}

/** Blurred cover behind a slide, when there is art to blur. */
export const Ambient = ({ release }: { release: WrappedRelease }) =>
  release.artId ? (
    <div className="wr-ambient" aria-hidden="true">
      <img src={artUrl(release.artId, 2)} alt="" />
    </div>
  ) : null;
