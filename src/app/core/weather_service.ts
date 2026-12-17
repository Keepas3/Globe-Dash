import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, throwError } from 'rxjs';
import { ForecastDay, TempUnit, TripWeather, WeatherError, addDays, datesBetween, toIsoDate } from './weather';

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export const FORECAST_DAYS_MAX = 16;

export const TODAY = new InjectionToken<() => Date>('TODAY', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

const DAILY = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
  'precipitation_sum',
  'wind_speed_10m_max',
].join(',');

const UNIT_KEY = 'globe-dash.temp-unit';

export interface ForecastResponse {
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max?: (number | null)[];
    precipitation_sum?: number[];
    wind_speed_10m_max?: number[];
  };
}

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly http = inject(HttpClient);
  private readonly today = inject(TODAY);
  private readonly cache = new Map<string, Observable<ForecastDay[]>>();
  
  readonly unit = signal<TempUnit>(savedUnit());

  toggleUnit(): void {
    const next: TempUnit = this.unit() === 'C' ? 'F' : 'C';
    this.unit.set(next);
    try {
      localStorage.setItem(UNIT_KEY, next);
    } catch {
      
    }
  }


  week(lat: number, lon: number): Observable<ForecastDay[]> {
    return this.fetch(this.params(lat, lon).set('forecast_days', 7));
  }

  
  lastDate(): string {
    return toIsoDate(addDays(this.today(), FORECAST_DAYS_MAX - 1));
  }

  
  trip(lat: number, lon: number, start: string, end: string): Observable<TripWeather> {
    if (end < start) return throwError(() => new WeatherError('The trip ends before it starts.'));

    const lastDate = this.lastDate();
    const later = datesBetween(start, end).filter((date) => date > lastDate);
    if (start > lastDate) return of({ days: [], later, lastDate }); 

    const params = this.params(lat, lon)
      .set('start_date', start)
      .set('end_date', end > lastDate ? lastDate : end);
    return this.fetch(params).pipe(map((days) => ({ days, later, lastDate })));
  }

  private params(lat: number, lon: number): HttpParams {
    return new HttpParams()
      .set('latitude', lat.toFixed(2))
      .set('longitude', lon.toFixed(2))
      .set('daily', DAILY)
      .set('timezone', 'auto');
  }

  
  private fetch(params: HttpParams): Observable<ForecastDay[]> {
    const key = `${toIsoDate(this.today())}?${params}`; 
    let request = this.cache.get(key);
    if (!request) {
      request = this.http.get<ForecastResponse>(FORECAST_URL, { params }).pipe(
        map(toForecastDays),
        catchError((error: unknown) => {
          this.cache.delete(key); 
          return throwError(() => toWeatherError(error));
        }),
        shareReplay(1),
      );
      this.cache.set(key, request);
    }
    return request;
  }
}

export function toForecastDays(response: ForecastResponse): ForecastDay[] {
  const daily = response?.daily;
  if (!daily || !Array.isArray(daily.time)) {
    throw new WeatherError('The weather data came back in an unexpected format.');
  }
  return daily.time.map((date, i) => ({
    date,
    code: daily.weather_code[i],
    max: daily.temperature_2m_max[i],
    min: daily.temperature_2m_min[i],
    rainChance: daily.precipitation_probability_max?.[i] ?? null,
    rainMm: daily.precipitation_sum?.[i] ?? 0,
    windKmh: daily.wind_speed_10m_max?.[i] ?? 0,
  }));
}


export function toWeatherError(error: unknown): WeatherError {
  if (error instanceof WeatherError) return error;
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return new WeatherError('Could not reach the weather service. Check your internet connection.');
    if (error.status === 400) {
      const reason = error.error?.reason;
      return new WeatherError(reason ? `The weather service could not use this request: ${reason}` : 'The weather service could not use this request.');
    }
    if (error.status === 429) return new WeatherError('Too many weather requests right now. Wait a minute and try again.');
    if (error.status >= 500) return new WeatherError('The weather service is having problems. Try again later.');
  }
  return new WeatherError('Something went wrong while loading the weather.');
}

function savedUnit(): TempUnit {
  try {
    return localStorage.getItem(UNIT_KEY) === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}
