import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FAKE_TODAY, fakeForecast } from '../core/weather_testing';
import { Place } from '../core/places';
import { TripService } from '../core/trip_service';
import { ForecastDay } from '../core/weather';
import { ForecastDayRow } from './forecast_day';
import { TripForecast } from './trip_forecast';
import { WeatherForecast } from './weather_forecast';
import { TemperaturePipe, WeatherPipe } from './weather_pipes';

const WEEK = ['15', '16', '17', '18', '19', '20', '21'].map((d) => `2026-12-${d}`);
const PARIS: Place = { name: 'Paris', country: 'France', lat: 48.86, lon: 2.35, population: 11_000_000, capital: true };

function setup() {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), FAKE_TODAY] });
  return TestBed.inject(HttpTestingController);
}

const text = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).textContent ?? '';
const all = (fixture: ComponentFixture<unknown>, selector: string) =>
  (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector);

describe('weather pipes', () => {
  it('rounds and converts temperatures', () => {
    const pipe = new TemperaturePipe();
    expect(pipe.transform(21.6)).toBe('22°C');
    expect(pipe.transform(0, 'F')).toBe('32°F');
    expect(pipe.transform(-0.3)).toBe('0°C');
    expect(pipe.transform(null)).toBe('–');
  });

  it('turns weather codes into words or icons', () => {
    const pipe = new WeatherPipe();
    expect(pipe.transform(95)).toBe('Thunderstorm');
    expect(pipe.transform(0, 'icon')).toBe('☀️');
  });
});

describe('ForecastDayRow', () => {
  const day: ForecastDay = { date: '2026-12-15', code: 0, max: 20, min: 10, rainChance: 5, rainMm: 0, windKmh: 8 };

  it('shows the day and emits it when clicked', async () => {
    setup();
    const fixture = TestBed.createComponent(ForecastDayRow);
    fixture.componentRef.setInput('day', day);
    fixture.componentRef.setInput('unit', 'F');
    await fixture.whenStable();

    expect(text(fixture)).toContain('Tue');
    expect(text(fixture)).toContain('68°F');
    expect(text(fixture)).not.toContain('Wind');

    let emitted: ForecastDay | undefined;
    fixture.componentInstance.toggled.subscribe((d) => (emitted = d));
    all(fixture, 'button')[0].click();
    expect(emitted).toBe(day);
  });

  it('shows rain and wind when open', async () => {
    setup();
    const fixture = TestBed.createComponent(ForecastDayRow);
    fixture.componentRef.setInput('day', day);
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    expect(text(fixture)).toContain('up to 8 km/h');
  });
});

describe('TripForecast', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TripForecast>;

  beforeEach(() => {
    http = setup();
    fixture = TestBed.createComponent(TripForecast);
  });

  afterEach(() => http.verify());

  it('asks for a city first, then for dates', async () => {
    await fixture.whenStable();
    expect(text(fixture)).toContain('Pick a destination city');

    TestBed.inject(TripService).pick(PARIS);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Weather in Paris');
    expect(text(fixture)).toContain('Choose your travel dates');
    http.expectNone(() => true);
  });

  it('shows the trip days with a rain summary', async () => {
    TestBed.inject(TripService).pick(PARIS);
    fixture.componentRef.setInput('start', '2026-12-20');
    fixture.componentRef.setInput('end', '2026-12-22');
    await fixture.whenStable();

    http.expectOne(() => true).flush(fakeForecast(['2026-12-20', '2026-12-21', '2026-12-22']));
    await fixture.whenStable();
    expect(all(fixture, 'app-forecast-day').length).toBe(3);
    expect(text(fixture)).toContain('3 rainy days');
  });

  it('explains when part of the trip is too far ahead', async () => {
    fixture.componentRef.setInput('place', PARIS);
    fixture.componentRef.setInput('start', '2026-12-30');
    fixture.componentRef.setInput('end', '2027-01-02');
    await fixture.whenStable();

    http.expectOne(() => true).flush(fakeForecast(['2026-12-30']));
    await fixture.whenStable();
    expect(text(fixture)).toContain('The other 3 days');
  });

  it('explains when the whole trip is too far ahead, without calling the API', async () => {
    fixture.componentRef.setInput('place', PARIS);
    fixture.componentRef.setInput('start', '2027-04-01');
    fixture.componentRef.setInput('end', '2027-04-05');
    await fixture.whenStable();

    http.expectNone(() => true);
    expect(text(fixture)).toContain('too far away for a forecast yet');
  });
});
