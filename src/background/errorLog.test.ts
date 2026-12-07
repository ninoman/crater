import { describe, expect, it } from 'vitest';
import type { ErrorLogEntry } from '../shared/diagnostics';
import { ERROR_LOG_SIZE, prependEntry, stepEntry } from './errorLog';

const entry = (at: number): ErrorLogEntry => ({
  at,
  name: 'ParserError',
  message: `fan ${at}: bad`,
  outcome: 'dropped',
});

describe('prependEntry', () => {
  it('keeps the newest first and drops the oldest past the cap', () => {
    let log: ErrorLogEntry[] = [];
    for (let at = 1; at <= ERROR_LOG_SIZE + 2; at++) log = prependEntry(log, entry(at));
    expect(log).toHaveLength(ERROR_LOG_SIZE);
    expect(log[0]?.at).toBe(ERROR_LOG_SIZE + 2);
    expect(log.at(-1)?.at).toBe(3);
  });
});

describe('stepEntry', () => {
  it('keeps the error class and message under its source', () => {
    expect(stepEntry('sync-purchases', new TypeError('bad page'), 5)).toEqual({
      at: 5,
      source: 'sync-purchases',
      name: 'TypeError',
      message: 'bad page',
    });
  });

  it('wraps a thrown non-error', () => {
    expect(stepEntry('wrapped-build', 'oops', 5)).toMatchObject({ name: 'Error', message: 'oops' });
  });
});
