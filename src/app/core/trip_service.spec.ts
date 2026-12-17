import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Country, CountryService } from './country_service';
import { Place } from './places';
import { TripService, pickRandom } from './trip_service';

const LYON: Place = { name: 'Lyon', country: 'France', lat: 45.75, lon: 4.85, population: 1400000, capital: false };

const COUNTRIES: Country[] = [
  { name: 'France', lat: 48.87, lon: 2.33, continent: 'Europe', population: 67000000 },
  { name: 'Germany', lat: 52.52, lon: 13.4, continent: 'Europe', population: 83000000 },
  { name: 'Japan', lat: 35.69, lon: 139.75, continent: 'Asia', population: 126000000 },
];

function setup(countries: Country[] = COUNTRIES): TripService {
  TestBed.configureTestingModule({ providers: [{ provide: CountryService, useValue: { countries: signal(countries) } }] });
  return TestBed.inject(TripService);
}

describe('pickRandom', () => {
  it('returns null for an empty list', () => {
    expect(pickRandom([])).toBeNull();
  });

  it('uses the random number to choose', () => {
    expect(pickRandom(['a', 'b', 'c'], () => 0)).toBe('a');
    expect(pickRandom(['a', 'b', 'c'], () => 0.99)).toBe('c');
  });
});

describe('TripService', () => {
  it('starts with nothing picked', () => {
    const trip = setup();
    expect(trip.home()).toBeNull();
    expect(trip.destination()).toBeNull();
    expect(trip.city()).toBeNull();
  });

  it('remembers the home, destination and city', () => {
    const trip = setup();
    trip.home.set('Germany');
    trip.destination.set('France');
    trip.city.set(LYON);
    expect(trip.home()).toBe('Germany');
    expect(trip.destination()).toBe('France');
    expect(trip.city()).toEqual(LYON);
  });

  it('forgets the city when the destination changes', () => {
    const trip = setup();
    trip.destination.set('France');
    trip.city.set(LYON);
    trip.destination.set('Spain');
    expect(trip.city()).toBeNull();
  });

  it('does not bring an old city back when you return to a country', () => {
    const trip = setup();
    trip.destination.set('France');
    trip.city.set(LYON);
    trip.destination.set(null);
    expect(trip.city()).toBeNull();
    trip.destination.set('France');
    expect(trip.city()).toBeNull();
  });

  it('keeps the city when the home changes', () => {
    const trip = setup();
    trip.destination.set('France');
    trip.city.set(LYON);
    trip.home.set('Japan');
    expect(trip.city()).toEqual(LYON);
  });

  it('is the same copy everywhere in the app', () => {
    setup().destination.set('France');
    expect(TestBed.inject(TripService).destination()).toBe('France');
  });
});

describe('TripService pick', () => {
  it('sets the country and the city together', () => {
    const trip = setup();
    trip.destination.set('Japan');
    trip.pick(LYON);
    expect(trip.destination()).toBe('France');
    expect(trip.city()).toEqual(LYON);
  });
});

describe('TripService surprise', () => {
  it('picks a country and one of its cities', () => {
    const trip = setup();
    for (const random of [0, 0.4, 0.99]) {
      trip.surprise(() => random);
      expect(COUNTRIES.map((c) => c.name)).toContain(trip.destination());
      expect(trip.city()?.country).toBe(trip.destination());
    }
  });

  it('can pick a city that is not the capital', () => {
    const trip = setup([{ name: 'France', lat: 48.87, lon: 2.33, continent: 'Europe', population: 67000000 }]);
    trip.surprise(() => 0.99);
    expect(trip.city()?.capital).toBe(false);
  });

  it('never picks the country you already have', () => {
    const trip = setup();
    trip.destination.set('France');
    trip.surprise(() => 0);
    expect(trip.destination()).toBe('Germany');
  });

  it('never picks your home country', () => {
    const trip = setup();
    trip.home.set('France');
    trip.surprise(() => 0);
    expect(trip.destination()).toBe('Germany');
  });

  it('changes nothing before the countries have loaded', () => {
    const trip = setup([]);
    trip.surprise();
    expect(trip.destination()).toBeNull();
    expect(trip.city()).toBeNull();
  });
});
