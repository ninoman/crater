import { useFanCardHearts } from '../../hooks/useFanCardHearts';

/** Saves the hearts on the fan's item cards; renders nothing. */
export function FanCardHearts() {
  useFanCardHearts(document);
  return null;
}
