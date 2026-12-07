// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fixtureText } from '../../tests/fixtures';
import { detectPageKind, readBandBlob, readBandId, readFanName, readPagedata } from './pageKind';

function pageKind(fixture: string) {
  return detectPageKind(new DOMParser().parseFromString(fixtureText(fixture), 'text/html'));
}

describe('detectPageKind', () => {
  it.each(['album-page.html', 'track-page.html'])('calls %s a release', (fixture) => {
    expect(pageKind(fixture)).toBe('release');
  });

  it("calls a band's home page a band, not a release", () => {
    expect(pageKind('band-page.html')).toBe('band');
  });

  it("tells your own fan page from someone else's", () => {
    expect(pageKind('me-fan-page.html')).toBe('own-fan');
    expect(pageKind('fan-page.html')).toBe('fan');
  });

  it('ignores other pages', () => {
    expect(detectPageKind(new DOMParser().parseFromString('<p>hi</p>', 'text/html'))).toBe('other');
  });
});

describe('page readers', () => {
  const doc = (fixture: string) =>
    new DOMParser().parseFromString(fixtureText(fixture), 'text/html');

  it('reads the #pagedata element and the fan name', () => {
    expect(readPagedata(doc('fan-page.html'))).toContain('id="pagedata"');
    expect(readFanName(doc('fan-page.html'))).toBeTruthy();
    expect(readPagedata(new DOMParser().parseFromString('<p>hi</p>', 'text/html'))).toBeNull();
  });

  it("reads a band home page's id", () => {
    expect(readBandBlob(doc('band-page.html'))).toContain('data-band');
    expect(readBandId(doc('band-page.html'))).toEqual(expect.any(Number));
    expect(readBandId(doc('fan-page.html'))).toBeNull();
  });
});
