import { CITIES } from './cities.data';
import type { Country } from './country_service';

export interface Place {
  name: string;
  country: string;
  lat: number;
  lon: number;
  population: number | null;
  capital: boolean;
}

export function samePlace(a: Place, b: Place | null): boolean {
  return !!b && a.name === b.name && a.country === b.country;
}

export function placesOf(country: Country): Place[] {
  const rows = CITIES[country.name] ?? [];
  if (!rows.length) {
    return [{ name: country.name, country: country.name, lat: country.lat, lon: country.lon, population: null, capital: true }];
  }
  return rows.map(([name, lat, lon, population, capital]) => ({ name, country: country.name, lat, lon, population, capital: capital === 1 }));
}
