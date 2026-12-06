// Bundled place names for reading Bandcamp's free-text `location` (research wrapped-content §1).
// shortcut: common countries, every US state, Canadian province and Australian state, and ~150
// big music cities, not a few thousand; grow the city list when "Somewhere" footnotes run large.

/** ISO 3166 code → English name, then aliases (lowercase). */
const COUNTRIES: readonly [string, string, ...string[]][] = [
  ['AR', 'Argentina'],
  ['AM', 'Armenia'],
  ['AU', 'Australia'],
  ['AT', 'Austria'],
  ['BE', 'Belgium', 'belgique', 'belgië'],
  ['BR', 'Brazil', 'brasil'],
  ['BG', 'Bulgaria'],
  ['CA', 'Canada'],
  ['CL', 'Chile'],
  ['CN', 'China'],
  ['CO', 'Colombia'],
  ['HR', 'Croatia'],
  ['CU', 'Cuba'],
  ['CY', 'Cyprus'],
  ['CZ', 'Czechia', 'czech republic'],
  ['DK', 'Denmark', 'danmark'],
  ['EG', 'Egypt'],
  ['EE', 'Estonia'],
  ['ET', 'Ethiopia'],
  ['FI', 'Finland', 'suomi'],
  ['FR', 'France'],
  ['GE', 'Georgia'],
  ['DE', 'Germany', 'deutschland'],
  ['GH', 'Ghana'],
  ['GR', 'Greece'],
  ['HK', 'Hong Kong'],
  ['HU', 'Hungary'],
  ['IS', 'Iceland'],
  ['IN', 'India'],
  ['ID', 'Indonesia'],
  ['IR', 'Iran'],
  ['IE', 'Ireland', 'eire'],
  ['IL', 'Israel'],
  ['IT', 'Italy', 'italia'],
  ['JM', 'Jamaica'],
  ['JP', 'Japan'],
  ['KE', 'Kenya'],
  ['LV', 'Latvia'],
  ['LB', 'Lebanon'],
  ['LT', 'Lithuania'],
  ['LU', 'Luxembourg'],
  ['MY', 'Malaysia'],
  ['MX', 'Mexico', 'méxico'],
  ['MA', 'Morocco'],
  ['NL', 'Netherlands', 'the netherlands', 'holland', 'nederland'],
  ['NZ', 'New Zealand', 'aotearoa'],
  ['NG', 'Nigeria'],
  ['NO', 'Norway', 'norge'],
  ['PE', 'Peru'],
  ['PH', 'Philippines'],
  ['PL', 'Poland', 'polska'],
  ['PT', 'Portugal'],
  ['RO', 'Romania'],
  ['RU', 'Russia', 'russian federation'],
  ['RS', 'Serbia'],
  ['SG', 'Singapore'],
  ['SK', 'Slovakia'],
  ['SI', 'Slovenia'],
  ['ZA', 'South Africa'],
  ['KR', 'South Korea', 'korea', 'republic of korea'],
  ['ES', 'Spain', 'españa'],
  ['SE', 'Sweden', 'sverige'],
  ['CH', 'Switzerland', 'schweiz', 'suisse'],
  ['TW', 'Taiwan'],
  ['TH', 'Thailand'],
  ['TR', 'Turkey', 'türkiye'],
  ['UA', 'Ukraine'],
  [
    'GB',
    'United Kingdom',
    'uk',
    'u.k.',
    'england',
    'scotland',
    'wales',
    'northern ireland',
    'great britain',
    'britain',
  ],
  ['US', 'United States', 'usa', 'u.s.', 'u.s.a.', 'us', 'united states of america', 'america'],
  ['UY', 'Uruguay'],
  ['VE', 'Venezuela'],
  ['VN', 'Vietnam'],
];

