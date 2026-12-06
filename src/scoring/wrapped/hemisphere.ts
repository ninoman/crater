// Which hemisphere an IANA time zone clearly places you in, for season names (research §1d).
// Null near the tropics or when unsure: the slides then say "Jan–Mar".

import type { SeasonName } from '../../shared/wrapped';

const SOUTH = [
  /^Australia\//,
  /^Pacific\/(Auckland|Chatham)$/,
  /^Africa\/(Johannesburg|Maseru|Mbabane|Windhoek)$/,
  /^America\/(Argentina\/.*|Buenos_Aires|Santiago|Montevideo|Punta_Arenas)$/,
  /^Atlantic\/(Stanley|South_Georgia)$/,
  /^Antarctica\//,
];

const NORTH = [
  /^Europe\//,
  /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Indiana\/.*|Kentucky\/.*)$/,
  /^Asia\/(Tokyo|Seoul|Shanghai|Beijing|Hong_Kong|Taipei|Yerevan|Tbilisi|Baku|Almaty|Tashkent|Tehran|Jerusalem|Tel_Aviv|Beirut|Damascus|Amman|Nicosia|Ulaanbaatar|Vladivostok|Yekaterinburg|Novosibirsk)$/,
  /^Atlantic\/(Reykjavik|Faroe|Canary|Madeira|Azores)$/,
  /^Africa\/(Algiers|Tunis|Casablanca|Cairo|Tripoli)$/,
  /^US\//,
  /^Canada\//,
];

export function hemisphere(timeZone: string): 'north' | 'south' | null {
  if (SOUTH.some((zone) => zone.test(timeZone))) return 'south';
  if (NORTH.some((zone) => zone.test(timeZone))) return 'north';
  return null;
}

const NORTHERN: readonly SeasonName[] = ['winter', 'spring', 'summer', 'autumn'];
const SOUTHERN: readonly SeasonName[] = ['summer', 'autumn', 'winter', 'spring'];

/** The season of a quarter (0 = Jan–Mar) where you are, or null when unsure. */
export function seasonOf(quarter: number, timeZone: string): SeasonName | null {
  const side = hemisphere(timeZone);
  if (side === null) return null;
  return (side === 'north' ? NORTHERN : SOUTHERN)[quarter] ?? null;
}
