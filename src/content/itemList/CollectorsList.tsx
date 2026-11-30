import { fanImageUrl, fanPageUrl } from '../../bandcamp';
import type { QueryView } from '../../hooks/useFollowingQuery';
import type { Collectors } from '../../shared/itemList';
import { Identity, SkeletonPerson } from '../../ui';

export interface CollectorsListProps {
  view: QueryView<Collectors>;
  /** The release page, which lists everyone. */
  releaseUrl: string;
}

/** Who else has it, as "appears in N other collections" opens: reviewers with notes, then the rest. */
export function CollectorsList({ view, releaseUrl }: CollectorsListProps) {
  if (view.state === 'loading') {
    return (
      <span role="status" aria-label="Loading who else has it">
        <SkeletonPerson />
      </span>
    );
  }
  if (view.state === 'unreachable') return <p className="crater-collectors__empty">{view.error}</p>;
  const { reviews, thumbs, more } = view.data;
  if (reviews.length === 0 && thumbs.length === 0) {
    return <p className="crater-collectors__empty">No one else shows it in their collection.</p>;
  }
  return (
    <div className="crater-collectors">
      {reviews.map((fan) => (
        <div key={fan.fanId} className="crater-collectors__review">
          <Identity
            avatarUrl={fan.imageId === null ? null : fanImageUrl(fan.imageId)}
            name={fan.name}
            href={fanPageUrl(fan.username)}
          />
          <p className="crater-collectors__why">{fan.why}</p>
        </div>
      ))}
      {thumbs.length > 0 && (
        <ul className="crater-collectors__thumbs">
          {thumbs.map((fan) => (
            <li key={fan.fanId}>
              <a href={fanPageUrl(fan.username)} target="_blank" rel="noreferrer" title={fan.name}>
                {fan.imageId === null ? (
                  <span className="crater-collectors__avatar" aria-hidden="true" />
                ) : (
                  <img
                    className="crater-collectors__avatar"
                    src={fanImageUrl(fan.imageId)}
                    alt=""
                  />
                )}
                <span className="dh-visually-hidden">{fan.name}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <a href={releaseUrl} target="_blank" rel="noreferrer">
          and more on the release page
        </a>
      )}
    </div>
  );
}
