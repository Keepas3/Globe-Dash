import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { WeatherError, datesBetween, describeWeather, tripLength } from './weather';
import { FORECAST_URL, WeatherService, toWeatherError } from './weather_service';
import { FAKE_TODAY, fakeForecast } from './weather_testing';

function setup() {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), FAKE_TODAY] });
  return { service: TestBed.inject(WeatherService), http: TestBed.inject(HttpTestingController) };
}

describe('WeatherService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks for 7 days and turns the columns into one object per day', async () => {
    const { service, http } = setup();
    const result = firstValueFrom(service.week(48.8566, 2.3522));

    const req = http.expectOne((r) => r.url === FORECAST_URL);
    expect(req.request.params.get('forecast_days')).toBe('7');
    expect(req.request.params.get('latitude')).toBe('48.86');
    expect(req.request.params.get('timezone')).toBe('auto');
    req.flush(fakeForecast(['2026-12-15', '2026-12-16']));

    expect(await result).toEqual([
      { date: '2026-12-15', code: 61, max: 10, min: 2, rainChance: 70, rainMm: 3.2, windKmh: 20 },
      expect.objectContaining({ date: '2026-12-16', max: 11 }),
    ]);
  });

  it('calls the API once for the same place', async () => {
    const { service, http } = setup();
    const first = firstValueFrom(service.week(1, 2));
    http.expectOne(() => true).flush(fakeForecast(['2026-12-15']));
    await first;

    await firstValueFrom(service.week(1, 2));
    http.expectNone(() => true);
  });

  it('gives a plain message when offline, and tries again afterwards', async () => {
    const { service, http } = setup();
    const failed = firstValueFrom(service.week(1, 2));
    http.expectOne(() => true).error(new ProgressEvent('error'), { status: 0 });
    await expect(failed).rejects.toThrow('Could not reach the weather service');

    const retry = firstValueFrom(service.week(1, 2));
    http.expectOne(() => true).flush(fakeForecast(['2026-12-15']));
    expect((await retry).length).toBe(1);
  });

  it('rejects an answer without daily data', async () => {
    const { service, http } = setup();
    const result = firstValueFrom(service.week(1, 2));
    http.expectOne(() => true).flush({});
    await expect(result).rejects.toThrow('unexpected format');
  });

  it('asks for exactly the trip dates inside the 16-day window', async () => {
    const { service, http } = setup();
    const result = firstValueFrom(service.trip(1, 2, '2026-12-20', '2026-12-22'));

    const req = http.expectOne(() => true);
    expect(req.request.params.get('start_date')).toBe('2026-12-20');
    expect(req.request.params.get('end_date')).toBe('2026-12-22');
    req.flush(fakeForecast(['2026-12-20', '2026-12-21', '2026-12-22']));

    const trip = await result;
    expect(trip.days.length).toBe(3);
    expect(trip.later).toEqual([]);
    expect(trip.lastDate).toBe('2026-12-30');
  });

  it('stops at the last forecast date and lists the rest as later', async () => {
    const { service, http } = setup();
    const result = firstValueFrom(service.trip(1, 2, '2026-12-29', '2027-01-02'));

    const req = http.expectOne(() => true);
    expect(req.request.params.get('end_date')).toBe('2026-12-30');
    req.flush(fakeForecast(['2026-12-29', '2026-12-30']));

    expect((await result).later).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('does not call the API when the whole trip is too far ahead', async () => {
    const { service, http } = setup();
    const trip = await firstValueFrom(service.trip(1, 2, '2027-03-01', '2027-03-03'));
    http.expectNone(() => true);
    expect(trip).toEqual({ days: [], later: ['2027-03-01', '2027-03-02', '2027-03-03'], lastDate: '2026-12-30' });
  });

  it('refuses a trip that ends before it starts', async () => {
    const { service } = setup();
    await expect(firstValueFrom(service.trip(1, 2, '2026-12-22', '2026-12-20'))).rejects.toBeInstanceOf(WeatherError);
  });

  it('switches °C/°F and remembers the choice', () => {
    const { service } = setup();
    expect(service.unit()).toBe('C');
    service.toggleUnit();
    expect(service.unit()).toBe('F');
    expect(localStorage.getItem('globe-dash.temp-unit')).toBe('F');
  });
});

describe('toWeatherError', () => {
  const http = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

  it('includes the reason Open-Meteo gives for a bad request', () => {
    expect(toWeatherError(http(400, { error: true, reason: 'Latitude must be in range' })).message).toContain(
      'Latitude must be in range',
    );
  });

  it.each([
    [429, 'Too many weather requests'],
    [503, 'having problems'],
    [404, 'Something went wrong'],
  ])('explains HTTP %i in plain words', (status, text) => {
    expect(toWeatherError(http(status)).message).toContain(text);
  });
});

describe('weather helpers', () => {
  it('names weather codes and handles unknown ones', () => {
    expect(describeWeather(0)).toEqual({ label: 'Clear sky', icon: '☀️' });
    expect(describeWeather(42).label).toBe('Unknown');
  });

  it('lists dates across a new year', () => {
    expect(datesBetween('2026-12-31', '2027-01-02')).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('counts both ends of a trip', () => {
    expect(tripLength('2026-12-20', '2026-12-22')).toBe(3);
  });
});
