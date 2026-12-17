import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, shareReplay } from 'rxjs';
import { CountryApiService } from './country_api_service';
import { WorldDataService } from './world_service';

export interface Measure {
  value: number;
  year: string;
}

export interface CountryFacts {
  name: string;
  region: string;
  income: string;
  population: Measure | null;
  gdpPerPerson: Measure | null;
  lifeExpectancy: Measure | null;
}

interface IndicatorRow {
  countryiso3code: string;
  date: string;
  value: number | null;
}

type Latest = Map<string, Measure>;

interface Table {
  countries: Map<string, { name: string; region: string; income: string }>;
  population: Latest;
  gdpPerPerson: Latest;
  lifeExpectancy: Latest;
}

@Injectable({ providedIn: 'root' })
export class CountryFactsService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(CountryApiService);
  private readonly world = inject(WorldDataService);

  private readonly table = forkJoin({
    countries: this.api.getCountries(),
    population: this.latest('SP.POP.TOTL'),
    gdpPerPerson: this.latest('NY.GDP.PCAP.CD'),
    lifeExpectancy: this.latest('SP.DYN.LE00.IN'),
  }).pipe(
    map((all): Table => ({
      ...all,
      countries: new Map(all.countries.map((c) => [c.id, { name: c.name, region: c.region, income: c.incomeLevel }])),
    })),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  factsOf(countryName: string): Observable<CountryFacts | null> {
    const iso3 = this.isoOf(countryName);
    return this.table.pipe(
      map((table) => {
        const country = iso3 ? table.countries.get(iso3) : undefined;
        if (!iso3 || !country) return null;
        return {
          name: country.name,
          region: country.region,
          income: country.income,
          population: table.population.get(iso3) ?? null,
          gdpPerPerson: table.gdpPerPerson.get(iso3) ?? null,
          lifeExpectancy: table.lifeExpectancy.get(iso3) ?? null,
        };
      }),
    );
  }

  private isoOf(countryName: string): string | null {
    const feature = this.world.countries()?.features.find((f) => f.properties?.['NAME'] === countryName);
    const code = feature?.properties?.['ISO_A3_EH'] as string | undefined;
    return code && code !== '-99' ? code : null;
  }

  private latest(indicator: string): Observable<Latest> {
    const params = new HttpParams().set('format', 'json').set('mrnev', 1).set('per_page', 400);
    return this.http
      .get<[unknown, IndicatorRow[] | null]>(`https://api.worldbank.org/v2/country/all/indicator/${indicator}`, { params })
      .pipe(
        map(([, rows]) => {
          const latest: Latest = new Map();
          for (const row of rows ?? []) {
            if (row.value !== null) latest.set(row.countryiso3code, { value: row.value, year: row.date });
          }
          return latest;
        }),
      );
  }
}
