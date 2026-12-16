import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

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
}

interface WikipediaResponse {
    query?: { pages?: Record<string, WikipediaPage> };
}

function coordinate(value: string): number | null {
    const parsed = Number(value);
    return value && Number.isFinite(parsed) ? parsed : null;
}

@Injectable({ providedIn: 'root' })
export class CountryApiService {
    private readonly http = inject(HttpClient);

    /**
     * World Bank's country endpoint also contains regional/income aggregates.
     * Their region id is "NA", so filtering those leaves selectable countries.
     */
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

    /** Wikipedia search is a free, keyless source of landmark summaries/photos. */
    getLandmarks(country: string): Observable<Landmark[]> {
        const params = new HttpParams()
            .set('action', 'query')
            .set('format', 'json')
            .set('origin', '*')
            .set('generator', 'search')
            .set('gsrsearch', `landmarks in ${country}`)
            .set('gsrnamespace', 0)
            .set('gsrlimit', 9)
            .set('prop', 'pageimages|extracts|info')
            .set('inprop', 'url')
            .set('exintro', 1)
            .set('explaintext', 1)
            .set('exsentences', 2)
            .set('pithumbsize', 480);

        return this.http.get<WikipediaResponse>('https://en.wikipedia.org/w/api.php', { params }).pipe(
            map((response) =>
                Object.values(response.query?.pages ?? {})
                    .sort((a, b) => (a.index ?? 999) - (b.index ?? 999))
                    .map((page) => ({
                        title: page.title,
                        extract: page.extract ?? '',
                        thumbnail: page.thumbnail?.source ?? null,
                        url: page.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
                    })),
            ),
        );
    }
}
