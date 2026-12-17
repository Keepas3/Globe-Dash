import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, shareReplay, switchMap } from 'rxjs';
import { distanceKm } from './places';

export interface CountryOption {
    /** World Bank three-letter country code. */
    id: string;
    iso2Code: string;
    name: string;
    capital: string;
    region: string;
    incomeLevel: string;
    latitude: number | null;
    longitude: number | null;
}

export interface Landmark {
    title: string;
    extract: string;
    thumbnail: string | null;
    url: string;
    lat?: number;
    lon?: number;
}

interface WorldBankCountry {
    id: string;
    iso2Code: string;
    name: string;
    capitalCity: string;
    longitude: string;
    latitude: string;
    region: { id: string; value: string };
    incomeLevel: { id: string; value: string };
}

type WorldBankResponse = [unknown, WorldBankCountry[] | null];

interface WikipediaPage {
    index?: number;
    title: string;
    extract?: string;
    fullurl?: string;
    thumbnail?: { source: string };
    coordinates?: { lat: number; lon: number }[];
}

interface WikipediaResponse {
    query?: { pages?: Record<string, WikipediaPage> };
}

const MAX_LANDMARKS = 9;
const ENOUGH_LANDMARKS = 4;
const DEFAULT_RADIUS_KM = 2500;
const CITY_RADIUS_KM = 60;
const NEARBY_METERS = 10000;
const WIDE_RADIUS_KM: Record<string, number> = { USA: 6000, RUS: 7000, CAN: 5000, CHN: 3500, BRA: 3500, AUS: 4000, IND: 3000 };

const CATEGORY_NAMES: Record<string, string> = {
    'United States': 'the United States',
    'United Kingdom': 'the United Kingdom',
    Netherlands: 'the Netherlands',
    Philippines: 'the Philippines',
    'Bahamas, The': 'the Bahamas',
    'Gambia, The': 'the Gambia',
    'Korea, Rep.': 'South Korea',
    "Korea, Dem. People's Rep.": 'North Korea',
    'Russian Federation': 'Russia',
    'Egypt, Arab Rep.': 'Egypt',
    'Iran, Islamic Rep.': 'Iran',
    Turkiye: 'Turkey',
    Czechia: 'the Czech Republic',
    'Viet Nam': 'Vietnam',
    'Venezuela, RB': 'Venezuela',
    'Yemen, Rep.': 'Yemen',
    'Syrian Arab Republic': 'Syria',
    'Lao PDR': 'Laos',
    'Congo, Dem. Rep.': 'the Democratic Republic of the Congo',
    'Congo, Rep.': 'the Republic of the Congo',
    'Kyrgyz Republic': 'Kyrgyzstan',
    'Slovak Republic': 'Slovakia',
    'Brunei Darussalam': 'Brunei',
    'Cabo Verde': 'Cape Verde',
    'Micronesia, Fed. Sts.': 'the Federated States of Micronesia',
    'St. Lucia': 'Saint Lucia',
    'St. Kitts and Nevis': 'Saint Kitts and Nevis',
    'St. Vincent and the Grenadines': 'Saint Vincent and the Grenadines',
    'Hong Kong SAR, China': 'Hong Kong',
    'Macao SAR, China': 'Macau',
    Georgia: 'Georgia (country)',
};

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const NEARBY_CANDIDATES = 300;
const BATCH = 50;

const WORTH_SEEING =
    /museum|cathedral|church|basilica|abbey|monastery|temple|shrine|mosque|synagogue|castle|palace|fortress|fort\b|tower|bridge|square|plaza|monument|memorial|statue|park|garden|zoo|beach|island|market|opera|theatre|theater|gallery|stadium|arena|library|landmark|historic|heritage|ruins|archaeological|waterfall|lake|mountain|hill|viewpoint|pagoda|gate|street|boulevard|avenue|aquarium|skyscraper|building|bazaar|souk|fountain|canal|harbour|harbor|cave|arch|cemetery|resort|casino|attraction|amusement|observation|wheel|boardwalk|pier|lighthouse|promenade/i;
const NOT_A_SIGHT =
    /diocese|school|university|college|institute|arrondissement|district|department|battle|bombing|company|football club|metro|tram|railway|hospital|prison|municipality|commune|neighbourhood|neighborhood|quarter|suburb|village|cluster|society|association|ward/i;
const NOT_AN_ARTICLE_ABOUT_A_PLACE = /^(list|geography|history|economy|culture|demographics|transport|tourism|politics|climate) (of|in) /i;

