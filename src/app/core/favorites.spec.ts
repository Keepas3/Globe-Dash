import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth_service';
import { Favorites } from './favorites';
import { Place } from './places';

const VENICE: Place = { name: 'Venice', country: 'Italy', lat: 45.44, lon: 12.33, population: 51298, capital: false };
const ROME: Place = { name: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, population: 2800000, capital: true };

function setup(user: string | null) {
  const current = signal(user);
  TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user: current } }] });
  return { favorites: TestBed.inject(Favorites), current };
}

describe('Favorites', () => {
  beforeEach(() => localStorage.clear());

  it('adds a city and then removes it when toggled again', () => {
    const { favorites } = setup('ana');
    favorites.toggle(VENICE);
    expect(favorites.has(VENICE)).toBe(true);
    expect(favorites.has(ROME)).toBe(false);
    favorites.toggle(VENICE);
    expect(favorites.places()).toEqual([]);
  });

  it('keeps favorites after the app starts again', () => {
    setup('ana').favorites.toggle(VENICE);
    TestBed.resetTestingModule();
    expect(setup('ana').favorites.places()).toEqual([VENICE]);
  });

  it('keeps each login separate', () => {
    const { favorites, current } = setup('ana');
    favorites.toggle(VENICE);
    current.set('ben');
    expect(favorites.places()).toEqual([]);
    current.set('ana');
    expect(favorites.places()).toEqual([VENICE]);
  });

  it('does nothing when nobody is logged in', () => {
    const { favorites } = setup(null);
    expect(favorites.available()).toBe(false);
    favorites.toggle(VENICE);
    expect(favorites.places()).toEqual([]);
    expect(localStorage.length).toBe(0);
  });

  it('ignores stored text that is not a list', () => {
    localStorage.setItem('favorite-places:ana', '{"a":1}');
    expect(setup('ana').favorites.places()).toEqual([]);
  });
});
