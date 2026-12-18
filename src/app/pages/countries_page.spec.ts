import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Country, CountryService } from '../core/country_service';
import { LoadStatus } from '../core/tracker';
import { TripService } from '../core/trip_service';
import { CountriesPage } from './countries_page';

const COUNTRIES: Country[] = [
  { name: 'Curaçao', lat: 12.1, lon: -68.9, continent: 'North America', population: 157538 },
  { name: 'France', lat: 48.87, lon: 2.33, continent: 'Europe', population: 67000000 },
  { name: 'Japan', lat: 35.69, lon: 139.75, continent: 'Asia', population: 126000000 },
  { name: 'Malta', lat: 35.9, lon: 14.51, continent: 'Europe', population: 514564 },
  { name: 'Niue', lat: -19.06, lon: -169.92, continent: 'Oceania', population: null },
];

async function show(status: LoadStatus = 'ok') {
  const service = { countries: signal(COUNTRIES), status: signal<LoadStatus>(status), loads: 0, load() { this.loads++; } };
  await TestBed.configureTestingModule({
    imports: [CountriesPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: CountryService, useValue: service }],
  }).compileComponents();
  const fixture = TestBed.createComponent(CountriesPage);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const visited: string[] = [];
  TestBed.inject(Router).navigateByUrl = (async (url: string) => {
    visited.push(url);
    return true;
  }) as never;
  const names = () => [...el.querySelectorAll('tr.row .country-name')].map((n) => n.textContent);
  const change = async (selector: string, value: string, event: 'input' | 'change') => {
    const field = el.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event(event, { bubbles: true }));
    await fixture.whenStable();
  };
  const sortOn = async (label: string) => {
    [...el.querySelectorAll<HTMLButtonElement>('button.sort')].find((b) => b.textContent?.includes(label))!.click();
    await fixture.whenStable();
  };
  const openRow = async (name: string) => {
    [...el.querySelectorAll<HTMLElement>('tr.row')].find((row) => row.textContent?.includes(name))!.click();
    await fixture.whenStable();
  };
  const cityNames = () => [...el.querySelectorAll('.city .city-name')].map((n) => n.textContent?.replace(/\s+/g, ' ').trim());
  return { fixture, el, service, visited, names, change, sortOn, openRow, cityNames };
}

