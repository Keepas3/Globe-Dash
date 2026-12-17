import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CountryFacts, CountryFactsService } from './country_facts';
import { WorldDataService } from './world_service';

const COUNTRIES = [
  { id: 'FRA', iso2Code: 'FR', name: 'France', capitalCity: 'Paris', region: { id: 'ECS', value: 'Europe & Central Asia ' }, incomeLevel: { value: 'High income' }, latitude: '48.8', longitude: '2.3' },
  { id: 'TUV', iso2Code: 'TV', name: 'Tuvalu', capitalCity: 'Funafuti', region: { id: 'EAS', value: 'East Asia & Pacific' }, incomeLevel: { value: 'Upper middle income' }, latitude: '-8.5', longitude: '179.2' },
  { id: 'WLD', iso2Code: '1W', name: 'World', capitalCity: '', region: { id: 'NA', value: 'Aggregates' }, incomeLevel: { value: 'Aggregates' }, latitude: '', longitude: '' },
];

function row(iso: string, date: string, value: number | null) {
  return { countryiso3code: iso, date, value };
}

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  TestBed.inject(WorldDataService).countries.set({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: null as never, properties: { NAME: 'France', ISO_A3_EH: 'FRA' } },
      { type: 'Feature', geometry: null as never, properties: { NAME: 'Tuvalu', ISO_A3_EH: 'TUV' } },
      { type: 'Feature', geometry: null as never, properties: { NAME: 'Somewhere', ISO_A3_EH: '-99' } },
    ],
  });
  return { service: TestBed.inject(CountryFactsService), http: TestBed.inject(HttpTestingController) };
}

function answer(http: HttpTestingController) {
  http.expectOne((r) => r.url.endsWith('/v2/country')).flush([{}, COUNTRIES]);
  const asks: Record<string, string> = {};
  for (const code of ['SP.POP.TOTL', 'NY.GDP.PCAP.CD', 'SP.DYN.LE00.IN']) {
    const request = http.expectOne((r) => r.url.endsWith(`/indicator/${code}`));
    asks[code] = `${request.request.params.get('mrnev')}`;
    const rows: Record<string, ReturnType<typeof row>[]> = {
      'SP.POP.TOTL': [row('FRA', '2025', 68000000), row('TUV', '2025', 11000)],
      'NY.GDP.PCAP.CD': [row('FRA', '2024', 46000.4), row('TUV', '2024', null)],
      'SP.DYN.LE00.IN': [row('FRA', '2023', 82.46)],
    };
    request.flush([{}, rows[code]]);
  }
  return asks;
}

describe('CountryFactsService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('combines the country list with the latest value of each indicator', () => {
    const { service, http } = setup();
    let facts: CountryFacts | null = null;
    service.factsOf('France').subscribe((f) => (facts = f));
    const asks = answer(http);
    expect(asks).toEqual({ 'SP.POP.TOTL': '1', 'NY.GDP.PCAP.CD': '1', 'SP.DYN.LE00.IN': '1' });
    expect(facts).toEqual({
      name: 'France',
      region: 'Europe & Central Asia',
      income: 'High income',
      population: { value: 68000000, year: '2025' },
      gdpPerPerson: { value: 46000.4, year: '2024' },
      lifeExpectancy: { value: 82.46, year: '2023' },
    });
  });

  it('leaves out a figure the World Bank has no value for', () => {
    const { service, http } = setup();
    let facts: CountryFacts | null = null;
    service.factsOf('Tuvalu').subscribe((f) => (facts = f));
    answer(http);
    expect(facts!.population).toEqual({ value: 11000, year: '2025' });
    expect(facts!.gdpPerPerson).toBeNull();
    expect(facts!.lifeExpectancy).toBeNull();
  });

  it('gives null for a country that is not in the data or has no code', () => {
    const { service, http } = setup();
    const found: (CountryFacts | null | string)[] = [];
    service.factsOf('Somewhere').subscribe((f) => found.push(f));
    service.factsOf('Atlantis').subscribe((f) => found.push(f));
    answer(http);
    expect(found).toEqual([null, null]);
  });

  it('asks the World Bank only once however many countries are looked up', () => {
    const { service, http } = setup();
    service.factsOf('France').subscribe();
    service.factsOf('Tuvalu').subscribe();
    answer(http);
    service.factsOf('France').subscribe();
    http.expectNone((r) => r.url.includes('worldbank'));
  });

  it('reports a failure and tries again on the next ask', () => {
    const { service, http } = setup();
    let error: unknown = null;
    service.factsOf('France').subscribe({ error: (e) => (error = e) });
    http.expectOne((r) => r.url.endsWith('/v2/country')).error(new ProgressEvent('error'));
    http.match((r) => r.url.includes('/indicator/'));
    expect(error).not.toBeNull();
    service.factsOf('France').subscribe();
    answer(http);
  });
});
