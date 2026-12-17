import { PACKZUP_MID_RANGE_USD_PER_DAY } from './travel_costs.data';

export interface MidRangeDailyCost {
    min: number;
    max: number;
}


//World Bank names differ from Packzup names for these selectable countries.
// Keyed by World Bank three-letter id so renames in either source stay explicit.
const PACKZUP_NAME_BY_WORLD_BANK_ID: Readonly<Record<string, string>> = {
    BHS: 'Bahamas',
    BRN: 'Brunei',
    CAF: 'Central African Rep.',
    CIV: "Côte d’Ivoire",
    COD: 'DR Congo',
    COG: 'Congo (Brazzaville)',
    CZE: 'Czech Republic',
    EGY: 'Egypt',
    FSM: 'Micronesia',
    GMB: 'Gambia',
    HKG: 'Hong Kong',
    IRN: 'Iran',
    KGZ: 'Kyrgyzstan',
    KNA: 'Saint Kitts and Nevis',
    KOR: 'South Korea',
    LAO: 'Laos',
    LCA: 'Saint Lucia',
    MAC: 'Macau',
    NRU: 'Nauru',
    PRI: 'Puerto Rico',
    PRK: 'North Korea',
    PSE: 'Palestine',
    RUS: 'Russia',
    SOM: 'Somalia',
    SVK: 'Slovakia',
    SYR: 'Syria',
    TUR: 'Turkey',
    VCT: 'Saint Vincent and the Grenadines',
    VEN: 'Venezuela',
    VNM: 'Vietnam',
    YEM: 'Yemen',
};

function normalizeCountryName(name: string): string {
    return name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

const RANGE_BY_NORMALIZED_NAME = new Map(
    Object.entries(PACKZUP_MID_RANGE_USD_PER_DAY).map(([country, range]) => [
        normalizeCountryName(country),
        range,
    ]),
);

/** Packzup mid-range daily cost for a World Bank country selection, if covered. */
export function packzupMidRangeFor(country: {
    id: string;
    name: string;
}): MidRangeDailyCost | null {
    const packzupName = PACKZUP_NAME_BY_WORLD_BANK_ID[country.id] ?? country.name;
    const range = RANGE_BY_NORMALIZED_NAME.get(normalizeCountryName(packzupName));
    return range ? { min: range[0], max: range[1] } : null;
}
