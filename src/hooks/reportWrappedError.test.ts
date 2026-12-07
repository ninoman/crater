import { beforeEach, describe, expect, it, vi } from 'vitest';

// A plain function for the failing case: vitest's spy tracks a rejected promise itself and
// reports it unhandled.
let send: (type: string, payload: unknown) => Promise<null> = async () => null;
vi.mock('../shared/messages', () => ({
  sendMessage: (type: string, payload: unknown) => send(type, payload),
}));

const { reportWrappedError } = await import('./reportWrappedError');

describe('reportWrappedError', () => {
  beforeEach(() => {
    send = async () => null;
  });

  it('sends the error to the worker', () => {
    const sent: unknown[] = [];
    send = async (type, payload) => {
      sent.push([type, payload]);
      return null;
    };
    reportWrappedError('wrapped-save-video', new RangeError('too big'));
    expect(sent).toEqual([
      ['logWrappedError', { source: 'wrapped-save-video', name: 'RangeError', message: 'too big' }],
    ]);
  });

  it('never throws when the worker is gone', () => {
    send = () => Promise.reject(new Error('no worker'));
    expect(() => reportWrappedError('wrapped-save-image', 'x')).not.toThrow();
  });
});
