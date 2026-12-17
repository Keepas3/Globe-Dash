import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CountryApiService, Landmark } from './country_api_service';

const USA = { id: 'USA', name: 'United States', latitude: 38.89, longitude: -77.03 };
const KOREA = { id: 'KOR', name: 'Korea, Rep.', latitude: 37.56, longitude: 126.98 };
const NOWHERE = { id: 'ZZZ', name: 'Nowhere', latitude: null, longitude: null };

type Page = { title: string; index: number; lat?: number; lon?: number; extract?: string };

function body(pages: Page[]) {
  const result: Record<string, object> = {};
  pages.forEach((page, i) => {
    result[String(i + 1)] = {
      title: page.title,
      index: page.index,
      extract: page.extract ?? `About ${page.title}`,
      thumbnail: { source: `https://img/${page.title}.jpg` },
      coordinates: page.lat === undefined ? undefined : [{ lat: page.lat, lon: page.lon }],
    };
  });
  return { query: { pages: result } };
}

const SWISS_ALPS = { title: 'Swiss Alps', index: 3, lat: 46.8, lon: 8.2 };
const LIBERTY = { title: 'Statue of Liberty', index: 1, lat: 40.69, lon: -74.04 };
const RUSHMORE = { title: 'Mount Rushmore', index: 2, lat: 43.88, lon: -103.46 };
const ADVENTURE = { title: 'Go Ape', index: 4 };
const MORE_US: Page[] = [
  { title: 'Central Park', index: 5, lat: 40.78, lon: -73.97 },
  { title: 'Space Needle', index: 6, lat: 47.62, lon: -122.35 },
];

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { service: TestBed.inject(CountryApiService), http: TestBed.inject(HttpTestingController) };
}

function ask(country: Parameters<CountryApiService['getLandmarks']>[0], answers: Page[][], city?: { name: string; lat: number; lon: number }) {
  const { service, http } = setup();
  let found: Landmark[] = [];
  const searches: string[] = [];
  service.getLandmarks(country, city).subscribe((landmarks) => (found = landmarks));
  for (const pages of answers) {
    const request = http.expectOne((r) => r.url.includes('wikipedia'));
    searches.push(request.request.params.get('gsrsearch') ?? `near ${request.request.params.get('ggscoord')}`);
    request.flush(body(pages));
  }
  http.verify();
  return { found, searches };
}

