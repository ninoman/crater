import { useFanCardPlayer } from '../../hooks/useFanCardPlayer';

/** Sends plays of the fan's items to the docked player (`mountPlayer`); renders nothing. */
export function FanCardPlayer() {
  useFanCardPlayer(document);
  return null;
}
