import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { EXPORT_CLASS, EXPORT_CSS, SLIDE_IMAGE, svgImageUrl } from './slideImage';
import { SlideMotionContext } from './ui';

const { width, height } = SLIDE_IMAGE;
const SETTLE_MS = 300;

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// Reading f4.bcbits.com needs the optional cover-art permission (D44): Bandcamp sends no CORS
// headers. Without it, or on a failed fetch, the picture falls back.
async function inline(src: string): Promise<string | null> {
  try {
    const response = await fetch(src, { cache: 'force-cache' });
    return response.ok ? await toDataUrl(await response.blob()) : null;
  } catch {
    return null;
  }
}

/** A sleeve without its art becomes Sleeve's own colour field; other pictures are left out. */
function dropPicture(img: HTMLImageElement, n: number): void {
  if (!img.classList.contains('wr-sleeve')) {
    img.remove();
    return;
  }
  const field = document.createElement('span');
  field.className = `${img.className} wr-sleeve--field wr-sleeve--f${(n % 6) + 1}`;
  img.replaceWith(field);
}

/** An SVG image can't load anything, so every picture goes in as a data URL. */
export async function inlinePictures(root: HTMLElement, withArt: boolean): Promise<void> {
  const loaded = new Map<string, Promise<string | null>>();
  await Promise.all(
    Array.from(root.querySelectorAll('img'), async (img, n) => {
      const src = img.src;
      if (src.startsWith('data:')) return;
      let pending = loaded.get(src);
      if (!pending) {
        pending = withArt ? inline(src) : Promise.resolve(null);
        loaded.set(src, pending);
      }
      const url = await pending;
      if (url) img.setAttribute('src', url);
      else dropPicture(img, n);
    }),
  );
}

/** Renders `slide` on its last frame, off screen at story size, and returns its markup. */
async function settledMarkup(slide: ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div');
  host.className = 'dh-root wr-root';
  host.inert = true;
  host.style.cssText = `position:fixed;left:-${width * 2}px;top:0;width:${width}px;height:${height}px;min-height:0;overflow:hidden;pointer-events:none`;
  document.body.append(host);
  const root = createRoot(host);
  try {
    root.render(
      <div className="wr-frame" style={{ width, height, borderRadius: 0 }}>
        <SlideMotionContext.Provider value={{ paused: false, still: true }}>
          {slide}
        </SlideMotionContext.Provider>
      </div>,
    );
    // Covers tint their slide and count-ups jump to their end a render later.
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    await Promise.all(
      Array.from(host.querySelectorAll('img'), (img) => img.decode().catch(() => {})),
    );
    await frame();
    const clone = host.firstElementChild?.cloneNode(true);
    if (!(clone instanceof HTMLElement)) throw new Error('The slide did not render');
    return clone;
  } finally {
    root.unmount();
    host.remove();
  }
}

/** The page's own stylesheets (`injectStyles`), which the SVG image needs inside it. */
export const pageCss = () =>
  Array.from(document.querySelectorAll('style'), (style) => style.textContent ?? '').join('\n');

/** A 1080×1920 PNG of `slide` in its settled state, without the story's chrome (D45). */
export async function renderSlideImage(slide: ReactNode, withArt: boolean): Promise<Blob> {
  const markup = await settledMarkup(slide);
  await inlinePictures(markup, withArt);
  for (const button of markup.querySelectorAll('button')) button.remove();

  const page = document.createElement('div');
  page.className = `dh-root wr-root ${EXPORT_CLASS}`;
  page.style.cssText = `width:${width}px;height:${height}px;min-height:0;overflow:hidden`;
  const style = document.createElement('style');
  style.textContent = `${pageCss()}\n${EXPORT_CSS}`;
  page.append(style, markup);

  const image = new Image();
  image.src = svgImageUrl(new XMLSerializer().serializeToString(page));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas to draw on');
  context.drawImage(image, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The image came out empty'))),
      'image/png',
    ),
  );
}
