import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CityList } from '../core/city_list';
import { CountryApiService, CountryOption } from '../core/country_api_service';
import { CountryService } from '../core/country_service';
import { CurrencyService } from '../core/currency_service';
import { Place } from '../core/places';
import { TODAY, WeatherService } from '../core/weather_service';
import { PlanPage, flightTime, tripProblem } from './plan_page';

function option(id: string, name: string, capital: string, latitude: number | null, longitude: number | null): CountryOption {
  return { id, iso2Code: id.slice(0, 2), name, capital, region: 'Region', incomeLevel: 'High income', latitude, longitude };
}

const USA = option('USA', 'United States', 'Washington D.C.', 38.9, -77.03);
const MALTA = option('MLT', 'Malta', 'Valletta', 35.9, 14.51);
const NOWHERE = option('ZZZ', 'Nowhere', '', null, null);

const VALLETTA: Place = { name: 'Valletta', country: 'Malta', lat: 35.89, lon: 14.51, population: 6000, capital: true };
const MDINA: Place = { name: 'Mdina', country: 'Malta', lat: 35.88, lon: 14.4, population: 300, capital: false };

async function show() {
  const forecasts: { lat: number; lon: number; from: string | null; to: string | null }[] = [];
  const landmarkAsks: { country: string; city: string | null }[] = [];
  await TestBed.configureTestingModule({
    providers: [
      { provide: TODAY, useValue: () => new Date(2026, 11, 17) },
      {
        provide: CountryApiService,
        useValue: {
          getCountries: () => of([USA, MALTA, NOWHERE]),
          getLandmarks: (country: CountryOption, city?: Place | null) => {
            landmarkAsks.push({ country: country.name, city: city?.name ?? null });
            return of([]);
          },
        },
      },
      {
        provide: CurrencyService,
        useValue: {
          getCurrencies: () => of([{ code: 'EUR', name: 'Euro' }, { code: 'USD', name: 'US Dollar' }]),
          convert: (amount: number, from: string, to: string) => of({ amount, from, to, converted: amount, rate: 1, date: '2026-12-17' }),
        },
      },
      {
        provide: WeatherService,
        useValue: {
          unit: signal('C'),
          toggleUnit: () => undefined,
          lastDate: () => '2027-01-01',
          week: (lat: number, lon: number) => {
            forecasts.push({ lat, lon, from: null, to: null });
            return of([]);
          },
          trip: (lat: number, lon: number, from: string, to: string) => {
            forecasts.push({ lat, lon, from, to });
            return of({ days: [], later: [], lastDate: '2027-01-01' });
          },
        },
      },
      { provide: CountryService, useValue: { load: () => undefined } },
      { provide: CityList, useValue: { citiesOfIso: (iso: string) => (iso === 'ML' ? [VALLETTA, MDINA] : []) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PlanPage);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const choose = async (name: string, value: string) => {
    const select = el.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
  };
  const type = async (name: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  };
  const weather = () => el.querySelector('#weather-heading')!.parentElement!;
  const trip = () => el.querySelector('#trip-heading')!.parentElement!;
  const budget = () => el.querySelector('.budget')!;
  return { el, choose, type, weather, trip, budget, forecasts, landmarkAsks };
}

describe('PlanPage trip dates', () => {
  it('starts with tomorrow and five days', async () => {
    const { el, trip } = await show();
    expect(el.querySelector<HTMLInputElement>('input[name="startDate"]')!.value).toBe('2026-12-18');
    expect(el.querySelector<HTMLInputElement>('input[name="startDate"]')!.min).toBe('2026-12-17');
    expect(el.querySelector<HTMLInputElement>('input[name="tripDays"]')!.value).toBe('5');
    expect(trip().textContent).toContain('5 days');
    expect(trip().textContent).toContain('2026-12-18 to 2026-12-22');
    expect(trip().querySelector('[role="alert"]')).toBeNull();
  });

  it('asks for the weather of exactly those days', async () => {
    const { forecasts } = await show();
    expect(forecasts.at(-1)).toEqual({ lat: 38.9, lon: -77.03, from: '2026-12-18', to: '2026-12-22' });
  });

  it('moves the end of the trip when the days or the leaving date change', async () => {
    const { type, trip, forecasts } = await show();
    await type('tripDays', '3');
    expect(trip().textContent).toContain('3 days');
    expect(forecasts.at(-1)).toMatchObject({ from: '2026-12-18', to: '2026-12-20' });
    await type('startDate', '2027-01-30');
    expect(trip().textContent).toContain('2027-01-30 to 2027-02-01');
    expect(forecasts.at(-1)).toMatchObject({ from: '2027-01-30', to: '2027-02-01' });
  });

  it('says 1 day in the singular', async () => {
    const { type, trip } = await show();
    await type('tripDays', '1');
    expect(trip().querySelector('.trip-summary strong')!.textContent).toBe('1 day');
  });

  it('shows what is wrong and falls back to the 7-day forecast', async () => {
    const { type, trip, weather, forecasts } = await show();
    await type('startDate', '2026-12-10');
    expect(trip().querySelector('[role="alert"]')!.textContent).toContain('cannot be in the past');
    expect(trip().querySelector('.trip-summary')).toBeNull();
    expect(weather().textContent).toContain('7-day forecast for Washington D.C.');
    expect(forecasts.at(-1)).toEqual({ lat: 38.9, lon: -77.03, from: null, to: null });
  });

  it('rejects zero, too many and fractional days', async () => {
    const { type, trip } = await show();
    for (const days of ['0', '61', '2.5']) {
      await type('tripDays', days);
      expect(trip().querySelector('[role="alert"]')!.textContent).toContain('whole number of days from 1 to 60');
    }
    await type('tripDays', '7');
    expect(trip().querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps the dates when the country or city changes', async () => {
    const { choose, forecasts } = await show();
    await choose('country', 'MLT');
    await choose('city', 'Mdina');
    expect(forecasts.at(-1)).toEqual({ lat: 35.88, lon: 14.4, from: '2026-12-18', to: '2026-12-22' });
  });
});

describe('tripProblem', () => {
  const today = '2026-12-17';

  it('accepts today and later with a whole number of days from 1 to 60', () => {
    expect(tripProblem('2026-12-17', 1, today)).toBe('');
    expect(tripProblem('2027-06-01', 60, today)).toBe('');
  });

  it('wants a date that is not in the past', () => {
    expect(tripProblem('', 5, today)).toContain('Choose the date');
    expect(tripProblem('2026-12-16', 5, today)).toContain('past');
  });

  it('wants sensible days', () => {
    expect(tripProblem('2026-12-18', 0, today)).toContain('1 to 60');
    expect(tripProblem('2026-12-18', 61, today)).toContain('1 to 60');
    expect(tripProblem('2026-12-18', Number.NaN, today)).toContain('1 to 60');
  });
});

describe('flightTime', () => {
  it('adds half an hour for take-off and landing to the time in the air, to the nearest 10 minutes', () => {
    expect(flightTime(150)).toBe('40 min');
    expect(flightTime(400)).toBe('1 h');
    expect(flightTime(850)).toBe('1 h 30 min');
    expect(flightTime(7600)).toBe('9 h 30 min');
    expect(flightTime(9000)).toBe('11 h 10 min');
  });

  it('gives no flight for a short hop', () => {
    expect(flightTime(0)).toBeNull();
    expect(flightTime(149)).toBeNull();
  });
});

describe('PlanPage home country', () => {
  it('shows nothing until a home country is chosen', async () => {
    const { trip } = await show();
    expect(trip().querySelector('.journey')).toBeNull();
    const options = [...trip().querySelectorAll('select[name="homeCountry"] option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Choose your home country…', 'United States', 'Malta', 'Nowhere']);
  });

  it('gives the distance and flight time from the home capital to the destination capital', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'MLT');
    const text = trip().querySelector('.journey')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Valletta to Washington D.C.');
    expect(text).toContain('About 7,721 km (4,797 mi) in a straight line, roughly 9 h 30 min of flying.');
    expect(text).toContain('Real routes, layovers and waiting time make a trip longer.');
  });

  it('measures to the chosen city instead of the capital', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'USA');
    await choose('country', 'MLT');
    expect(trip().querySelector('.journey strong')!.textContent).toBe('Washington D.C. to Valletta');
    await choose('city', 'Mdina');
    expect(trip().querySelector('.journey strong')!.textContent).toBe('Washington D.C. to Mdina');
    expect(trip().querySelector('.journey')!.textContent).toContain('7,714 km');
  });

  it('says so when home and destination are the same place', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'USA');
    const text = trip().querySelector('.journey')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Home and destination are the same place');
    expect(text).toContain('No travel needed.');
    expect(text).not.toContain('km');
  });

  it('says no flight is needed for a short distance', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'USA');
    await choose('country', 'MLT');
    await choose('homeCountry', 'MLT');
    await choose('city', 'Mdina');
    const text = trip().querySelector('.journey')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Valletta to Mdina');
    expect(text).toContain('apart, close enough that you would not need a flight.');
    expect(text).not.toContain('of flying');
  });

  it('shows nothing when the home country has no location, and clears when unselected', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'ZZZ');
    expect(trip().querySelector('.journey')).toBeNull();
    await choose('homeCountry', 'MLT');
    expect(trip().querySelector('.journey')).not.toBeNull();
    await choose('homeCountry', '');
    expect(trip().querySelector('.journey')).toBeNull();
  });
});

