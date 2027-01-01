// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { watchPagePlayer } from './watchPagePlayer';

it("takes Bandcamp's own player into one-tab-sounds", () => {
  const sent: unknown[] = [];
  let listener: (message: unknown) => void = () => undefined;
  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: {
        addListener: (added: typeof listener) => (listener = added),
        removeListener: () => undefined,
      },
      sendMessage: async (message: unknown) => {
        sent.push(message);
        return { ok: true, data: null };
      },
    },
  });
  const audio = document.createElement('audio');
  Object.defineProperty(audio, 'paused', { value: false });
  audio.pause = vi.fn<() => void>();
  document.body.append(audio);
  watchPagePlayer(document);

  audio.dispatchEvent(new Event('play'));
  expect(sent).toEqual([{ type: 'playStarted', payload: { at: expect.any(Number) } }]);
  listener({ event: 'playStarted', payload: { at: Date.now() + 1 } });
  expect(audio.pause).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
