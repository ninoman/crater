import { useEffect, useState } from 'react';
import { artUrl } from '../bandcamp';
import { pickTint } from '../wrapped/tint';

const SIDE = 24;
const tints = new Map<number, Promise<string | null>>();

// Reading a cover's pixels needs the optional f4.bcbits.com permission (D44): Bandcamp sends no
// CORS headers. Without it the fetch fails and the slide keeps its own palette.
const loadTint = async (artId: number) => {
  try {
    const response = await fetch(artUrl(artId, 7));
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob(), {
      resizeWidth: SIDE,
      resizeHeight: SIDE,
    });
    const context = new OffscreenCanvas(SIDE, SIDE).getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    return pickTint(context.getImageData(0, 0, SIDE, SIDE).data);
  } catch {
    return null;
  }
};

/** The tint a cover gives its slide, or null while loading, without art or permission. */
export function useCoverTint(artId: number | null | undefined): string | null {
  const [tint, setTint] = useState<string | null>(null);
  useEffect(() => {
    setTint(null);
    if (!artId) return;
    let live = true;
    let pending = tints.get(artId);
    if (!pending) {
      pending = loadTint(artId);
      tints.set(artId, pending);
    }
    pending.then((t) => live && setTint(t));
    return () => {
      live = false;
    };
  }, [artId]);
  return tint;
}