describe('PlanPage remembers the home country', () => {
  beforeEach(() => localStorage.setItem('user', 'user'));
  afterEach(() => localStorage.clear());

  it('saves the choice for the logged in user', async () => {
    const { choose } = await show();
    await choose('homeCountry', 'MLT');
    expect(localStorage.getItem('home-country:user')).toBe('MLT');
  });

  it('starts with the saved home country on the next visit', async () => {
    localStorage.setItem('home-country:user', 'MLT');
    const { el, trip } = await show();
    expect(el.querySelector<HTMLSelectElement>('select[name="homeCountry"]')!.value).toBe('MLT');
    expect(trip().querySelector('.journey strong')!.textContent).toBe('Valletta to Washington D.C.');
  });

  it('forgets it when the choice is cleared', async () => {
    localStorage.setItem('home-country:user', 'MLT');
    const { choose, trip } = await show();
    await choose('homeCountry', '');
    expect(localStorage.getItem('home-country:user')).toBeNull();
    expect(trip().querySelector('.journey')).toBeNull();
  });

  it('keeps a separate choice for each user', async () => {
    localStorage.setItem('home-country:someone-else', 'USA');
    const { choose } = await show();
    await choose('homeCountry', 'MLT');
    expect(localStorage.getItem('home-country:someone-else')).toBe('USA');
  });

  it('ignores a saved country that is no longer in the list', async () => {
    localStorage.setItem('home-country:user', 'XXX');
    const { trip } = await show();
    expect(trip().querySelector('.journey')).toBeNull();
  });

  it('does not save anything when nobody is logged in', async () => {
    localStorage.removeItem('user');
    const { choose } = await show();
    await choose('homeCountry', 'MLT');
    expect(localStorage.getItem('home-country:null')).toBeNull();
    expect(Object.keys(localStorage).filter((key) => key.startsWith('home-country'))).toEqual([]);
  });
});

