import { ForecastResponse, TODAY } from './weather_service';

export function fakeForecast(dates: string[]): ForecastResponse {
  return {
    daily: {
      time: dates,
      weather_code: dates.map(() => 61),
      temperature_2m_max: dates.map((_, i) => 10 + i),
      temperature_2m_min: dates.map((_, i) => 2 + i),
      precipitation_probability_max: dates.map(() => 70),
      precipitation_sum: dates.map(() => 3.2),
      wind_speed_10m_max: dates.map(() => 20),
    },
  };
}

export const FAKE_TODAY = { provide: TODAY, useValue: () => new Date(2026, 11, 15) };
