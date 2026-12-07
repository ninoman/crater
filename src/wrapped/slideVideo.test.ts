import { describe, expect, it } from 'vitest';
import { slideImageName } from './slideImage';
import { frameCss, parseTimes, slideVideoPlan } from './slideVideo';

describe('slideVideoPlan', () => {
  it('makes a slide one 15 s Story at 30 fps, its track from about 38 % in', () => {
    expect(slideVideoPlan(300, false)).toEqual({
      durationMs: 15_000,
      frames: 450,
      startS: 114,
      fadeInMs: 800,
      fadeOutMs: 1800,
    });
  });

  it('gives the end card its slower ending', () => {
    expect(slideVideoPlan(300, true)).toMatchObject({
      durationMs: 20_000,
      frames: 600,
      fadeOutMs: 4000,
    });
  });

  it('starts a short track at 0', () => {
    expect(slideVideoPlan(14, false).startS).toBe(0);
  });
});

describe('parseTimes', () => {
  it('reads a computed delay list in seconds and milliseconds', () => {
    expect(parseTimes('0.405s, 1.5s')).toEqual([405, 1500]);
    expect(parseTimes('-0.4s')).toEqual([-400]);
    expect(parseTimes('250ms')).toEqual([250]);
  });
});

describe('frameCss', () => {
  it('holds each animation at the frame time by moving its delay back', () => {
    const css = frameCss(
      [
        { id: 0, pseudo: '', delaysMs: [0, 1500] },
        { id: 3, pseudo: '::after', delaysMs: [-400] },
      ],
      1000,
    );
    expect(css).toContain(
      '[data-wr-f="0"]{animation-delay:-1000ms,500ms!important;animation-play-state:paused!important}',
    );
    expect(css).toContain('[data-wr-f="3"]::after{animation-delay:-1400ms!important;');
    expect(css).toContain('transition:none!important');
  });
});

describe('the video file name', () => {
  it('matches the image name with an .mp4 extension', () => {
    expect(slideImageName(2026, 'top-artists', 'mp4')).toBe('crater-wrapped-2026-top-artists.mp4');
  });
});
