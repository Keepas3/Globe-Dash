import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PlaceService, SearchResult } from './place_service';
import { WorldDataService } from './world_service';

const MAP = { features: [{ properties: { NAME: 'United States of America', ISO_A2_EH: 'US' } }] };

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: WorldDataService, useValue: { countries: signal(MAP) } }],
  });
  return { service: TestBed.inject(PlaceService), http: TestBed.inject(HttpTestingController) };
}

function search(query: string, body: object): SearchResult[] {
  const { service, http } = setup();
  let found: SearchResult[] = [];
  service.search(query).subscribe((results) => (found = results));
  const request = http.expectOne((r) => r.url.includes('geocoding-api'));
  expect(request.request.params.get('name')).toBe(query);
  request.flush(body);
  return found;
}

describe('PlaceService', () => {
  it('turns the answer into places on the map', () => {
    const found = search('Honolulu', {
      results: [{ name: 'Honolulu', latitude: 21.31, longitude: -157.86, population: 350964, country: 'United States', country_code: 'US', admin1: 'Hawaii' }],
    });
    expect(found).toEqual([
      { name: 'Honolulu', country: 'United States of America', lat: 21.31, lon: -157.86, population: 350964, detail: 'Hawaii, United States' },
    ]);
  });

  it('marks a place whose country is not on the map', () => {
    const [found] = search('Gibraltar', { results: [{ name: 'Gibraltar', latitude: 36.14, longitude: -5.35, country: 'Gibraltar', country_code: 'GI' }] });
    expect(found.country).toBeNull();
    expect(found.population).toBeNull();
  });

  it('gives an empty list when nothing is found', () => {
    expect(search('qqqqq', {})).toEqual([]);
  });
});
