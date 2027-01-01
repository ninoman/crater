import { useEffect, useRef } from 'react';

type PlayerKeyAction = 'toggle' | 'next' | 'previous' | 'stop' | 'slower' | 'faster' | 'resetTempo';

const KEYS: Record<string, PlayerKeyAction> = {
  k: 'toggle',
  n: 'next',
  p: 'previous',
  Escape: 'stop',
  '-': 'slower',
  '+': 'faster',
  // The + key without Shift on many layouts.
  '=': 'faster',
  '0': 'resetTempo',
};

/**
 * K play / pause, N next, P previous, Escape stop, - and + tempo, 0 resets it, while something is
 * playing. Left alone while typing or with a modifier held, so Bandcamp's search box and browser
 * shortcuts keep working.
 */
export function usePlayerKeys(active: boolean, actions: Record<PlayerKeyAction, () => void>): void {
  const ref = useRef(actions);
  useEffect(() => {
    ref.current = actions;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const action = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action || isTyping(event.composedPath()[0])) return;
      event.preventDefault();
      ref.current[action]();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);
}

const NOT_TEXT = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset']);

function isTyping(target: EventTarget | undefined): boolean {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return !NOT_TEXT.has(target.type);
  return target instanceof HTMLElement && target.isContentEditable;
}
