import { hasTralbumItem, parseBandId } from './bandPage';
import { BAND_PAGE_DOM } from './bandPageDom';
import { ParserError } from './errors';
import { FAN_PAGE_DOM } from './fanPageDom';
import { isOwnFanPage } from './viewer';

/**
 * `own-fan` is the logged-in fan's own profile; `fan` is anyone else's; `band` is an artist's or
 * label's home page (`/` and `/music` on its subdomain).
 */
export type PageKind = 'release' | 'band' | 'own-fan' | 'fan' | 'other';

/** The `#pagedata` element's outerHTML, for the `parse*` readers; null when the page has none. */
export function readPagedata(doc: Document): string | null {
  return doc.querySelector(FAN_PAGE_DOM.pagedata)?.outerHTML ?? null;
}

/** The tag carrying a band's `data-band` blob, for `parseBandId`; null when the page has none. */
export function readBandBlob(doc: Document): string | null {
  return doc.querySelector(BAND_PAGE_DOM.band)?.outerHTML ?? null;
}

/** The band id of a band home page: null when there is none, ParserError when it changed shape. */
export function readBandId(doc: Document): number | null {
  const blob = readBandBlob(doc);
  return blob === null ? null : parseBandId(blob);
}

/** The display name of the fan whose profile this is. */
export function readFanName(doc: Document): string | null {
  const name = doc.querySelector(FAN_PAGE_DOM.name);
  return name?.querySelector(FAN_PAGE_DOM.nameHeading)?.textContent?.trim() || null;
}

/** Works out which Bandcamp page we're on from markers in the DOM, not the URL. */
export function detectPageKind(doc: Document): PageKind {
  // Band home pages carry `data-tralbum` too, with a url and no item.
  const tralbum = doc.querySelector(BAND_PAGE_DOM.tralbum);
  if (tralbum && isReleaseTralbum(tralbum)) return 'release';
  const pagedata = readPagedata(doc);
  if (pagedata !== null && doc.querySelector(FAN_PAGE_DOM.profileMarker)) {
    return isOwnPage(pagedata) ? 'own-fan' : 'fan';
  }
  if (tralbum && doc.querySelector(BAND_PAGE_DOM.name)) return 'band';
  return 'other';
}

function isReleaseTralbum(tag: Element): boolean {
  try {
    return hasTralbumItem(tag.outerHTML);
  } catch (error) {
    // A release page whose blob changed shape: let the sidebar report "parser broken".
    if (error instanceof ParserError) return true;
    throw error;
  }
}

function isOwnPage(pagedata: string): boolean {
  try {
    return isOwnFanPage(pagedata);
  } catch (error) {
    if (error instanceof ParserError) {
      console.warn('crater: cannot tell whether this is your own fan page', error);
      return false;
    }
    throw error;
  }
}
