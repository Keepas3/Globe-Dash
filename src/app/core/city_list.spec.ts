import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CityList } from './city_list';
import { CountryService } from './country_service';
import { WorldDataService } from './world_service';

const FRANCE = { name: 'France', lat: 48.87, lon: 2.33, continent: 'Europe', population: 67000000 };
const WORLD = { features: [{ properties: { NAME: 'France', ISO_A2_EH: 'FR' } }] };

function place(name: string, country: string) {
  return { name, country, lat: 1, lon: 2, population: null, capital: false };
}

function setup(world: object | null = WORLD) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: CountryService, useValue: { countries: signal([FRANCE]) } },
      { provide: WorldDataService, useValue: { countries: signal(world) } },
    ],
  });
  return TestBed.inject(CityList);
}

describe('CityList', () => {
  beforeEach(() => localStorage.setItem('user', 'user'));
  afterEach(() => localStorage.clear());

  it('lists the cities we have for a country, capital first', () => {
    const names = setup().citiesOf(FRANCE).map((p) => p.name);
    expect(names[0]).toBe('Paris');
    expect(names).toContain('Lyon');
  });

  it('adds favorite and saved cities of that country once, and no others', () => {
    localStorage.setItem('favorite-places:user', JSON.stringify([place('Colmar', 'France'), place('Lyon', 'France'), place('Honolulu', 'Japan')]));
    localStorage.setItem('saved-places:user', JSON.stringify([place('Colmar', 'France'), place('Annecy', 'France')]));
    const names = setup().citiesOf(FRANCE).map((p) => p.name);
    expect(names.filter((n) => n === 'Colmar')).toHaveLength(1);
    expect(names.filter((n) => n === 'Lyon')).toHaveLength(1);
    expect(names).toContain('Annecy');
    expect(names).not.toContain('Honolulu');
  });

  it('finds the cities of a country from its two letter code', () => {
    expect(setup().citiesOfIso('FR')[0].name).toBe('Paris');
  });

  it('gives nothing for an unknown code or before the map has loaded', () => {
    expect(setup().citiesOfIso('ZZ')).toEqual([]);
  });

  it('gives nothing while the map is still loading', () => {
    expect(setup(null).citiesOfIso('FR')).toEqual([]);
  });
});
