import { useState } from 'react';
import type { ItemKey } from '../../bandcamp';
import type { StackReleaseView } from '../../shared/stacks';
import { Button, ChevronIcon, CloseIcon, Cover, InfoHint } from '../../ui';
import { releaseMark } from './stackText';

export interface StackReleasesProps {
  releases: readonly StackReleaseView[];
  /** The toggle's text, e.g. "Built from 4 of 6 releases · updated just now". */
  summary: string;
  /** Null for a tag stack: its releases come from the tag. */
  onRemove: ((itemKey: ItemKey) => void) | null;
}

/**
 * The stack's summary as a "▾" button in the stack's bar, and the covers below it when open. Its parts are
 * flex items of that bar, so the covers wrap onto their own row.
 */
export function StackReleases({ releases, summary, onRemove }: StackReleasesProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        className="dh-stack-summary"
        aria-expanded={open}
        onClick={() => setOpen((now) => !now)}
      >
        <ChevronIcon />
        {summary}
      </Button>
      <ul className="dh-stack-releases" aria-label="Releases in this stack" hidden={!open}>
        {releases.map((release) => (
          <StackReleaseItem key={release.itemKey} release={release} onRemove={onRemove} />
        ))}
      </ul>
    </>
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
    <li className="dh-stack-releases__item">
      <a href={release.url} title={name} className="dh-stack-releases__cover">
        <Cover src={release.coverUrl} dimmed={faded} />
        <span className="dh-visually-hidden">{name}</span>
      </a>
      {mark && (
        <span className="dh-stack-releases__mark">
          {mark}
          {release.thin && (
            <InfoHint label={`Why ${name} counts little`}>
              Few of its buyers agree with the rest
            </InfoHint>
          )}
        </span>
      )}
      {onRemove && (
        <Button
          variant="ghost"
          icon
          className="dh-stack-releases__remove"
          aria-label={`Remove ${name} from this stack`}
          onClick={() => onRemove(release.itemKey)}
        >
          <CloseIcon />
        </Button>
      )}
    </li>
  );
}
