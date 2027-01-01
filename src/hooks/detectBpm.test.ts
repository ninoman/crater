import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { detectBpm } from './detectBpm';

/** What the library finds: [bpm, confidence] per part, for both its methods. */
let found: [number, number][];

vi.mock('realtime-bpm-analyzer', () => ({
  analyzeFullBuffer: async (part: number) => {
    const [bpmExact, confidence] = found[part] ?? [0, 0];
    return { bpmExact, confidence };
  },
}));

const readPart = vi.fn(async (part: 0 | 1 | 2): Promise<string | null> => btoa(String(part)));

beforeEach(() => {
  readPart.mockClear();
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      // "Decoded", a part is its own number.
      decodeAudioData = async (bytes: ArrayBuffer) => Number(new TextDecoder().decode(bytes));
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

it('stops at two parts that agree', async () => {
  found = [
    [128, 0.9],
    [128.2, 0.9],
  ];
  expect(await detectBpm(readPart)).toEqual({ bpm: 128 });
  expect(readPart).toHaveBeenCalledTimes(2);
});

it('reads a third when they differ', async () => {
  found = [
    [128, 0.9],
    [90, 0.3],
    [128, 0.9],
  ];
  expect(await detectBpm(readPart)).toEqual({ bpm: 128 });
  expect(readPart).toHaveBeenCalledTimes(3);
});

it('finds no BPM in a track without a beat', async () => {
  found = [];
  expect(await detectBpm(readPart)).toEqual({ bpm: null });
});

it('gives up when a part cannot be had', async () => {
  found = [[128, 0.9]];
  readPart.mockResolvedValueOnce(btoa('0')).mockResolvedValueOnce(null);
  expect(await detectBpm(readPart)).toBeNull();
  expect(readPart).toHaveBeenCalledTimes(2);
});