const US_STATES = [
  'alabama',
  'al',
  'alaska',
  'ak',
  'arizona',
  'az',
  'arkansas',
  'ar',
  'california',
  'ca',
  'colorado',
  'co',
  'connecticut',
  'ct',
  'delaware',
  'de',
  'florida',
  'fl',
  'georgia',
  'ga',
  'hawaii',
  'hi',
  'idaho',
  'id',
  'illinois',
  'il',
  'indiana',
  'in',
  'iowa',
  'ia',
  'kansas',
  'ks',
  'kentucky',
  'ky',
  'louisiana',
  'la',
  'maine',
  'me',
  'maryland',
  'md',
  'massachusetts',
  'ma',
  'michigan',
  'mi',
  'minnesota',
  'mn',
  'mississippi',
  'ms',
  'missouri',
  'mo',
  'montana',
  'mt',
  'nebraska',
  'ne',
  'nevada',
  'nv',
  'new hampshire',
  'nh',
  'new jersey',
  'nj',
  'new mexico',
  'nm',
  'new york',
  'ny',
  'north carolina',
  'nc',
  'north dakota',
  'nd',
  'ohio',
  'oh',
  'oklahoma',
  'ok',
  'oregon',
  'or',
  'pennsylvania',
  'pa',
  'rhode island',
  'ri',
  'south carolina',
  'sc',
  'south dakota',
  'sd',
  'tennessee',
  'tn',
  'texas',
  'tx',
  'utah',
  'ut',
  'vermont',
  'vt',
  'virginia',
  'va',
  'washington',
  'wa',
  'west virginia',
  'wv',
  'wisconsin',
  'wi',
  'wyoming',
  'wy',
  'district of columbia',
  'dc',
  'd.c.',
  'brooklyn',
  'queens',
  'bronx',
  'manhattan',
];
const CA_PROVINCES = [
  'ontario',
  'on',
  'quebec',
  'québec',
  'qc',
  'british columbia',
  'bc',
  'alberta',
  'ab',
  'manitoba',
  'mb',
  'saskatchewan',
  'sk',
  'nova scotia',
  'ns',
  'new brunswick',
  'nb',
  'newfoundland',
  'nl',
  'prince edward island',
  'pei',
  'yukon',
  'nunavut',
  'northwest territories',
];
const AU_STATES = [
  'new south wales',
  'nsw',
  'victoria',
  'vic',
  'queensland',
  'qld',
  'western australia',
  'wa',
  'south australia',
  'sa',
  'tasmania',
  'tas',
  'australian capital territory',
  'act',
];

/** Big cities → country code, for "Berlin" with no country after it. */
const CITIES: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    'london manchester bristol leeds glasgow edinburgh liverpool birmingham brighton sheffield nottingham newcastle cardiff belfast'
      .split(' ')
      .map((city) => [city, 'GB']),
  ),
  ...Object.fromEntries(
    [
      'new york',
      'new york city',
      'nyc',
      'los angeles',
      'chicago',
      'detroit',
      'philadelphia',
      'portland',
      'seattle',
      'san francisco',
      'oakland',
      'austin',
      'atlanta',
      'boston',
      'nashville',
      'new orleans',
      'baltimore',
      'minneapolis',
      'denver',
      'houston',
      'miami',
      'memphis',
      'pittsburgh',
    ].map((city) => [city, 'US']),
  ),
  ...Object.fromEntries(
    'berlin hamburg munich münchen cologne köln leipzig frankfurt düsseldorf dresden stuttgart'
      .split(' ')
      .map((city) => [city, 'DE']),
  ),
  ...Object.fromEntries(
    'paris lyon marseille bordeaux lille nantes toulouse'.split(' ').map((city) => [city, 'FR']),
  ),
  ...Object.fromEntries(
    ['amsterdam', 'rotterdam', 'utrecht', 'the hague', 'eindhoven'].map((city) => [city, 'NL']),
  ),
  ...Object.fromEntries('brussels bruxelles antwerp ghent'.split(' ').map((city) => [city, 'BE'])),
  ...Object.fromEntries(
    'madrid barcelona valencia bilbao sevilla'.split(' ').map((city) => [city, 'ES']),
  ),
  ...Object.fromEntries('lisbon lisboa porto'.split(' ').map((city) => [city, 'PT'])),
  ...Object.fromEntries(
    'rome roma milan milano naples napoli turin torino bologna florence'
      .split(' ')
      .map((city) => [city, 'IT']),
  ),
  ...Object.fromEntries('vienna wien graz'.split(' ').map((city) => [city, 'AT'])),
  ...Object.fromEntries(
    'zurich zürich geneva basel bern lausanne'.split(' ').map((city) => [city, 'CH']),
  ),
  ...Object.fromEntries('copenhagen aarhus'.split(' ').map((city) => [city, 'DK'])),
  ...Object.fromEntries(
    'stockholm gothenburg göteborg malmö'.split(' ').map((city) => [city, 'SE']),
  ),
  ...Object.fromEntries('oslo bergen'.split(' ').map((city) => [city, 'NO'])),
  ...Object.fromEntries('helsinki'.split(' ').map((city) => [city, 'FI'])),
  ...Object.fromEntries('reykjavik reykjavík'.split(' ').map((city) => [city, 'IS'])),
  ...Object.fromEntries('dublin cork galway'.split(' ').map((city) => [city, 'IE'])),
  ...Object.fromEntries(
    'warsaw warszawa krakow kraków wroclaw wrocław'.split(' ').map((city) => [city, 'PL']),
  ),
  ...Object.fromEntries('prague praha brno'.split(' ').map((city) => [city, 'CZ'])),
  ...Object.fromEntries('budapest'.split(' ').map((city) => [city, 'HU'])),
  ...Object.fromEntries('athens thessaloniki'.split(' ').map((city) => [city, 'GR'])),
  ...Object.fromEntries('istanbul ankara'.split(' ').map((city) => [city, 'TR'])),
  ...Object.fromEntries('kyiv kiev kharkiv odesa lviv'.split(' ').map((city) => [city, 'UA'])),
  ...Object.fromEntries('moscow'.split(' ').map((city) => [city, 'RU'])),
  ...Object.fromEntries('tbilisi'.split(' ').map((city) => [city, 'GE'])),
  ...Object.fromEntries('yerevan'.split(' ').map((city) => [city, 'AM'])),
  ...Object.fromEntries(
    [
      'toronto',
      'montreal',
      'montréal',
      'vancouver',
      'ottawa',
      'calgary',
      'winnipeg',
      'halifax',
    ].map((city) => [city, 'CA']),
  ),
  ...Object.fromEntries(
    ['mexico city', 'ciudad de méxico', 'cdmx', 'guadalajara', 'monterrey'].map((city) => [
      city,
      'MX',
    ]),
  ),
  ...Object.fromEntries(['são paulo', 'sao paulo', 'rio de janeiro'].map((city) => [city, 'BR'])),
  ...Object.fromEntries(['buenos aires'].map((city) => [city, 'AR'])),
  ...Object.fromEntries(['santiago'].map((city) => [city, 'CL'])),
  ...Object.fromEntries(['bogotá', 'bogota', 'medellín', 'medellin'].map((city) => [city, 'CO'])),
  ...Object.fromEntries('tokyo osaka kyoto'.split(' ').map((city) => [city, 'JP'])),
  ...Object.fromEntries('seoul'.split(' ').map((city) => [city, 'KR'])),
  ...Object.fromEntries('beijing shanghai'.split(' ').map((city) => [city, 'CN'])),
  ...Object.fromEntries('taipei'.split(' ').map((city) => [city, 'TW'])),
  ...Object.fromEntries(
    'melbourne sydney brisbane perth adelaide'.split(' ').map((city) => [city, 'AU']),
  ),
  ...Object.fromEntries('auckland wellington christchurch'.split(' ').map((city) => [city, 'NZ'])),
  ...Object.fromEntries(['johannesburg', 'cape town', 'durban'].map((city) => [city, 'ZA'])),
  ...Object.fromEntries('lagos'.split(' ').map((city) => [city, 'NG'])),
  ...Object.fromEntries('nairobi'.split(' ').map((city) => [city, 'KE'])),
  ...Object.fromEntries('accra'.split(' ').map((city) => [city, 'GH'])),
  ...Object.fromEntries(['tel aviv', 'jerusalem'].map((city) => [city, 'IL'])),
  ...Object.fromEntries('beirut'.split(' ').map((city) => [city, 'LB'])),
};

