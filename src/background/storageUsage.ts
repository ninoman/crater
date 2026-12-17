import type { StorageUsage } from '../shared/storageUsage';

/** The extension origin's usage and quota, as the browser estimates them. */
export async function getStorageUsage(): Promise<StorageUsage> {
  const { usage, quota } = await navigator.storage.estimate();
  return { usedBytes: usage ?? null, quotaBytes: quota ?? null };
}
