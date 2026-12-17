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

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export function samePlace(a: Place, b: Place | null): boolean {
  return !!b && a.name === b.name && a.country === b.country;
}

export function placesOf(country: Pick<Country, 'name' | 'lat' | 'lon'>): Place[] {
  const rows = CITIES[country.name] ?? [];
  if (!rows.length) {
    return [{ name: country.name, country: country.name, lat: country.lat, lon: country.lon, population: null, capital: true }];
  }
  return rows.map(([name, lat, lon, population, capital]) => ({ name, country: country.name, lat, lon, population, capital: capital === 1 }));
}