describe('CountriesPage', () => {
  it('asks for the countries to load and lists every one by name', async () => {
    const { service, names, el } = await show();
    expect(service.loads).toBe(1);
    expect(names()).toEqual(['Curaçao', 'France', 'Japan', 'Malta', 'Niue']);
    expect(el.querySelector('.count')?.textContent).toContain('Showing 5 of 5 countries');
  });

  it('numbers the rows and shows population and continent, or n/a when unknown', async () => {
    const { el } = await show();
    const rows = el.querySelectorAll('tr.row');
    expect(rows[1].querySelector('.num')?.textContent).toBe('2');
    expect(rows[1].querySelector('.pop')?.textContent).toBe('67,000,000');
    expect(rows[1].querySelector('.region')?.textContent).toBe('Europe');
    expect(rows[4].querySelector('.pop')?.textContent).toBe('n/a');
  });

  it('searches by name without caring about capitals or accents', async () => {
    const { names, change, el } = await show();
    await change('input[type="search"]', 'CURACAO', 'input');
    expect(names()).toEqual(['Curaçao']);
    await change('input[type="search"]', 'ma', 'input');
    expect(names()).toEqual(['Malta']);
    expect(el.querySelector('.count')?.textContent).toContain('Showing 1 of 5 countries');
  });

  it('filters by continent', async () => {
    const { names, change, el } = await show();
    const options = [...el.querySelectorAll('select option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['All continents', 'Asia', 'Europe', 'North America', 'Oceania']);
    await change('select', 'Europe', 'change');
    expect(names()).toEqual(['France', 'Malta']);
    await change('select', '', 'change');
    expect(names()).toHaveLength(5);
  });

  it('says so when nothing matches', async () => {
    const { names, change, el } = await show();
    await change('input[type="search"]', 'zzz', 'input');
    expect(names()).toEqual([]);
    expect(el.querySelector('.empty')?.textContent).toContain('No countries match');
  });

  it('sorts by name and flips the order when the header is pressed again', async () => {
    const { names, sortOn, el } = await show();
    expect(el.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Country');
    await sortOn('Country');
    expect(names()).toEqual(['Niue', 'Malta', 'Japan', 'France', 'Curaçao']);
    expect(el.querySelector('th[aria-sort="descending"]')?.textContent).toContain('Country');
  });

  it('sorts by population with the largest first and unknown ones last', async () => {
    const { names, sortOn } = await show();
    await sortOn('Population');
    expect(names()).toEqual(['Japan', 'France', 'Malta', 'Curaçao', 'Niue']);
    await sortOn('Population');
    expect(names()).toEqual(['Curaçao', 'Malta', 'France', 'Japan', 'Niue']);
  });

  it('sorts by continent and then by name', async () => {
    const { names, sortOn } = await show();
    await sortOn('Continent');
    expect(names()).toEqual(['Japan', 'France', 'Malta', 'Curaçao', 'Niue']);
  });

  const letterButton = (el: HTMLElement, label: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('.letter')].find((b) => b.textContent?.trim() === label)!;

  it('offers All and every letter, enabling only the ones that have a country', async () => {
    const { el } = await show();
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('.letter')];
    expect(buttons).toHaveLength(27);
    expect(buttons.filter((b) => !b.disabled).map((b) => b.textContent?.trim())).toEqual(['All', 'C', 'F', 'J', 'M', 'N']);
    expect(letterButton(el, 'All').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows only the countries that start with the chosen letter, until it is pressed again', async () => {
    const { el, names, fixture } = await show();
    letterButton(el, 'M').click();
    await fixture.whenStable();
    expect(names()).toEqual(['Malta']);
    expect(el.querySelector('.count')?.textContent).toContain('Showing 1 of 5 countries');
    expect(letterButton(el, 'M').getAttribute('aria-pressed')).toBe('true');
    letterButton(el, 'M').click();
    await fixture.whenStable();
    expect(names()).toHaveLength(5);
  });

  it('switches letters and goes back to every country with All', async () => {
    const { el, names, fixture } = await show();
    letterButton(el, 'F').click();
    await fixture.whenStable();
    letterButton(el, 'J').click();
    await fixture.whenStable();
    expect(names()).toEqual(['Japan']);
    letterButton(el, 'All').click();
    await fixture.whenStable();
    expect(names()).toHaveLength(5);
  });

  it('works together with the search, and the chosen letter can still be switched off', async () => {
    const { el, names, change, fixture } = await show();
    letterButton(el, 'F').click();
    await fixture.whenStable();
    await change('input[type="search"]', 'jap', 'input');
    expect(names()).toEqual([]);
    expect(el.querySelector('.empty')?.textContent).toContain('All letters');
    expect(letterButton(el, 'F').disabled).toBe(false);
    letterButton(el, 'F').click();
    await fixture.whenStable();
    expect(names()).toEqual(['Japan']);
  });

  it('keeps the letters when sorted by something else', async () => {
    const { el, names, sortOn, fixture } = await show();
    letterButton(el, 'M').click();
    await fixture.whenStable();
    await sortOn('Population');
    expect(el.querySelector('.letters')).not.toBeNull();
    expect(names()).toEqual(['Malta']);
  });

  it('opens a country to list its cities, capital first', async () => {
    const { el, openRow, cityNames } = await show();
    expect(el.querySelector('.cities')).toBeNull();
    await openRow('France');
    expect(el.querySelector('.link[aria-expanded="true"]')?.textContent).toContain('France');
    expect(cityNames()[0]).toBe('Paris Capital');
    expect(cityNames()).toContain('Lyon');
    expect(el.querySelector('.city')?.textContent).toContain('9,904,000 people');
  });

  describe('with a signed in user', () => {
    const place = (name: string, country: string) => ({ name, country, lat: 1, lon: 2, population: null, capital: false });

    beforeEach(() => localStorage.setItem('user', 'user'));
    afterEach(() => localStorage.clear());

    it('adds a favorite city beyond the ones we list, marked with a star', async () => {
      localStorage.setItem('favorite-places:user', JSON.stringify([place('Honolulu', 'Japan')]));
      const { el, openRow, cityNames } = await show();
      await openRow('Japan');
      const names = cityNames();
      expect(names.length).toBeGreaterThan(10);
      expect(names.at(-1)).toBe('Honolulu ★');
      const honolulu = [...el.querySelectorAll('.city')].find((c) => c.textContent?.includes('Honolulu'))!;
      expect(honolulu.querySelector('.fav')).not.toBeNull();
      expect(el.querySelectorAll('.fav')).toHaveLength(1);
    });

    it('adds a searched city that was saved, without a star', async () => {
      localStorage.setItem('saved-places:user', JSON.stringify([place('Venezia', 'France')]));
      const { el, openRow, cityNames } = await show();
      await openRow('France');
      expect(cityNames()).toContain('Venezia');
      expect(el.querySelector('.fav')).toBeNull();
    });

    it('lists a city once even if it is favorited, saved and already listed', async () => {
      const lyon = place('Lyon', 'France');
      localStorage.setItem('favorite-places:user', JSON.stringify([lyon]));
      localStorage.setItem('saved-places:user', JSON.stringify([lyon]));
      const { el, openRow, cityNames } = await show();
      await openRow('France');
      expect(cityNames().filter((n) => n?.startsWith('Lyon'))).toHaveLength(1);
      expect(el.querySelectorAll('.fav')).toHaveLength(1);
    });

    it('keeps another country\'s favorites out', async () => {
      localStorage.setItem('favorite-places:user', JSON.stringify([place('Honolulu', 'Japan')]));
      const { openRow, cityNames } = await show();
      await openRow('Malta');
      expect(cityNames()).toEqual(['Valletta Capital']);
    });
  });

  it('shows no extra cities when logged out', async () => {
    const { openRow, cityNames } = await show();
    await openRow('Malta');
    expect(cityNames()).toEqual(['Valletta Capital']);
  });

  it('shows the capital point for a country with no city list', async () => {
    const { openRow, cityNames } = await show();
    await openRow('Niue');
    expect(cityNames()).toEqual(['Niue Capital']);
  });

  it('keeps only one country open and closes it when pressed again', async () => {
    const { el, openRow, cityNames } = await show();
    await openRow('France');
    await openRow('Malta');
    expect(el.querySelectorAll('.cities')).toHaveLength(1);
    expect(cityNames()).toEqual(['Valletta Capital']);
    await openRow('Malta');
    expect(el.querySelector('.cities')).toBeNull();
  });

  it('opens the country when its name button is pressed', async () => {
    const { el, fixture } = await show();
    el.querySelectorAll<HTMLButtonElement>('tr.row .link')[2].click();
    await fixture.whenStable();
    expect(el.querySelectorAll('.cities')).toHaveLength(1);
    expect(el.querySelector('.cities')?.getAttribute('aria-label')).toBe('Cities in Japan');
  });

  it('opens the chosen city on the map', async () => {
    const { el, fixture, openRow, visited } = await show();
    const trip = TestBed.inject(TripService);
    await openRow('France');
    [...el.querySelectorAll<HTMLButtonElement>('.city')].find((b) => b.textContent?.includes('Lyon'))!.click();
    await fixture.whenStable();
    expect(trip.destination()).toBe('France');
    expect(trip.city()?.name).toBe('Lyon');
    expect(visited).toEqual(['/']);
  });

  it('opens the whole country on the map', async () => {
    const { el, fixture, openRow, visited } = await show();
    const trip = TestBed.inject(TripService);
    await openRow('Japan');
    el.querySelector<HTMLButtonElement>('.cities-head button')!.click();
    await fixture.whenStable();
    expect(trip.destination()).toBe('Japan');
    expect(trip.city()).toBeNull();
    expect(visited).toEqual(['/']);
  });

  it('shows loading while the countries come in', async () => {
    const { el } = await show('loading');
    expect(el.textContent).toContain('Loading');
    expect(el.querySelector('tr.row')).toBeNull();
  });

  it('shows an error with a way to try again', async () => {
    const { el, service } = await show('error');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('The countries could not be loaded.');
    el.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
    expect(service.loads).toBe(2);
  });
});
