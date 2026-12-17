import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FORECAST_URL, TODAY } from '../core/weather_service';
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

  describe('for the dates of a trip', () => {
    const FEW = {
      daily: { time: ['2026-12-19', '2026-12-20'], weather_code: [0, 3], temperature_2m_max: [8, 9], temperature_2m_min: [1, 2] },
    };

    async function showTrip(from: string, to: string) {
      localStorage.clear();
      await TestBed.configureTestingModule({
        imports: [WeatherForecast],
        providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TODAY, useValue: () => new Date(2026, 11, 17) }],
      }).compileComponents();
      const fixture = TestBed.createComponent(WeatherForecast);
      fixture.componentRef.setInput('lat', 48.85);
      fixture.componentRef.setInput('lon', 2.35);
      fixture.componentRef.setInput('from', from);
      fixture.componentRef.setInput('to', to);
      await fixture.whenStable();
      return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
    }

    it('asks for those days and shows one row for each', async () => {
      const { fixture, http, el } = await showTrip('2026-12-19', '2026-12-20');
      const request = http.expectOne((r) => r.url === FORECAST_URL);
      expect(request.request.params.get('start_date')).toBe('2026-12-19');
      expect(request.request.params.get('end_date')).toBe('2026-12-20');
      expect(request.request.params.has('forecast_days')).toBe(false);
      request.flush(FEW);
      await fixture.whenStable();
      expect(el.querySelectorAll('li')).toHaveLength(2);
      expect(el.querySelector('.later')).toBeNull();
    });

    it('explains which days are too far ahead to forecast', async () => {
      const { fixture, http, el } = await showTrip('2026-12-30', '2027-01-03');
      const request = http.expectOne((r) => r.url === FORECAST_URL);
      expect(request.request.params.get('end_date')).toBe('2027-01-01');
      request.flush({ daily: { time: ['2026-12-30', '2026-12-31', '2027-01-01'], weather_code: [0, 0, 0], temperature_2m_max: [5, 5, 5], temperature_2m_min: [1, 1, 1] } });
      await fixture.whenStable();
      expect(el.querySelectorAll('li')).toHaveLength(3);
      expect(el.querySelector('.later')?.textContent).toContain('Forecasts only reach Jan 1');
      expect(el.querySelector('.later')?.textContent).toContain('2 days of your trip');
      expect(el.querySelector('.later')?.textContent).toContain('Jan 2 onward');
    });

    it('does not ask at all when the whole trip is too far ahead', async () => {
      const { el, http } = await showTrip('2027-03-01', '2027-03-05');
      http.expectNone((r) => r.url === FORECAST_URL);
      expect(el.querySelectorAll('li')).toHaveLength(0);
      expect(el.querySelector('.later')?.textContent).toContain('too far ahead');
      expect(el.querySelector('.later')?.textContent).toContain('Mar 1');
    });

    it('shows an error when the trip ends before it starts', async () => {
      const { el } = await showTrip('2026-12-20', '2026-12-19');
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('The trip ends before it starts.');
    });

    it('loads again when the dates change', async () => {
      const { fixture, http } = await showTrip('2026-12-19', '2026-12-20');
      http.expectOne((r) => r.url === FORECAST_URL).flush(FEW);
      fixture.componentRef.setInput('to', '2026-12-22');
      await fixture.whenStable();
      expect(http.expectOne((r) => r.url === FORECAST_URL).request.params.get('end_date')).toBe('2026-12-22');
    });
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
