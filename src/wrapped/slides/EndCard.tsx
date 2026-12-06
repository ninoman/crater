import type { ShownSlide, WrappedRelease } from '../../shared/wrapped';
import { Button } from '../../ui';
import { formatCount, formatMoney, genreName, totalBuys } from '../format';
import { delay, Sleeve, SlideFrame } from '../ui';
import { DIGGER_TYPES } from './DiggerType';

const find = <K extends ShownSlide['kind']>(slides: ShownSlide[], kind: K) =>
  slides.find((s): s is Extract<ShownSlide, { kind: K }> => s.kind === kind);

const HEADER_COVERS = 6;

/** The poster that closes the story: a strip of the year's covers over its four big facts. */
/** When fact n rises in, in the slide's delay units. */
const factsAt = (n: number) => 1500 + n * 180;

export function EndCard({
  slides,
  covers,
  year,
  onReplay,
}: {
  slides: ShownSlide[];
  covers: WrappedRelease[];
  year: number;
  onReplay: () => void;
}) {
  const records = find(slides, 'year-in-records');
  const backed = find(slides, 'backed');
  const artists = find(slides, 'top-artists');
  const sound = find(slides, 'your-sound');
  const digger = find(slides, 'digger-type');
  const topSound = sound && (sound.subGenres[0] ?? sound.genres[0]);
  const facts = [
    records && ['Records', formatCount(totalBuys(records.buys))],
    backed && ['Backed', formatMoney(backed.spent)(backed.spent.amount)],
    artists?.artists[0] && ['Top artist', artists.artists[0].name],
    topSound && ['Top sound', genreName(topSound.name)],
  ].filter((fact): fact is string[] => Boolean(fact));
  return (
    <SlideFrame look="glow" label={`My ${year} in records`} year={year}>
      <article className="wr-poster wr-pull">
        <div className="wr-poster__covers" aria-hidden="true">
          {covers.slice(0, HEADER_COVERS).map((release) => (
            <Sleeve key={release.itemKey} release={release} size={2} />
          ))}
        </div>
        <div className="wr-poster__body">
          <p className="wr-poster__kicker">Crater Wrapped</p>
          <h2 className="wr-poster__title">My {year} in records</h2>
          {digger && <p className="wr-poster__type">{DIGGER_TYPES[digger.type].name}</p>}
          <dl className="wr-poster__facts">
            {facts.map(([label, value], n) => (
              <div key={label} className="wr-poster__fact wr-rise" style={delay(factsAt(n))}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
      {/* After the last fact has risen (its delay plus the 800 ms rise), and after the card. */}
      <div
        className="wr-actions wr-actions--later"
        style={delay(Math.max(2700, factsAt(facts.length) + 800))}
      >
        <Button variant="primary" onClick={onReplay}>
          Replay
        </Button>
      </div>
    </SlideFrame>
  );
}
