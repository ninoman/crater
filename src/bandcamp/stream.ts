// Bandcamp's track streams: 128 kbps MP3s that answer range requests.

const STREAM_ORIGIN = 'https://t4.bcbits.com';
const BYTES_PER_SECOND = 16_000;

const PART_SECONDS = 15;
/** Where the parts are centred, away from the intro and the outro (decisions §72). */
const PART_CENTRES = [0.25, 0.5, 0.75] as const;

/** A request for 15 seconds of a track: at a quarter of it, halfway or at three quarters. */
export function streamPartRequest(
  streamUrl: string,
  duration: number,
  part: 0 | 1 | 2,
): { url: string; init: RequestInit } {
  if (new URL(streamUrl).origin !== STREAM_ORIGIN) {
    throw new Error(`Not a Bandcamp stream: ${new URL(streamUrl).origin}`);
  }
  const centred = duration * PART_CENTRES[part] - PART_SECONDS / 2;
  const start = Math.max(0, Math.min(centred, duration - PART_SECONDS));
  const from = Math.round(start * BYTES_PER_SECOND);
  const to = from + PART_SECONDS * BYTES_PER_SECOND - 1;
  return {
    url: streamUrl,
    init: { credentials: 'omit', headers: { Range: `bytes=${from}-${to}` } },
  };
}