describe('CountryApiService.getLandmarks', () => {
  it('drops a Swiss landmark found for the United States and any page without coordinates', () => {
    const { found } = ask(USA, [[LIBERTY, RUSHMORE, SWISS_ALPS, ADVENTURE, ...MORE_US]]);
    expect(found.map((l) => l.title)).toEqual(['Statue of Liberty', 'Mount Rushmore', 'Central Park', 'Space Needle']);
  });

  it('keeps the search order and the picture and summary of each page', () => {
    const { found } = ask(USA, [[MORE_US[0], LIBERTY, RUSHMORE, MORE_US[1]]]);
    expect(found[0]).toEqual({
      title: 'Statue of Liberty',
      extract: 'About Statue of Liberty',
      thumbnail: 'https://img/Statue of Liberty.jpg',
      url: 'https://en.wikipedia.org/wiki/Statue%20of%20Liberty',
    });
    expect(found.map((l) => l.title)).toEqual(['Statue of Liberty', 'Mount Rushmore', 'Central Park', 'Space Needle']);
  });

  it('asks for an exact category first, using the Wikipedia name of the country', () => {
    const { searches } = ask(USA, [[LIBERTY, RUSHMORE, ...MORE_US]]);
    expect(searches).toEqual(['incategory:"Tourist attractions in the United States"']);
  });

  it('tries the deep category and then plain text when too few places are in the country', () => {
    const { found, searches } = ask(KOREA, [
      [SWISS_ALPS],
      [{ title: 'Film', index: 1 }],
      [{ title: 'Lotte World', index: 1, lat: 37.51, lon: 127.1 }, { title: 'Biryong Falls', index: 2, lat: 38.1, lon: 128.4 }],
    ]);
    expect(searches).toEqual([
      'incategory:"Tourist attractions in South Korea"',
      'deepcat:"Tourist attractions in South Korea"',
      'Tourist attractions in South Korea',
    ]);
    expect(found.map((l) => l.title)).toEqual(['Lotte World', 'Biryong Falls']);
  });

  it('stops searching as soon as one search finds enough', () => {
    const { searches } = ask(USA, [[LIBERTY, RUSHMORE, ...MORE_US]]);
    expect(searches).toHaveLength(1);
  });

  it('returns an empty list when nothing is inside the country', () => {
    const { found } = ask(KOREA, [[SWISS_ALPS], [], []]);
    expect(found).toEqual([]);
  });

  it('keeps every page with coordinates when the country has no coordinates', () => {
    const { found } = ask(NOWHERE, [[LIBERTY, SWISS_ALPS, ADVENTURE, ...MORE_US]]);
    expect(found.map((l) => l.title)).toEqual(['Statue of Liberty', 'Swiss Alps', 'Central Park', 'Space Needle']);
  });

  it('shows at most nine places', () => {
    const many = Array.from({ length: 15 }, (_, i): Page => ({ title: `Place ${i}`, index: i + 1, lat: 40 + i / 10, lon: -75 }));
    const { found } = ask(USA, [many]);
    expect(found).toHaveLength(9);
  });

  describe('when a neighbouring country is close enough to pass the distance check', () => {
    const FRANCE = { id: 'FRA', name: 'France', latitude: 48.85, longitude: 2.35 };
    const inFrance = (title: string, index: number, lat: number, lon: number): Page => ({ title, index, lat, lon, extract: `${title} is in France.` });
    const GENEVA: Page = { title: 'Geneva', index: 2, lat: 46.2, lon: 6.14, extract: 'Geneva is a city in Switzerland.' };

    it('keeps only pages that mention the country once enough of them do', () => {
      const pages = [inFrance('Eiffel Tower', 1, 48.86, 2.29), GENEVA, inFrance('Nice', 3, 43.7, 7.26), inFrance('Lyon', 4, 45.76, 4.84), inFrance('Louvre', 5, 48.86, 2.34), inFrance('Mont Saint-Michel', 6, 48.64, -1.51)];
      const { found } = ask(FRANCE, [pages]);
      expect(found.map((l) => l.title)).toEqual(['Eiffel Tower', 'Nice', 'Lyon', 'Louvre', 'Mont Saint-Michel']);
    });

    it('keeps the nearby pages that do not mention it when too few do', () => {
      const { found } = ask(FRANCE, [[inFrance('Eiffel Tower', 1, 48.86, 2.29), GENEVA], [], []]);
      expect(found.map((l) => l.title)).toEqual(['Eiffel Tower', 'Geneva']);
    });
  });

  describe('for one city', () => {
    const PARIS = { name: 'Paris', lat: 48.87, lon: 2.33 };

    interface Detail {
      title: string;
      description?: string;
      image?: string | null;
      views?: number;
      lat?: number;
      lon?: number;
    }

    function detail(d: Detail) {
      return {
        title: d.title,
        description: d.description,
        thumbnail: d.image === null ? undefined : { source: d.image ?? `https://img/${d.title}.jpg` },
        pageviews: { '2026-12-01': d.views ?? 0 },
        coordinates: d.lat === undefined ? undefined : [{ lat: d.lat, lon: d.lon }],
      };
    }

    function askCity(city: { name: string; lat: number; lon: number }, curated: string[], nearby: string[], details: Detail[]) {
      const { service, http } = setup();
      let found: Landmark[] = [];
      service.getLandmarks(USA, city).subscribe((landmarks) => (found = landmarks));
      const search = http.expectOne((r) => r.params.get('list') === 'search');
      const geo = http.expectOne((r) => r.params.get('list') === 'geosearch');
      const asked = { search: search.request.params.get('srsearch'), near: geo.request.params.get('gscoord'), radius: geo.request.params.get('gsradius') };
      search.flush({ query: { search: curated.map((title) => ({ title })) } });
      geo.flush({ query: { geosearch: nearby.map((title) => ({ title })) } });
      const titles: string[] = [];
      const detailRequests = http.match((r) => r.params.has('titles'));
      for (const request of detailRequests) {
        titles.push(...request.request.params.get('titles')!.split('|'));
        request.flush({ query: { pages: details.filter((d) => request.request.params.get('titles')!.split('|').includes(d.title)).map(detail) } });
      }
      http.verify();
      return { found, asked, titles };
    }

    it('asks for the category of the city and for the places around its coordinates', () => {
      const { asked, titles } = askCity(PARIS, ['Eiffel Tower'], ['Palais Garnier', 'Eiffel Tower'], []);
      expect(asked).toEqual({ search: 'incategory:"Tourist attractions in Paris"', near: '48.87|2.33', radius: '10000' });
      expect(titles).toEqual(['Eiffel Tower', 'Palais Garnier']);
    });

    it('ranks by page views so a famous place from the category comes before a nearby one', () => {
      const { found } = askCity(
        PARIS,
        ['Eiffel Tower'],
        ['Place Vendôme'],
        [
          { title: 'Place Vendôme', description: 'Square in Paris', views: 4000 },
          { title: 'Eiffel Tower', description: 'Wrought-iron lattice tower in Paris', views: 90000, lat: 48.86, lon: 2.29 },
        ],
      );
      expect(found.map((l) => l.title)).toEqual(['Eiffel Tower', 'Place Vendôme']);
      expect(found[0]).toEqual({
        title: 'Eiffel Tower',
        extract: 'Wrought-iron lattice tower in Paris',
        thumbnail: 'https://img/Eiffel Tower.jpg',
        url: 'https://en.wikipedia.org/wiki/Eiffel_Tower',
        lat: 48.86,
        lon: 2.29,
      });
    });

    it('keeps the position of each place so it can be put on a map', () => {
      const { found } = askCity(PARIS, [], ['Louvre'], [
        { title: 'Louvre', description: 'Art museum in Paris', views: 9, lat: 48.86, lon: 2.34 },
      ]);
      expect(found[0]).toMatchObject({ title: 'Louvre', lat: 48.86, lon: 2.34 });
    });

    it('can be asked for by the city alone', () => {
      const { service, http } = setup();
      let found: Landmark[] = [];
      service.getCityLandmarks(PARIS).subscribe((landmarks) => (found = landmarks));
      http.expectOne((r) => r.params.get('list') === 'search').flush({ query: { search: [] } });
      http.expectOne((r) => r.params.get('list') === 'geosearch').flush({ query: { geosearch: [] } });
      expect(found).toEqual([]);
    });

    it('drops pages without a picture, a description, or with a vector drawing', () => {
      const { found } = askCity(PARIS, [], ['A', 'B', 'C', 'D'], [
        { title: 'A', description: 'Museum in Paris', image: null },
        { title: 'B', image: 'https://img/b.jpg' },
        { title: 'C', description: 'Museum in Paris', image: 'https://img/c.svg' },
        { title: 'D', description: 'Museum in Paris' },
      ]);
      expect(found.map((l) => l.title)).toEqual(['D']);
    });

    it('keeps nearby places that sound like sights and drops schools, clubs and overview articles', () => {
      const { found } = askCity(PARIS, [], ['Louvre', 'Lycée Henri-IV', 'Paris Saint-Germain', 'Geography of Paris', 'Bellagio', 'Some Street Shop'], [
        { title: 'Louvre', description: 'Art museum in Paris', views: 5 },
        { title: 'Lycée Henri-IV', description: 'School and park in Paris', views: 9 },
        { title: 'Paris Saint-Germain', description: 'Football club', views: 9 },
        { title: 'Geography of Paris', description: 'Island in Europe', views: 9 },
        { title: 'Bellagio', description: 'Casino resort in Paradise, Nevada', views: 7 },
        { title: 'Some Street Shop', description: 'Shop', views: 9 },
      ]);
      expect(found.map((l) => l.title)).toEqual(['Bellagio', 'Louvre']);
    });

    it('trusts the category, even without a sight word, but only within 60 km of the city', () => {
      const { found } = askCity(PARIS, ['Père Lachaise', 'Swiss Chalet', 'No Location'], [], [
        { title: 'Père Lachaise', description: 'Famous graveyard', views: 5, lat: 48.86, lon: 2.39 },
        { title: 'Swiss Chalet', description: 'Famous graveyard', views: 9, lat: 46.8, lon: 8.2 },
        { title: 'No Location', description: 'Famous graveyard', views: 9 },
      ]);
      expect(found.map((l) => l.title)).toEqual(['Père Lachaise']);
    });

    it('shows at most nine places', () => {
      const names = Array.from({ length: 14 }, (_, i) => `Park ${i}`);
      const { found } = askCity(PARIS, [], names, names.map((title, i) => ({ title, description: 'Park in Paris', views: i })));
      expect(found).toHaveLength(9);
      expect(found[0].title).toBe('Park 13');
    });

    it('fetches the details of many places in batches of 50', () => {
      const names = Array.from({ length: 120 }, (_, i) => `Park ${i}`);
      const { service, http } = setup();
      service.getLandmarks(USA, PARIS).subscribe();
      http.expectOne((r) => r.params.get('list') === 'search').flush({ query: { search: [] } });
      http.expectOne((r) => r.params.get('list') === 'geosearch').flush({ query: { geosearch: names.map((title) => ({ title })) } });
      const batches = http.match((r) => r.params.has('titles'));
      expect(batches.map((b) => b.request.params.get('titles')!.split('|').length)).toEqual([50, 50, 20]);
      batches.forEach((b) => b.flush({ query: { pages: [] } }));
    });

    it('gives an empty list when nothing is found, without asking for details', () => {
      const { found, titles } = askCity(PARIS, [], [], []);
      expect(found).toEqual([]);
      expect(titles).toEqual([]);
    });

    it('asks Wikipedia once for the same city', () => {
      const { service, http } = setup();
      service.getLandmarks(USA, PARIS).subscribe();
      service.getLandmarks(USA, PARIS).subscribe();
      http.expectOne((r) => r.params.get('list') === 'search').flush({ query: { search: [] } });
      http.expectOne((r) => r.params.get('list') === 'geosearch').flush({ query: { geosearch: [] } });
      http.verify();
    });
  });

  it('allows coast to coast in a very large country', () => {
    const { found } = ask(USA, [[MORE_US[1], LIBERTY], [], []]);
    expect(found.map((l) => l.title)).toEqual(['Statue of Liberty', 'Space Needle']);
  });

  it('drops a distant place in a small country', () => {
    const spain = { id: 'ESP', name: 'Spain', latitude: 40.4, longitude: -3.7 };
    const palace = { title: 'Royal Palace', index: 2, lat: 40.42, lon: -3.71 };
    const { found } = ask(spain, [[LIBERTY, palace], [], []]);
    expect(found.map((l) => l.title)).toEqual(['Royal Palace']);
  });
});
