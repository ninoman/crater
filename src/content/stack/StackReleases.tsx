import { useState } from 'react';
import type { ItemKey } from '../../bandcamp';
import type { StackReleaseView } from '../../shared/stacks';
import { Button, CloseIcon, Cover, cx, Disclosure, InfoHint } from '../../ui';
import { releaseMark } from './stackText';

export interface StackReleasesProps {
  releases: readonly StackReleaseView[];
  /** Null for a tag stack: its releases come from the tag. */
  onRemove: ((itemKey: ItemKey) => void) | null;
}

/** "6 releases ▾": the stack's covers with their status marks, and remove. */
export function StackReleases({ releases, onRemove }: StackReleasesProps) {
  const [open, setOpen] = useState(false);
  return (
    <Disclosure
      summary={`${releases.length} ${releases.length === 1 ? 'release' : 'releases'}`}
      open={open}
      onOpenChange={setOpen}
    >
      <ul className="dh-stack-releases" aria-label="Releases in this stack">
        {releases.map((release) => (
          <StackReleaseItem key={release.itemKey} release={release} onRemove={onRemove} />
        ))}
      </ul>
    </Disclosure>
  );
}

function StackReleaseItem({
  release,
  onRemove,
}: {
  release: StackReleaseView;
  onRemove: StackReleasesProps['onRemove'];
}) {
  const name = `${release.artist} – ${release.title}`;
  const mark = releaseMark(release);
  const faded = release.thin || release.noBuyers || release.read !== 'ready';
  return (
    <li className={cx('dh-stack-releases__item', `dh-stack-releases__item--${release.read}`)}>
      <a href={release.url} title={name} className="dh-stack-releases__cover">
        <Cover src={release.coverUrl} dimmed={faded} />
        <span className="dh-visually-hidden">{name}</span>
      </a>
      <span className="dh-stack-releases__mark">
        {mark}
        {release.thin && (
          <InfoHint label={`Why ${name} counts little`}>
            Few of its buyers agree with the rest
          </InfoHint>
        )}
      </span>
      {onRemove && (
        <Button
          variant="ghost"
          icon
          aria-label={`Remove ${name} from this stack`}
          onClick={() => onRemove(release.itemKey)}
        >
          <CloseIcon />
        </Button>
      )}
    </li>
  );
}
