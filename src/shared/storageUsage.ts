// How much disk Crater's database takes, and what *Free up space* forgot (decisions §68).

/** From `navigator.storage.estimate()`; null where the browser doesn't say. */
export interface StorageUsage {
  usedBytes: number | null;
  quotaBytes: number | null;
}

/** How many days of fans *Free up space* keeps; you pick each time (decisions §68). */
export const KEEP_DAYS_CHOICES = [7, 14, 30] as const;
export type KeepDays = (typeof KEEP_DAYS_CHOICES)[number];
export const DEFAULT_KEEP_DAYS: KeepDays = 14;

export interface ForgotOldData {
  fans: number;
  items: number;
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/** "3.2 GB", in powers of 1,000 like the operating system's own disk figures. */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}
