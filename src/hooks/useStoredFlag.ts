import { isBoolean, useSharedValue } from './useSharedValue';

/** A boolean UI preference kept in chrome.storage.local, followed across tabs. */
export const useStoredFlag = (key: string, initial: boolean) =>
  useSharedValue(key, initial, isBoolean);
