export interface ForecastDay {
    date: string;
  code: number;
  max: number;
  min: number;
  
  rainChance: number | null;
  rainMm: number;
  windKmh: number;
}

export interface TripWeather {
  days: ForecastDay[];
  later: string[];
  lastDate: string;
}
export type TempUnit = 'F' | 'C';

export class WeatherError extends Error {
  override name = 'WeatherError';
}

const CODES: Record<number, readonly [string, string]> = {
  0: ['Clear sky', '☀️'],
  1: ['Mainly clear', '🌤️'],
  2: ['Partly cloudy', '⛅'],
  3: ['Overcast', '☁️'],
  45: ['Fog', '🌫️'],
  48: ['Icy fog', '🌫️'],
  51: ['Light drizzle', '🌦️'],
  53: ['Drizzle', '🌦️'],
  55: ['Heavy drizzle', '🌧️'],
  56: ['Freezing drizzle', '🌧️'],
  57: ['Heavy freezing drizzle', '🌧️'],
  61: ['Light rain', '🌦️'],
  63: ['Rain', '🌧️'],
  65: ['Heavy rain', '🌧️'],
  66: ['Freezing rain', '🌧️'],
  67: ['Heavy freezing rain', '🌧️'],
  71: ['Light snow', '🌨️'],
  73: ['Snow', '❄️'],
  75: ['Heavy snow', '❄️'],
  77: ['Snow grains', '🌨️'],
  80: ['Light showers', '🌦️'],
  81: ['Showers', '🌧️'],
  82: ['Violent showers', '⛈️'],
  85: ['Snow showers', '🌨️'],
  86: ['Heavy snow showers', '❄️'],
  95: ['Thunderstorm', '⛈️'],
  96: ['Thunderstorm with hail', '⛈️'],
  99: ['Thunderstorm with heavy hail', '⛈️'],
};

export function describeWeather(code: number | null | undefined): { label: string; icon: string } {
  const entry = code == null ? undefined : CODES[code];
  return entry ? { label: entry[0], icon: entry[1] } : { label: 'Unknown', icon: '❔' };
}


export function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}


export function datesBetween(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let d = parseIsoDate(start); toIsoDate(d) <= end; d = addDays(d, 1)) dates.push(toIsoDate(d));
  return dates;
}


export function tripLength(start: string, end: string): number {
  return Math.round((parseIsoDate(end).getTime() - parseIsoDate(start).getTime()) / 86_400_000) + 1;
}
