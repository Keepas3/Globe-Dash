import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth_service';
import { Place } from './places';
import { SavedPlaces } from './saved_places';

const VENICE: Place = { name: 'Venice', country: 'Italy', lat: 45.44, lon: 12.33, population: 51298, capital: false };
const HONOLULU: Place = { name: 'Honolulu', country: 'United States of America', lat: 21.31, lon: -157.86, population: 350964, capital: false };

function setup(user: string | null) {
  const current = signal(user);
  TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user: current } }] });
  return { saved: TestBed.inject(SavedPlaces), current };
}

describe('SavedPlaces', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty', () => {
    expect(setup('ana').saved.places()).toEqual([]);
  });

  it('keeps a saved place after the app starts again', () => {
    setup('ana').saved.add(VENICE);
    TestBed.resetTestingModule();
    expect(setup('ana').saved.places()).toEqual([VENICE]);
  });

  it('keeps each login separate', () => {
    const { saved, current } = setup('ana');
    saved.add(VENICE);
    current.set('ben');
    expect(saved.places()).toEqual([]);
    saved.add(HONOLULU);
    current.set('ana');
    expect(saved.places()).toEqual([VENICE]);
  });

  it('does not save the same place twice', () => {
    const { saved } = setup('ana');
    saved.add(VENICE);
    saved.add(VENICE);
    expect(saved.places()).toEqual([VENICE]);
  });

  it('does not save when nobody is logged in', () => {
    const { saved } = setup(null);
    saved.add(VENICE);
    expect(saved.places()).toEqual([]);
    expect(localStorage.length).toBe(0);
  });

  it('ignores stored text that is not a list', () => {
    localStorage.setItem('saved-places:ana', 'not json');
    expect(setup('ana').saved.places()).toEqual([]);
  });
});
