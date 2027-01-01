import { agreedBpm, type BpmReading, type PartReadings, votedBpm } from '../scoring/bpm';
import type { Bpm } from '../shared/bpm';

/** Plenty for a beat, and cheap to go through. */
const SAMPLE_RATE = 11_025;

/**
 * A track's BPM from two of its parts, or three when those don't agree. Null when it has no clear
 * beat. `readPart` gives a part as base64 MP3, or null to stop.
 */
export async function detectBpm(
  readPart: (part: 0 | 1 | 2) => Promise<string | null>,
): Promise<{ bpm: Bpm } | null> {
  const parts: PartReadings[] = [];
  for (const part of [0, 1, 2] as const) {
    const mp3 = await readPart(part);
    if (mp3 === null) return null;
    parts.push(await analyse(mp3));
    const [first, second] = parts;
    const agreed = part === 1 && first && second ? agreedBpm(first, second) : null;
    if (agreed !== null) return { bpm: agreed };
  }
  return { bpm: votedBpm(parts) };
}

async function analyse(mp3: string): Promise<PartReadings> {
  const bytes = Uint8Array.from(atob(mp3), (char) => char.charCodeAt(0));
  const audio = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes.buffer);
  // Loaded on the first use, so Bandcamp pages don't all pay for it.
  const { analyzeFullBuffer } = await import('realtime-bpm-analyzer');
  const read = async (engine: 'tempogram' | 'peaks'): Promise<BpmReading> => {
    const reading = await analyzeFullBuffer(audio, { engine });
    return reading && { bpm: reading.bpmExact, confidence: reading.confidence ?? 0 };
  };
  return { overall: await read('tempogram'), kicks: await read('peaks') };
}