const NAMES = new Map(COUNTRIES.map(([code, name]) => [code, name]));
const ALIASES = new Map(
  COUNTRIES.flatMap(([code, name, ...aliases]) =>
    [name.toLowerCase(), ...aliases].map((alias) => [alias, code]),
  ),
);
const REGIONS = new Map([
  ...US_STATES.map((region): [string, string] => [region, 'US']),
  ...CA_PROVINCES.map((region): [string, string] => [region, 'CA']),
  ...AU_STATES.map((region): [string, string] => [region, 'AU']),
]);

/** Last parts that name places in two countries. */
const AMBIGUOUS = new Set(['georgia', 'wa']);

export interface Place {
  /** The first comma part as written, e.g. "Leeds". */
  city: string;
  /** ISO code, null when the country couldn't be placed. */
  country: string | null;
}

/**
 * Reads "City, Region" or "City, Country". The last part names a country, else a US state,
 * Canadian province or Australian state; failing that, the city itself is looked up.
 */
export function parseLocation(location: string): Place | null {
  const parts = location
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const [first] = parts;
  if (!first) return null;
  const last = (parts.at(-1) ?? '').toLowerCase();
  const fromCity = CITIES[first.toLowerCase()];
  const fromLast = parts.length > 1 ? (ALIASES.get(last) ?? REGIONS.get(last)) : ALIASES.get(last);
  // "Atlanta, Georgia" and "Tbilisi, Georgia"; "Seattle, WA" and "Perth, WA": a known city decides.
  const country = (AMBIGUOUS.has(last) ? (fromCity ?? fromLast) : (fromLast ?? fromCity)) ?? null;
  // A location that's only a country names no city.
  const city = parts.length === 1 && ALIASES.has(last) ? '' : first;
  return { city, country };
}

export function countryName(code: string): string {
  return NAMES.get(code) ?? code;
}
