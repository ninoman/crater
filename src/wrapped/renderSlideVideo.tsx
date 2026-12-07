import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { inlinePictures, pageCss } from './renderSlideImage';
import { SLIDE_IMAGE, svgImageUrl } from './slideImage';
import {
  type AnimatedPart,
  FRAME_ATTR,
  frameCss,
  parseTimes,
  type SlideVideoPlan,
  VIDEO_FPS,
} from './slideVideo';
import { SlideMotionContext } from './ui';

const { width, height } = SLIDE_IMAGE;
const SETTLE_MS = 300;
const VIDEO_BITRATE = 6_000_000;
const AUDIO_BITRATE = 128_000;
const PSEUDOS = ['', '::before', '::after'] as const;

/** Tags every element whose own box or pseudo-element animates, with its resolved delays. */
function tagAnimated(root: Element): AnimatedPart[] {
  const parts: AnimatedPart[] = [];
  let id = 0;
  for (const element of root.querySelectorAll('*')) {
    let tagged = false;
    for (const pseudo of PSEUDOS) {
      const style = getComputedStyle(element, pseudo || null);
      if (!style.animationName || style.animationName === 'none') continue;
      if (!tagged) element.setAttribute(FRAME_ATTR, String(id));
      tagged = true;
      parts.push({ id, pseudo, delaysMs: parseTimes(style.animationDelay) });
    }
    if (tagged) id++;
  }
  return parts;
}

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export interface SlideVideoInput {
  plan: SlideVideoPlan;
  /** Already mixed to the video's length. */
  music: AudioBuffer;
  /** Drawn over the slide, e.g. the track's name as the story's header shows it. */
  overlay: ReactNode;
  withArt: boolean;
  onFrame: (done: number) => void;
  signal: AbortSignal;
}

/**
 * A 1080×1920 MP4 (H.264 + AAC) of `slide` with its music (D46). Each frame is the slide held at
 * its time and drawn like the image export, so a slow frame slows the export, never the video.
 */
export async function renderSlideVideo(
  slide: ReactNode,
  { plan, music, overlay, withArt, onFrame, signal }: SlideVideoInput,
): Promise<Blob> {
  const media = await import('mediabunny');
  const [video, audio] = await Promise.all([
    media.canEncodeVideo('avc', { width, height, bitrate: VIDEO_BITRATE }),
    media.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: music.sampleRate }),
  ]);
  if (!video || !audio) throw new Error("this browser can't write MP4 video (H.264 and AAC)");

  const host = document.createElement('div');
  host.className = 'dh-root wr-root';
  host.inert = true;
  host.style.cssText = `position:fixed;left:-${width * 2}px;top:0;width:${width}px;height:${height}px;min-height:0;overflow:hidden;pointer-events:none`;
  document.body.append(host);
  const root = createRoot(host);
  const show = (clockMs: number) =>
    flushSync(() =>
      root.render(
        <div className="wr-frame" style={{ width, height, borderRadius: 0 }}>
          <SlideMotionContext.Provider value={{ paused: false, still: false, clockMs }}>
            {slide}
            {overlay}
          </SlideMotionContext.Provider>
        </div>,
      ),
    );

  try {
    show(0);
    // Covers tint their slide a render later.
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    await Promise.all(
      Array.from(host.querySelectorAll('img'), (img) => img.decode().catch(() => {})),
    );
    await inlinePictures(host, withArt);
    const frame = host.firstElementChild;
    if (!frame) throw new Error('The slide did not render');
    const parts = tagAnimated(frame);
    const css = escapeXml(`${pageCss()}\nbutton{display:none!important}\n`);
    const serializer = new XMLSerializer();

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas to draw on');

    const output = new media.Output({
      format: new media.Mp4OutputFormat({ fastStart: 'in-memory' }),
      target: new media.BufferTarget(),
    });
    const videoTrack = new media.CanvasSource(canvas, {
      codec: 'avc',
      bitrate: VIDEO_BITRATE,
      keyFrameInterval: 2,
    });
    const audioTrack = new media.AudioBufferSource({ codec: 'aac', bitrate: AUDIO_BITRATE });
    output.addVideoTrack(videoTrack, { frameRate: VIDEO_FPS });
    output.addAudioTrack(audioTrack);
    await output.start();
    try {
      await audioTrack.add(music);
      audioTrack.close();
      for (let n = 0; n < plan.frames; n++) {
        signal.throwIfAborted();
        const tMs = (n * 1000) / VIDEO_FPS;
        show(tMs);
        const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" class="dh-root wr-root" style="width:${width}px;height:${height}px;min-height:0;overflow:hidden"><style>${css}${escapeXml(frameCss(parts, tMs))}</style>${serializer.serializeToString(frame)}</div>`;
        const image = new Image();
        image.src = svgImageUrl(xhtml);
        await image.decode();
        context.clearRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        await videoTrack.add(n / VIDEO_FPS, 1 / VIDEO_FPS);
        onFrame(n + 1);
      }
      videoTrack.close();
      await output.finalize();
    } catch (error) {
      await output.cancel();
      throw error;
    }
    const { buffer } = output.target;
    if (!buffer) throw new Error('The video came out empty');
    return new Blob([buffer], { type: 'video/mp4' });
  } finally {
    root.unmount();
    host.remove();
  }
}