interface TitleList {
    query?: { search?: { title: string }[]; geosearch?: { title: string }[] };
}

interface DetailPage {
    title: string;
    description?: string;
    thumbnail?: { source: string };
    pageviews?: Record<string, number | null>;
    coordinates?: { lat: number; lon: number }[];
    curated?: boolean;
}

interface DetailPages {
    query?: { pages?: DetailPage[] };
}

function isCityLandmark(page: DetailPage, city: { lat: number; lon: number }): boolean {
    const image = page.thumbnail?.source;
    if (!image || !page.description || /\.svg/i.test(image) || NOT_AN_ARTICLE_ABOUT_A_PLACE.test(page.title)) return false;
    if (!page.curated) return WORTH_SEEING.test(page.description) && !NOT_A_SIGHT.test(page.description);
    const spot = page.coordinates?.[0];
    return !!spot && distanceKm(city.lat, city.lon, spot.lat, spot.lon) <= CITY_RADIUS_KM;
}

function rankCityLandmarks(pages: DetailPage[], city: { lat: number; lon: number }): Landmark[] {
    const views = (page: DetailPage) => Object.values(page.pageviews ?? {}).reduce<number>((sum, day) => sum + (day ?? 0), 0);
    return pages
        .filter((page) => isCityLandmark(page, city))
        .sort((a, b) => views(b) - views(a))
        .slice(0, MAX_LANDMARKS)
        .map((page) => {
            const spot = page.coordinates?.[0];
            return {
                title: page.title,
                extract: page.description ?? '',
                thumbnail: page.thumbnail?.source ?? null,
                url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
                ...(spot ? { lat: spot.lat, lon: spot.lon } : {}),
            };
        });
}

interface Area {
    lat: number | null;
    lon: number | null;
    radiusKm: number;
    mention?: string[];
}

function mentionsCountry(page: WikipediaPage, names: string[]): boolean {
    const text = `${page.title} ${page.extract ?? ''}`;
    return names.some((name) => text.includes(name));
}

type SearchParams = Record<string, string | number>;

function textSearch(search: string): SearchParams {
    return { generator: 'search', gsrsearch: search, gsrnamespace: 0, gsrlimit: 20 };
}

function isInArea(page: WikipediaPage, area: Area): boolean {
    const spot = page.coordinates?.[0];
    if (!spot) return false;
    if (area.lat === null || area.lon === null) return true;
    return distanceKm(area.lat, area.lon, spot.lat, spot.lon) <= area.radiusKm;
}

function coordinate(value: string): number | null {
    const parsed = Number(value);
    return value && Number.isFinite(parsed) ? parsed : null;
}

@Injectable({ providedIn: 'root' })
export class CountryApiService {
    private readonly http = inject(HttpClient);
    private readonly cityCache = new Map<string, Observable<Landmark[]>>();

    getCountries(): Observable<CountryOption[]> {
        const params = new HttpParams().set('format', 'json').set('per_page', 400);
        return this.http
            .get<WorldBankResponse>('https://api.worldbank.org/v2/country', { params })
            .pipe(
                map(([, countries]) =>
                    (countries ?? [])
                        .filter((country) => country.region.id !== 'NA')
                        .map((country) => ({
                            id: country.id,
                            iso2Code: country.iso2Code,
                            name: country.name,
                            capital: country.capitalCity,
                            region: country.region.value.trim(),
                            incomeLevel: country.incomeLevel.value,
                            latitude: coordinate(country.latitude),
                            longitude: coordinate(country.longitude),
                        }))
                        .sort((a, b) => a.name.localeCompare(b.name)),
                ),
            );
    }

    getCityLandmarks(city: { name: string; lat: number; lon: number }): Observable<Landmark[]> {
        return this.cityLandmarks(city);
    }

    getLandmarks(
        country: Pick<CountryOption, 'id' | 'name' | 'latitude' | 'longitude'>,
        city?: { name: string; lat: number; lon: number } | null,
    ): Observable<Landmark[]> {
        if (city) return this.cityLandmarks(city);
        const name = CATEGORY_NAMES[country.name] ?? country.name;
        const category = `Tourist attractions in ${name}`;
        return this.firstEnough(
            [textSearch(`incategory:"${category}"`), textSearch(`deepcat:"${category}"`), textSearch(category)],
            {
                lat: country.latitude,
                lon: country.longitude,
                radiusKm: WIDE_RADIUS_KM[country.id] ?? DEFAULT_RADIUS_KM,
                mention: [...new Set([country.name, name.replace(/^the /, '').replace(/ \(.*\)$/, '')])],
            },
        );
    }