describe('PlanPage home city', () => {
  beforeEach(() => localStorage.setItem('user', 'user'));
  afterEach(() => localStorage.clear());

  const from = (trip: () => Element) => trip().querySelector('.journey strong')!.textContent;
  const picker = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('select[name="homeCity"]');

  it('is offered only once the home country has cities', async () => {
    const { el, choose } = await show();
    expect(picker(el)).toBeNull();
    await choose('homeCountry', 'USA');
    expect(picker(el)).toBeNull();
    await choose('homeCountry', 'MLT');
    const names = [...picker(el)!.options].map((o) => o.textContent?.trim());
    expect(names).toEqual(['Capital city', 'Valletta (capital)', 'Mdina']);
  });

  it('measures from the chosen city, and from the capital without one', async () => {
    const { choose, trip } = await show();
    await choose('homeCountry', 'MLT');
    expect(from(trip)).toBe('Valletta to Washington D.C.');
    await choose('homeCity', 'Mdina');
    expect(from(trip)).toBe('Mdina to Washington D.C.');
    expect(trip().querySelector('.journey')!.textContent).toContain('7,714 km');
    await choose('homeCity', '');
    expect(from(trip)).toBe('Valletta to Washington D.C.');
  });

  it('remembers the city on the next visit', async () => {
    localStorage.setItem('home-country:user', 'MLT');
    localStorage.setItem('home-city:user', 'Mdina');
    const { el, trip } = await show();
    expect(picker(el)!.value).toBe('Mdina');
    expect(from(trip)).toBe('Mdina to Washington D.C.');
  });

  it('saves the city and forgets it when the home country changes', async () => {
    const { choose } = await show();
    await choose('homeCountry', 'MLT');
    await choose('homeCity', 'Mdina');
    expect(localStorage.getItem('home-city:user')).toBe('Mdina');
    await choose('homeCountry', 'USA');
    expect(localStorage.getItem('home-city:user')).toBeNull();
    await choose('homeCountry', 'MLT');
    expect(localStorage.getItem('home-city:user')).toBeNull();
  });

  it('uses the capital when the saved city is not in the list', async () => {
    localStorage.setItem('home-country:user', 'MLT');
    localStorage.setItem('home-city:user', 'Atlantis');
    const { trip } = await show();
    expect(from(trip)).toBe('Valletta to Washington D.C.');
  });
});

