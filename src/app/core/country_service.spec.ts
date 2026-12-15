import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Feature, FeatureCollection } from 'geojson';
import { CountryService } from './country_service';
import { LoadStatus } from './tracker';
import { WorldDataService } from './world_service';

const feature = (name: string | undefined): Feature => ({
  type: 'Feature',
  properties: name ? { NAME: name } : {},
  geometry: null as never,
});

function setup(names: (string | undefined)[], status: LoadStatus = 'ok') {
  const world = {
    countries: signal<FeatureCollection | null>({ type: 'FeatureCollection', features: names.map(feature) }),
    status: signal<LoadStatus>(status),
    loads: 0,
    load() {
      this.loads++;
    },
  };
  TestBed.configureTestingModule({ providers: [{ provide: WorldDataService, useValue: world }] });
  return { service: TestBed.inject(CountryService), world };
}

describe('CountryService', () => {
  it('lists the map countries by name', () => {
    const { service } = setup(['Spain', 'France', 'Japan']);
    expect(service.countries().map((c) => c.name)).toEqual(['France', 'Japan', 'Spain']);
  });

  it('gives each country the position of its capital', () => {
    const { service } = setup(['France']);
    const [france] = service.countries();
    expect(france.lat).toBeGreaterThan(40);
    expect(france.lat).toBeLessThan(55);
    expect(france.lon).toBeGreaterThan(0);
  });

  it('skips shapes with no name or no capital in our data', () => {
    const { service } = setup(['France', 'Atlantis', undefined]);
    expect(service.countries().map((c) => c.name)).toEqual(['France']);
  });

  it('has no countries before the map has loaded', () => {
    const { service, world } = setup([]);
    world.countries.set(null);
    expect(service.countries()).toEqual([]);
  });

  it('follows the status of the map data', () => {
    const { service, world } = setup([], 'loading');
    expect(service.status()).toBe('loading');
    world.status.set('error');
    expect(service.status()).toBe('error');
  });

  it('asks the map data to load', () => {
    const { service, world } = setup([]);
    service.load();
    expect(world.loads).toBe(1);
  });
});
