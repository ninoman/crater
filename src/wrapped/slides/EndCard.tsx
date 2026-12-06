import type { ShownSlide } from '../../shared/wrapped';
import { Button } from '../../ui';
import { formatCount, genreName, totalBuys } from '../format';
import { delay, SlideFrame, Sticker } from '../ui';
import { DIGGER_TYPES } from './DiggerType';

const find = <K extends ShownSlide['kind']>(slides: ShownSlide[], kind: K) =>
  slides.find((s): s is Extract<ShownSlide, { kind: K }> => s.kind === kind);

/** The summary poster that closes the story, with Replay. */
export function EndCard({
  slides,
  year,
  onReplay,
}: {
  slides: ShownSlide[];
  year: number;
  onReplay: () => void;
}) {
  const records = find(slides, 'year-in-records');
  const artists = find(slides, 'top-artists');
  const sound = find(slides, 'your-sound');
  const digger = find(slides, 'digger-type');
  const topSound = sound && (sound.subGenres[0] ?? sound.genres[0]);
  const rows = [
    records && ['Bought', formatCount(totalBuys(records.buys))],
    artists?.artists[0] && ['Top artist', artists.artists[0].name],
    topSound && ['Top sound', genreName(topSound.name)],
    digger && ['Digger type', DIGGER_TYPES[digger.type].name],
  ].filter((row): row is string[] => Boolean(row));
  return (
    <SlideFrame tone="kraft" label={`Your ${year} in a crate`} year={year}>
      <div className="wr-card wr-pull">
        <Sticker tone="orange" className="wr-card__sticker" at={700}>
          {year}
        </Sticker>
        <h2 className="wr-card__title">My crate</h2>
        <dl className="wr-card__rows">
          {rows.map(([label, value], n) => (
            <div key={label} className="wr-card__row wr-rise" style={delay(500 + n * 140)}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="wr-actions">
        <Button variant="primary" onClick={onReplay}>
          Replay
        </Button>
      </div>
    </SlideFrame>
  );
}
