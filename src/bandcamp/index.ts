// Public surface of the Bandcamp module. Import from here, not from individual files.
export {
  collectionPages,
  fetchCollectionPage,
  parseCollectionPage,
  type FetchJson,
} from './collection';
export { hasTralbumItem, parseBandId } from './bandPage';
export {
  detectPageKind,
  type PageKind,
  readBandBlob,
  readBandId,
  readFanName,
  readPagedata,
} from './pageKind';
export { BAND_PAGE_DOM } from './bandPageDom';
export {
  fetchBandCatalog,
  fetchDiscography,
  fetchReleaseDetails,
  parseBandCatalog,
  parseDiscography,
  parseReleaseDates,
  parseReleaseDetails,
} from './discography';
export { parseMusicPage } from './musicPage';
export { fetchAlbumSearch, fetchBandSearch, parseAlbumSearch, parseBandSearch } from './search';
export { isCompilation, isVariousArtists } from './compilation';
export {
  artistKey,
  type ArtistCredit,
  type CreditableItem,
  creditedArtists,
  memberNames,
} from './creditedArtists';
export { BandcampApiError, ParserError } from './errors';
export { followCardHtml } from './followCard';
export { fetchFollowingPage, parseFollowingPage } from './following';
export { parseFanPage } from './fanPage';
export { fetchFanProfile, parseFanProfile } from './fanProfile';
export { isPurchaseConfirmationUrl } from './purchase';
export { parsePurchasesPage, purchasePages } from './purchases';
export { isAlbumKey, itemKey, keyFromNumber, keyToNumber, matchKey, parseItemKey } from './keys';
export { findReleaseLinks, releaseUrl, type PageReleaseLink } from './pageLinks';
export { parsePageDesign } from './pageDesign';
export { onPagePlayerStart, pausePagePlayers } from './pagePlayer';
export { fetchReleasePreview, parseReleasePreview } from './preview';
export {
  fetchApiRelease,
  fetchApiReleasePreview,
  parseApiRelease,
  parseApiReleasePreview,
  type ApiRelease,
} from './apiRelease';
export { streamPartRequest } from './stream';
export { fetchReleasePage, parseReleasePage, type FetchText } from './release';
export * from './requests';
export * from './urls';
export { fetchSupportersPage, parseSupportersPage } from './supporters';
export { FAN_PAGE_DOM } from './fanPageDom';
export { cardWishlistChange, readFanItemCard } from './fanItemCard';
export {
  onFanCardPlay,
  playOnBandcamp,
  onFanCardHeart,
  pressCardHeart,
  readFanCardPlay,
  saveCardHeartOnBandcamp,
  showCardPlaying,
  showCardWishlisted,
  wishlistedCardKeys,
} from './fanCardPlayer';
export { isOwnFanPage, parseViewer } from './viewer';
export {
  actionChange,
  FOLLOW_ACTION,
  fanProfileUrl,
  type PageAction,
  readBandHeader,
  WISHLIST_ACTION,
} from './pageActions';
export { parseViewedFanId } from './viewedFan';
export {
  type Cart,
  type CartChange,
  type CartItem,
  parseCart,
  readPageCart,
  setInCart,
  setInCartFromApi,
} from './cart';
export {
  parseWishlistPage,
  setWishlisted,
  setWishlistedFromFanPage,
  type WishlistChange,
} from './wishlist';
export {
  type CollectionReorder,
  MAX_REORDER_ITEMS,
  parseReorderCrumb,
  saveCollectionOrder,
} from './collectionReorder';
export { hideCollectionItem } from './collectionHide';
export { type CollectionEdit, editCollectionItem, MAX_WHY_LENGTH } from './collectionEdit';
export { type Collector, type Collectors, fetchCollectors } from './collectors';
export type { OwnerPost } from './ownerPost';
export type * from './types';
export { genreName } from './genres';
