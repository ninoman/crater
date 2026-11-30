// What the Stack tab says, and which state it's in (decisions §33).
import { describe, expect, it } from 'vitest';
import { pick, picks, release, status } from './stackFixtures';
import {
  builtText,
  isLargeTag,
  readStatusText,
  releaseMark,
  stackBody,
  viaText,
} from './stackText';

describe('readStatusText', () => {
  it('says ready, reading, waiting for budget, queued or not read', () => {
    expect(readStatusText(status())).toBe('ready');
    expect(readStatusText(status({ ready: 2, reading: 3, buyersLeft: 11 }))).toBe('11 buyers left');
    expect(readStatusText(status({ reading: 1, buyersLeft: 1 }))).toBe('1 buyer left');
    expect(readStatusText(status({ reading: 1 }))).toBe('reading');
    expect(readStatusText(status({ reading: 1, waitingForBudget: true }))).toBe(
      'waiting for budget',
    );
    expect(readStatusText(status({ reading: 0, ahead: 2 }))).toBe('queued behind 2');
    expect(readStatusText(status({ unread: 4 }))).toBe('4 not read');
  });
});

describe('viaText', () => {
  it('says how many releases agree and how many buyers own it', () => {
    expect(viaText(pick('a100', { agreeing: 3, buyers: 12 }), 5, 'Dub')).toBe(
      'via 3 of 5 · 12 buyers',
    );
    expect(viaText(pick('a100', { agreeing: 1, buyers: 1 }), 2, 'Dub')).toBe(
      'via 1 of 2 · 1 buyer',
    );
  });

  it('names the stack past 10 releases', () => {
    expect(viaText(pick('a100', { agreeing: 14 }), 40, 'warehouse')).toBe(
      'via 14 of your warehouse releases · 7 buyers',
    );
  });
});

describe('builtText', () => {
  it('says how many releases count, or just how many there are while reading', () => {
    expect(builtText(picks())).toBe('Built from 3 releases');
    expect(builtText(picks({ counted: 2 }))).toBe('Built from 2 of 3 releases');
    expect(builtText(picks({ status: status({ reading: 1 }) }))).toBe('3 releases');
    expect(builtText(picks({ rows: [] }))).toBe('3 releases');
  });

  it('says how many buyers count in Lately', () => {
    const result = picks({ mode: 'lately', lately: { countingBuyers: 6, totalBuyers: 312 } });
    expect(builtText(result)).toBe('Built from 6 of 312 buyers of 3 releases');
  });
});

describe('releaseMark', () => {
  it('marks a release by its read, thin and no buyers first', () => {
    expect(releaseMark(release('a0'))).toBeNull();
    expect(releaseMark(release('a0', { read: 'reading' }))).toBe('reading');
    expect(releaseMark(release('a0', { read: 'unread' }))).toBe('not read');
    expect(releaseMark(release('a0', { thin: true }))).toBe('counts little');
    expect(releaseMark(release('a0', { noBuyers: true }))).toBe('No buyers listed');
  });
});

describe('stackBody', () => {
  it('shows picks, early picks while reading, and the draft', () => {
    expect(stackBody(picks())).toEqual({ kind: 'rows', label: 'Stack picks', early: false });
    expect(stackBody(picks({ status: status({ reading: 1 }) }))).toEqual({
      kind: 'rows',
      label: 'Early picks',
      early: true,
    });
    expect(stackBody(picks({ releases: [release('a1')] }))).toMatchObject({
      label: 'So far, just this one',
    });
  });

  it('waits while reading or queued with nothing yet', () => {
    expect(stackBody(picks({ rows: [], status: status({ reading: 2 }) }))).toEqual({
      kind: 'reading',
    });
    expect(stackBody(picks({ rows: [], status: status({ ahead: 1 }) }))).toEqual({
      kind: 'reading',
    });
  });

  it('tells nothing in common, nothing recent and everything filtered apart', () => {
    expect(stackBody(picks({ rows: [] })).kind).toBe('nothing-in-common');
    expect(stackBody(picks({ rows: [], mode: 'lately' })).kind).toBe('nothing-recent');
    expect(stackBody(picks({ rows: [], everythingFiltered: true })).kind).toBe('filtered');
  });
});

it('calls a tag stack large when it scored only some releases', () => {
  expect(isLargeTag(picks({ kind: 'tag', releases: [release('a0', { skipped: true })] }))).toBe(
    true,
  );
  expect(isLargeTag(picks({ kind: 'tag' }))).toBe(false);
  expect(isLargeTag(picks({ releases: [release('a0', { skipped: true })] }))).toBe(false);
});
