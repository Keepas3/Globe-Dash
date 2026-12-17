import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { FeatureCollection } from 'geojson';
import { LoadStatus } from '../core/tracker';
import { TripService } from '../core/trip_service';
import { FAKE_TODAY, fakeForecast } from '../core/weather_testing';
import { WorldDataService } from '../core/world_service';
import { PlanPage } from './plan_page';


function fakeWorld() {
  const features = ['France', 'Japan'].map((NAME) => ({ type: 'Feature' as const, properties: { NAME }, geometry: null as never }));
  return {
    countries: signal<FeatureCollection | null>({ type: 'FeatureCollection', features }),
    status: signal<LoadStatus>('ok'),
    load() {},
  };
}

async function setup() {
  sessionStorage.clear();
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      FAKE_TODAY,
      { provide: WorldDataService, useValue: fakeWorld() },
    ],
  });
  const fixture = TestBed.createComponent(PlanPage);
  await fixture.whenStable();
  return { fixture, http: TestBed.inject(HttpTestingController), trip: TestBed.inject(TripService) };
}

const el = (fixture: ComponentFixture<PlanPage>) => fixture.nativeElement as HTMLElement;

async function choose(fixture: ComponentFixture<PlanPage>, name: string, value: string) {
  const control = el(fixture).querySelector<HTMLInputElement | HTMLSelectElement>(`[formcontrolname="${name}"]`)!;
  control.value = value;
  control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'));
  control.dispatchEvent(new Event('blur'));
  await fixture.whenStable();
}

describe('PlanPage', () => {
  it('lists the cities of the chosen country and shares the pick with TripService', async () => {
    const { fixture, trip } = await setup();
    await choose(fixture, 'country', 'Japan');

    const cities = [...el(fixture).querySelectorAll('[formcontrolname="city"] option')].map((o) => o.textContent?.trim());
    expect(cities).toContain('Tokyo (capital)');

    await choose(fixture, 'city', 'Tokyo');
    expect(trip.destination()).toBe('Japan');
    expect(trip.city()?.name).toBe('Tokyo');
  });

  it('fills the form with a city picked elsewhere (map page or Surprise me)', async () => {
    const { fixture, trip } = await setup();
    trip.pick({ name: 'Paris', country: 'France', lat: 48.87, lon: 2.33, population: null, capital: true });
    await fixture.whenStable();

    expect(fixture.componentInstance['form'].getRawValue()).toEqual(
      expect.objectContaining({ country: 'France', city: 'Paris' }),
    );
  });

  it('shows the summary and loads the forecast once city and dates are valid', async () => {
    const { fixture, http } = await setup();
    await choose(fixture, 'country', 'France');
    await choose(fixture, 'city', 'Paris');
    await choose(fixture, 'start', '2026-12-20');
    await choose(fixture, 'end', '2026-12-22');

    expect(el(fixture).querySelector('.summary')?.textContent).toContain('3 days in Paris, France');
    const req = http.expectOne((r) => r.url.includes('open-meteo'));
    expect(req.request.params.get('start_date')).toBe('2026-12-20');
    req.flush(fakeForecast(['2026-12-20', '2026-12-21', '2026-12-22']));
    await fixture.whenStable();
    expect(el(fixture).querySelectorAll('app-forecast-day').length).toBe(3);
  });

  it('explains wrong dates and does not ask for a forecast', async () => {
    const { fixture, http } = await setup();
    await choose(fixture, 'country', 'France');
    await choose(fixture, 'city', 'Paris');
    await choose(fixture, 'start', '2026-12-10');
    await choose(fixture, 'end', '2026-12-05');

    expect(el(fixture).textContent).toContain("The trip can't start in the past.");
    expect(el(fixture).textContent).toContain('The end date must be on or after the start date.');
    http.expectNone(() => true);
  });

  it('clears the whole trip', async () => {
    const { fixture, trip } = await setup();
    await choose(fixture, 'country', 'France');
    await choose(fixture, 'city', 'Paris');

    [...el(fixture).querySelectorAll('button')].find((b) => b.textContent?.includes('Clear trip'))!.click();
    await fixture.whenStable();
    expect(trip.city()).toBeNull();
    expect(el(fixture).querySelector('.summary')).toBeNull();
  });
});

describe('TripService', () => {
  it('saves the trip in sessionStorage and restores it after a refresh', async () => {
    const { trip } = await setup();
    trip.pick({ name: 'Paris', country: 'France', lat: 48.87, lon: 2.33, population: null, capital: true });
    trip.start.set('2026-12-20');
    TestBed.tick();

    const saved = sessionStorage.getItem('globe-dash.trip');
    TestBed.resetTestingModule();
    sessionStorage.setItem('globe-dash.trip', saved!);
    TestBed.configureTestingModule({ providers: [{ provide: WorldDataService, useValue: fakeWorld() }] });

    const restored = TestBed.inject(TripService);
    expect(restored.city()?.name).toBe('Paris');
    expect(restored.destination()).toBe('France');
    expect(restored.start()).toBe('2026-12-20');
  });

  it('ignores broken saved data', () => {
    sessionStorage.setItem('globe-dash.trip', '{not json');
    TestBed.configureTestingModule({ providers: [{ provide: WorldDataService, useValue: fakeWorld() }] });
    expect(TestBed.inject(TripService).city()).toBeNull();
  });
});
