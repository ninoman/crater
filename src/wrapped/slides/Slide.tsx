import type { ShownSlide, WrappedRelease } from '../../shared/wrapped';
import { Backed } from './Backed';
import { CrateMate } from './CrateMate';
import { Crowd } from './Crowd';
import { DeepestCut } from './DeepestCut';
import { DiggerType } from './DiggerType';
import { EarlySupporter } from './EarlySupporter';
import { Follows } from './Follows';
import { FoundThroughCrater } from './FoundThroughCrater';
import { Fridays } from './Fridays';
import { Labels } from './Labels';
import { TopArtists } from './TopArtists';
import { Wishlist } from './Wishlist';
import { YearInRecords } from './YearInRecords';
import { YourSound } from './YourSound';
import { YourYear } from './YourYear';

/** Picks the component for a slide's kind. `yearCovers` are the whole story's, for recaps. */
export function Slide({
  slide,
  year,
  yearCovers,
}: {
  slide: ShownSlide;
  year: number;
  yearCovers: WrappedRelease[];
}) {
  switch (slide.kind) {
    case 'year-in-records':
      return <YearInRecords slide={slide} year={year} yearCovers={yearCovers} />;
    case 'backed':
      return <Backed slide={slide} year={year} />;
    case 'deepest-cut':
      return <DeepestCut slide={slide} year={year} />;
    case 'early-supporter':
      return <EarlySupporter slide={slide} year={year} />;
    case 'labels':
      return <Labels slide={slide} year={year} />;
    case 'top-artists':
      return <TopArtists slide={slide} year={year} />;
    case 'fridays':
      return <Fridays slide={slide} year={year} />;
    case 'your-sound':
      return <YourSound slide={slide} year={year} />;
    case 'crate-mate':
      return <CrateMate slide={slide} year={year} yearCovers={yearCovers} />;
    case 'found-through-crater':
      return <FoundThroughCrater slide={slide} year={year} />;
    case 'your-year':
      return <YourYear slide={slide} year={year} />;
    case 'crowd':
      return <Crowd slide={slide} year={year} />;
    case 'follows':
      return <Follows slide={slide} year={year} />;
    case 'wishlist':
      return <Wishlist slide={slide} year={year} yearCovers={yearCovers} />;
    case 'digger-type':
      return <DiggerType slide={slide} year={year} yearCovers={yearCovers} />;
  }
}
