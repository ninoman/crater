// Bandcamp URLs we build or match: page patterns, profile and image links. No requests here.

/** Tab URL patterns for album and track pages, e.g. to send them scan progress. */
export const RELEASE_PAGE_PATTERNS = [
  'https://*.bandcamp.com/album/*',
  'https://*.bandcamp.com/track/*',
];

/** Tab URL pattern for fan pages, your profile among them. */
export const FAN_PAGE_PATTERNS = ['https://bandcamp.com/*'];

/**
 * Release pages live on artist subdomains of bandcamp.com. A custom domain 303s to one, but the
 * redirect fails CORS, so anything else is read through the mobile API (decisions §5).
 */
export function isBandcampUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === 'https:' && (hostname === 'bandcamp.com' || hostname.endsWith('.bandcamp.com'))
    );
  } catch {
    return false;
  }
}

export function fanPageUrl(username: string): string {
  return `https://bandcamp.com/${encodeURIComponent(username)}`;
}

/** A fan's avatar (`image_id`): 50×50 as on Bandcamp's supporter thumbnails, or 350×350 (`2`). */
export function fanImageUrl(imageId: number, size: 42 | 2 = 42): string {
  return `https://f4.bcbits.com/img/${String(imageId).padStart(10, '0')}_${size}.jpg`;
}

/** Cover image URL. Sizes in px: 7 → 150, 2 → 350, 5 → 700, 10 → 1200. */
export function artUrl(artId: number, size: 2 | 5 | 7 | 10 = 7): string {
  return `https://f4.bcbits.com/img/a${artId}_${size}.jpg`;
}

/** The avatar Bandcamp shows on its following cards, 50×50. */
export function followingImageUrl(imageId: number): string {
  return `https://f4.bcbits.com/img/${String(imageId).padStart(10, '0')}_41.jpg`;
}

/** A band or label account's profile picture, 350×350. */
export function bandImageUrl(imageId: number): string {
  return `https://f4.bcbits.com/img/${String(imageId).padStart(10, '0')}_2.jpg`;
}