    private cityLandmarks(city: { name: string; lat: number; lon: number }): Observable<Landmark[]> {
        const key = `${city.name}|${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
        let result = this.cityCache.get(key);
        if (!result) {
            result = this.fetchCity(city).pipe(shareReplay({ bufferSize: 1, refCount: false }));
            this.cityCache.set(key, result);
        }
        return result;
    }

    private fetchCity(city: { name: string; lat: number; lon: number }): Observable<Landmark[]> {
        const base = { format: 'json', origin: '*', formatversion: 2, action: 'query' };
        const curated$ = this.http
            .get<TitleList>(WIKI_API, {
                params: { ...base, list: 'search', srsearch: `incategory:"Tourist attractions in ${city.name}"`, srnamespace: 0, srlimit: 30 },
            })
            .pipe(map((answer) => (answer.query?.search ?? []).map((hit) => hit.title)));
        const nearby$ = this.http
            .get<TitleList>(WIKI_API, {
                params: { ...base, list: 'geosearch', gscoord: `${city.lat}|${city.lon}`, gsradius: NEARBY_METERS, gslimit: NEARBY_CANDIDATES },
            })
            .pipe(map((answer) => (answer.query?.geosearch ?? []).map((hit) => hit.title)));

        return forkJoin({ curated: curated$, nearby: nearby$ }).pipe(
            switchMap(({ curated, nearby }) => {
                const titles = [...new Set([...curated, ...nearby])];
                if (!titles.length) return of([] as DetailPage[]);
                const batches: string[][] = [];
                for (let i = 0; i < titles.length; i += BATCH) batches.push(titles.slice(i, i + BATCH));
                return forkJoin(
                    batches.map((batch) =>
                        this.http
                            .get<DetailPages>(WIKI_API, {
                                params: {
                                    ...base,
                                    prop: 'pageimages|description|pageviews|coordinates',
                                    piprop: 'thumbnail',
                                    pithumbsize: 480,
                                    pilimit: BATCH,
                                    pvipdays: 30,
                                    colimit: BATCH,
                                    coprimary: 'primary',
                                    titles: batch.join('|'),
                                },
                            })
                            .pipe(map((answer) => answer.query?.pages ?? [])),
                    ),
                ).pipe(map((groups) => groups.flat().map((page) => ({ ...page, curated: curated.includes(page.title) }))));
            }),
            map((pages) => rankCityLandmarks(pages, city)),
        );
    }

    private firstEnough(searches: SearchParams[], area: Area): Observable<Landmark[]> {
        const [search, ...rest] = searches;
        return this.searchLandmarks(search, area).pipe(
            switchMap((found) => {
                if (found.length >= ENOUGH_LANDMARKS || !rest.length) return of(found);
                return this.firstEnough(rest, area).pipe(map((more) => (more.length > found.length ? more : found)));
            }),
        );
    }

    private searchLandmarks(search: SearchParams, area: Area): Observable<Landmark[]> {
        const params = new HttpParams({ fromObject: search })
            .set('action', 'query')
            .set('format', 'json')
            .set('origin', '*')
            .set('prop', 'pageimages|extracts|info|coordinates')
            .set('inprop', 'url')
            .set('exintro', 1)
            .set('explaintext', 1)
            .set('exsentences', 2)
            .set('exlimit', 20)
            .set('colimit', 50)
            .set('coprimary', 'primary')
            .set('pithumbsize', 480);

        return this.http.get<WikipediaResponse>('https://en.wikipedia.org/w/api.php', { params }).pipe(
            map((response) => {
                const inArea = Object.values(response.query?.pages ?? {}).filter((page) => isInArea(page, area));
                const named = area.mention ? inArea.filter((page) => mentionsCountry(page, area.mention!)) : inArea;
                return (named.length >= ENOUGH_LANDMARKS ? named : inArea)
                    .sort((a, b) => (a.index ?? 999) - (b.index ?? 999))
                    .slice(0, MAX_LANDMARKS)
                    .map((page) => ({
                        title: page.title,
                        extract: page.extract ?? '',
                        thumbnail: page.thumbnail?.source ?? null,
                        url: page.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
                    }));
            }),
        );
    }
}
