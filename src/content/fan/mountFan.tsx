import {
  FAN_PAGE_DOM,
  fanProfileUrl,
  ParserError,
  parseViewedFanId,
  parseViewer,
  readFanName,
  readPagedata,
} from '../../bandcamp';
import { FollowedAccountTags } from '../shared/FollowedAccountTags';
import { FanCardTagPrompt, FollowRecorder } from '../shared/TagPrompt';
import { pageTagsStyles } from '../shared/tagStyles';
import { mountShadow } from '../shared/mountShadow';
import { pageTheme } from '../shared/pageTheme';
import fanCss from './Fan.css?inline';
import { FanCardHearts } from './FanCardHearts';
import { FanCardPlayer } from './FanCardPlayer';
import { CrateMateStandingBadge } from './CrateMateStandingBadge';

/**
 * Adds the "your #N crate mate" badge and, for fans you follow, your tags under the name. A
 * follow made here is saved at once, hearting one of the fan's items opens the tag picker, and
 * playing one starts our player.
 */
export function mountFan(doc: Document, tagging: boolean): void {
  const pagedata = readPagedata(doc);
  const name = doc.querySelector(FAN_PAGE_DOM.name);
  if (!pagedata || !name) return;

  let fanId: number | null;
  let signedIn: boolean;
  try {
    fanId = parseViewedFanId(pagedata);
    signedIn = parseViewer(pagedata) !== null;
  } catch (error) {
    if (error instanceof ParserError) {
      console.warn('crater: cannot tell whose profile this is', error);
      return;
    }
    throw error;
  }
  if (fanId === null) return;
  const fanName = readFanName(doc) ?? 'this fan';
  const account = {
    kind: 'fan' as const,
    id: fanId,
    name: fanName,
    url: fanProfileUrl(location.href),
    imageId: null,
    location: null,
  };
  mountShadow(
    name,
    <>
      <CrateMateStandingBadge fanId={fanId} />
      {tagging && <FollowedAccountTags kind="fan" id={fanId} name={fanName} />}
      <FollowRecorder account={account} />
      <FanCardPlayer />
      {/* Signed out, Bandcamp's heart asks you to sign up. */}
      {signedIn && <FanCardHearts />}
    </>,
    fanCss + pageTagsStyles,
  );
  // Apart from the header, whose stacking context would leave the picker under the docked player.
  mountShadow(doc.body, <FanCardTagPrompt />, '', pageTheme(doc));
}
