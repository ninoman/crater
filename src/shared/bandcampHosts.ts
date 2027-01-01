// Custom-domain Bandcamp sites (e.g. music.koansound.com) are out of scope for the MVP:
// matching them needs optional host permissions requested per domain.
export const BANDCAMP_MATCHES = ['https://bandcamp.com/*', 'https://*.bandcamp.com/*'];

/** Bandcamp's stream host, an optional permission: a slide's video (§46) and a track's BPM (§72). */
export const STREAM_ACCESS = { origins: ['https://t4.bcbits.com/*'] };
