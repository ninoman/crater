import { useState } from 'react';
import { artUrl } from '../../bandcamp';
import type { WrappedRelease } from '../../shared/wrapped';
import { cx } from '../../ui';

const FIELDS = 6;

const fieldOf = (title: string) =>
  ([...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % FIELDS) + 1;

/**
 * A release's cover as a record sleeve. Without art, or when the art fails to load, it is a
 * colour field with the title, so slides and their exports never show a hole.
 */
export function Sleeve({
  release,
  className,
  size = 5,
}: {
  release: WrappedRelease;
  className?: string;
  /** 5 is 700 px; 2 (350 px) for small or repeated sleeves. */
  size?: 2 | 5;
}) {
  const [failed, setFailed] = useState(false);
  return release.artId && !failed ? (
    <img
      className={cx('wr-sleeve', className)}
      src={artUrl(release.artId, size)}
      alt=""
      onError={() => setFailed(true)}
    />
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
