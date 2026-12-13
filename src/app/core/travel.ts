import { CAPITALS } from './capitals.data';
import { LINKS } from './links.data';

export type LinkKind = 'land' | 'sea';

export const KM_PER_DAY = { land: 500, sea: 800 } as const;

const EARTH_RADIUS_KM = 6371;

export interface Trip {
  from: string;
  to: string;
  kind: LinkKind;
  km: number;
  days: number;
}

export function linkKind(from: string, to: string): LinkKind | null {
  const links = LINKS[from];
  if (!links) return null;
  if (links.land.includes(to)) return 'land';
  if (links.sea.includes(to)) return 'sea';
  return null;
}

export function linkedCountries(from: string): string[] {
  const links = LINKS[from];
  return links ? [...links.land, ...links.sea].sort() : [];
}

export function distanceKm(from: string, to: string): number | null {
  const a = CAPITALS[from];
  const b = CAPITALS[to];
  if (!a || !b) return null;
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function tripBetween(from: string, to: string): Trip | null {
  const kind = linkKind(from, to);
  const km = distanceKm(from, to);
  if (!kind || km === null) return null;
  return { from, to, kind, km: Math.round(km), days: Math.max(1, Math.ceil(km / KM_PER_DAY[kind])) };
}
