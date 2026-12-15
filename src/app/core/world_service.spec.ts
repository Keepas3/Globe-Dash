import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WorldDataService } from './world_service';

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { service: TestBed.inject(WorldDataService), http: TestBed.inject(HttpTestingController) };
}

const MAP = { type: 'FeatureCollection', features: [] };

describe('WorldDataService', () => {
  it('starts idle with no countries', () => {
    const { service } = setup();
    expect(service.status()).toBe('idle');
    expect(service.countries()).toBeNull();
  });

  it('loads the map file once', () => {
    const { service, http } = setup();
    service.load();
    service.load();
    expect(service.status()).toBe('loading');
    http.expectOne('countries.geojson').flush(MAP);
    expect(service.status()).toBe('ok');
    expect(service.countries()).toEqual(MAP);
    service.load();
    http.expectNone('countries.geojson');
  });

  it('reports an error and can try again', () => {
    const { service, http } = setup();
    service.load();
    http.expectOne('countries.geojson').flush('no', { status: 500, statusText: 'Server Error' });
    expect(service.status()).toBe('error');
    service.load();
    expect(service.status()).toBe('loading');
    http.expectOne('countries.geojson').flush(MAP);
    expect(service.status()).toBe('ok');
  });
});
