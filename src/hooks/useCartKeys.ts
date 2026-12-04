// What's in your cart as the worker last saw it, for buttons that can't read a page's own cart.

import { useEffect, useState } from 'react';
import type { ItemKey } from '../bandcamp';
import { sendMessage } from '../shared/messages';

const NONE: readonly ItemKey[] = [];

export function useCartKeys(): readonly ItemKey[] {
  const [keys, setKeys] = useState(NONE);
  useEffect(() => {
    sendMessage('cartKeys', {}).then(setKeys, (error: unknown) =>
      console.warn('crater: could not read your cart', error),
    );
  }, []);
  return keys;
}