describe('PlanPage budget', () => {
  it('works out the daily allowance from the budget and the days of the trip', async () => {
    const { budget } = await show();
    expect(budget().querySelector('.result strong')!.textContent).toContain('1,400.00 USD over 5 days = 280.00 USD per day');
  });

  it('updates by itself when the days or the budget change', async () => {
    const { type, budget } = await show();
    await type('tripDays', '7');
    expect(budget().querySelector('.result strong')!.textContent).toContain('200.00 USD per day');
    await type('totalBudget', '700');
    expect(budget().querySelector('.result strong')!.textContent).toContain('700.00 USD over 7 days = 100.00 USD per day');
  });

  it('says when the allowance is within, above or below the typical cost of the country', async () => {
    const { type, budget } = await show();
    expect(budget().querySelector('.budget-check')!.textContent).toContain('280 USD per day is within the typical mid-range of 180–300 USD per day in United States');
    await type('totalBudget', '2000');
    expect(budget().querySelector('.budget-check')!.textContent).toContain('400 USD per day is above');
    await type('totalBudget', '500');
    expect(budget().querySelector('.budget-check')!.textContent).toContain('100 USD per day is below');
    expect(budget().querySelector('.budget-check.below')).not.toBeNull();
  });

  it('compares with the cost of the country that is picked', async () => {
    const { choose, budget } = await show();
    await choose('country', 'MLT');
    expect(budget().querySelector('.budget-check')!.textContent).toContain('280 USD per day is above the typical mid-range of 100–180 USD per day in Malta');
  });

  it('asks for a sensible budget instead of a result', async () => {
    const { type, budget } = await show();
    await type('totalBudget', '-5');
    expect(budget().querySelector('[role="alert"]')!.textContent).toContain('total budget of zero or more');
    expect(budget().querySelector('.result')).toBeNull();
  });
});

describe('PlanPage weather', () => {
  it('shows the forecast for the capital of the starting country on the days of the trip', async () => {
    const { weather, forecasts } = await show();
    expect(weather().textContent).toContain('Forecast for Washington D.C. (2026-12-18 to 2026-12-22)');
    expect(weather().querySelector('app-weather-forecast')).not.toBeNull();
    expect(forecasts[0]).toMatchObject({ lat: 38.9, lon: -77.03 });
  });

  it('follows the country that is picked', async () => {
    const { weather, choose, forecasts } = await show();
    await choose('country', 'MLT');
    expect(weather().textContent).toContain('Forecast for Valletta');
    expect(forecasts.at(-1)).toMatchObject({ lat: 35.9, lon: 14.51 });
  });

  it('uses the city when one is picked, and the capital again for the whole country', async () => {
    const { weather, choose, forecasts } = await show();
    await choose('country', 'MLT');
    await choose('city', 'Mdina');
    expect(weather().textContent).toContain('Forecast for Mdina');
    expect(forecasts.at(-1)).toMatchObject({ lat: 35.88, lon: 14.4 });
    await choose('city', '');
    expect(weather().textContent).toContain('Forecast for Valletta');
    expect(forecasts.at(-1)).toMatchObject({ lat: 35.9, lon: 14.51 });
  });

  it('forgets the city when the country changes', async () => {
    const { weather, choose } = await show();
    await choose('country', 'MLT');
    await choose('city', 'Mdina');
    await choose('country', 'USA');
    expect(weather().textContent).toContain('Forecast for Washington D.C.');
  });

  it('asks for the landmarks of the picked city', async () => {
    const { choose, landmarkAsks } = await show();
    await choose('country', 'MLT');
    await choose('city', 'Mdina');
    expect(landmarkAsks.at(-1)).toEqual({ country: 'Malta', city: 'Mdina' });
    await choose('city', '');
    expect(landmarkAsks.at(-1)).toEqual({ country: 'Malta', city: null });
  });

  it('says there is no forecast when the country has no location', async () => {
    const { weather, choose } = await show();
    await choose('country', 'ZZZ');
    expect(weather().querySelector('app-weather-forecast')).toBeNull();
    expect(weather().textContent).toContain('Pick a country to see its forecast.');
  });
});
