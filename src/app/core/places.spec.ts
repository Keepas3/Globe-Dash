import { CAPITALS } from './capitals.data';
import { CITIES } from './cities.data';
import { placesOf } from './places';

const FRANCE = { name: 'France', lat: 48.87, lon: 2.33 };
const ISLAND = { name: 'Falkland Is.', lat: -51.7, lon: -57.8 };

describe('placesOf', () => {
  it('lists the capital first, then the bigger cities', () => {
    const places = placesOf(FRANCE);
    expect(places[0]).toMatchObject({ name: 'Paris', capital: true, country: 'France' });
    expect(places.map((p) => p.name)).toContain('Lyon');
    expect(places.slice(1).every((p) => !p.capital)).toBe(true);
  });

  it('gives the size of each city', () => {
    expect(placesOf(FRANCE)[0].population).toBeGreaterThan(1000000);
  });

  it('falls back to one point at the capital when a country has no city list', () => {
    expect(placesOf(ISLAND)).toEqual([
      { name: 'Falkland Is.', country: 'Falkland Is.', lat: -51.7, lon: -57.8, population: null, capital: true },
    ]);
  });

  it('gives a small country only its capital', () => {
    expect(placesOf({ name: 'Luxembourg', lat: 49.6, lon: 6.1 })).toHaveLength(1);
  });

  it('gives a big country several cities', () => {
    expect(placesOf({ name: 'India', lat: 28.6, lon: 77.2 }).length).toBeGreaterThan(5);
  });
});

describe('the generated city data', () => {
  const rows = Object.entries(CITIES);

  it('only has countries that are on the map', () => {
    expect(rows.filter(([name]) => !(name in CAPITALS))).toEqual([]);
  });

  it('has at most 10 cities per country', () => {
    expect(Math.max(...rows.map(([, cities]) => cities.length))).toBeLessThanOrEqual(10);
  });

  it('puts the capital first when there is one', () => {
    for (const [, cities] of rows) {
      const capitals = cities.filter((city) => city[4] === 1);
      expect(capitals.length).toBeLessThanOrEqual(1);
      if (capitals.length) expect(cities[0][4]).toBe(1);
    }
  });

  it('sorts the other cities from biggest to smallest', () => {
    for (const [, cities] of rows) {
      const others = cities.filter((city) => city[4] === 0).map((city) => city[3]);
      expect(others).toEqual([...others].sort((a, b) => b - a));
    }
  });

  it('keeps every other city at 500,000 people or more', () => {
    for (const [, cities] of rows) {
      expect(cities.filter((city) => city[4] === 0).every((city) => city[3] >= 500000)).toBe(true);
    }
  });

  it('has sensible coordinates', () => {
    for (const [, cities] of rows) {
      for (const [, lat, lon] of cities) {
        expect(Math.abs(lat)).toBeLessThanOrEqual(90);
        expect(Math.abs(lon)).toBeLessThanOrEqual(180);
      }
    }
  });
});
