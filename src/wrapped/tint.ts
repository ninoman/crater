// Picks a slide's tint from its cover: the strongest coloured hue, not the plain average, which
// turns most covers brown. Pure, over RGBA pixels, so the page can feed it any canvas.

const BINS = 12;
/** Below this the cover is greyscale (or nearly), and the slide keeps its own palette. */
const MIN_WEIGHT = 0.04;

export function pickTint(rgba: Uint8ClampedArray): string | null {
  const bins = Array.from({ length: BINS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  const pixels = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = (max - min) / 255;
    const light = (max + min) / 510;
    // Vivid mid tones count most; near-black and near-white count for nothing.
    const w = chroma * (1 - Math.abs(light - 0.5) * 2);
    if (w <= 0) continue;
    const hue =
      max === r
        ? ((g - b) / (max - min) + 6) % 6
        : max === g
          ? (b - r) / (max - min) + 2
          : (r - g) / (max - min) + 4;
    const bin = bins[Math.floor((hue / 6) * BINS) % BINS];
    if (!bin) continue;
    bin.w += w;
    bin.r += r * w;
    bin.g += g * w;
    bin.b += b * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (best.w / pixels < MIN_WEIGHT) return null;
  const c = (v: number) => Math.round(v / best.w);
  return `rgb(${c(best.r)} ${c(best.g)} ${c(best.b)})`;
}
