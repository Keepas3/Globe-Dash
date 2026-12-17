import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FORECAST_URL } from '../core/weather_service';
import { WeatherForecast } from './weather_forecast';

const ANSWER = {
  daily: {
    time: ['2026-12-18', '2026-12-19'],
    weather_code: [0, 63],
    temperature_2m_max: [20, 10],
    temperature_2m_min: [12, 4],
    precipitation_probability_max: [5, 80],
    precipitation_sum: [0, 6],
    wind_speed_10m_max: [10, 20],
  },
};

async function show() {
  localStorage.clear();
  await TestBed.configureTestingModule({
    imports: [WeatherForecast],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();
  const fixture = TestBed.createComponent(WeatherForecast);
  fixture.componentRef.setInput('lat', 40.71);
  fixture.componentRef.setInput('lon', -74.0);
  await fixture.whenStable();
  const http = TestBed.inject(HttpTestingController);
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('WeatherForecast', () => {
  it('asks for the forecast at the given coordinates', async () => {
    const { http } = await show();
    const request = http.expectOne((r) => r.url === FORECAST_URL);
    expect(request.request.params.get('latitude')).toBe('40.71');
    expect(request.request.params.get('longitude')).toBe('-74.00');
    expect(request.request.params.get('forecast_days')).toBe('7');
  });

  it('shows loading and then one row per day', async () => {
    const { fixture, http, el } = await show();
    expect(el.textContent).toContain('Loading');
    http.expectOne((r) => r.url === FORECAST_URL).flush(ANSWER);
    await fixture.whenStable();
    const rows = el.querySelectorAll('li');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Clear sky');
    expect(rows[0].textContent).toContain('20°');
    expect(rows[1].textContent).toContain('Rain');
    expect(rows[1].textContent).toContain('80% rain');
  });

  it('switches the temperatures to Fahrenheit', async () => {
    const { fixture, http, el } = await show();
    http.expectOne((r) => r.url === FORECAST_URL).flush(ANSWER);
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.unit button')?.click();
    await fixture.whenStable();
    expect(el.querySelector('li')?.textContent).toContain('68°');
    expect(el.querySelector('.unit button')?.textContent).toContain('°C');
  });

  it('shows a message and can try again when the service cannot be reached', async () => {
    const { fixture, http, el } = await show();
    http.expectOne((r) => r.url === FORECAST_URL).error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Could not reach the weather service');
    el.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
    http.expectOne((r) => r.url === FORECAST_URL).flush(ANSWER);
    await fixture.whenStable();
    expect(el.querySelectorAll('li')).toHaveLength(2);
  });

  it('loads again when the coordinates change', async () => {
    const { fixture, http } = await show();
    http.expectOne((r) => r.url === FORECAST_URL).flush(ANSWER);
    fixture.componentRef.setInput('lat', 48.85);
    fixture.componentRef.setInput('lon', 2.35);
    await fixture.whenStable();
    const request = http.expectOne((r) => r.url === FORECAST_URL);
    expect(request.request.params.get('latitude')).toBe('48.85');
  });
});
