import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { FeatureCollection } from 'geojson';
import { GameService } from './game_service';
import { WorldDataService } from './world_service';

function mapWith(...names: string[]): FeatureCollection {
  return { type: 'FeatureCollection', features: names.map((NAME) => ({ type: 'Feature', properties: { NAME }, geometry: null as never })) };
}

describe('GameService', () => {
  function setup(countries: FeatureCollection | null) {
    TestBed.configureTestingModule({
      providers: [{ provide: WorldDataService, useValue: { countries: signal(countries) } }],
    });
    return TestBed.inject(GameService);
  }

  it('is not ready until the map has loaded', () => {
    expect(setup(null).ready()).toBe(false);
  });

  it('can start games with islands, but never in Antarctica', () => {
    const game = setup(mapWith('Antarctica', 'Japan', 'New Zealand'));
    expect(game.ready()).toBe(true);
    for (let i = 0; i < 20; i++) {
      game.start();
      expect(game.route()!.start).not.toBe('Antarctica');
      expect(game.route()!.destination).not.toBe('Antarctica');
    }
  });

  it('lets you travel by land and by sea from the country you are in', () => {
    const game = setup(mapWith('United Kingdom', 'Ireland', 'France', 'Japan'));
    game.route.set({ start: 'United Kingdom', destination: 'Japan' });
    expect(game.reachable()).toContain('Ireland');
    expect(game.reachable()).toContain('France');
    expect(game.reachable()).not.toContain('Japan');
  });

  it('lists each trip, nearest first, and says whether it is land or sea', () => {
    const game = setup(mapWith('United Kingdom', 'France'));
    game.route.set({ start: 'United Kingdom', destination: 'France' });
    const trips = game.trips();
    expect(trips.length).toBe(game.reachable().length);
    expect(trips.map((t) => t.km)).toEqual([...trips.map((t) => t.km)].sort((a, b) => a - b));
    expect(trips.find((t) => t.to === 'France')).toMatchObject({ kind: 'sea', days: 1 });
    expect(trips.find((t) => t.to === 'Ireland')?.kind).toBe('land');
  });

  describe('travel', () => {
    function gameFromUk() {
      const game = setup(mapWith('United Kingdom', 'Ireland', 'France', 'Germany', 'Japan'));
      game.route.set({ start: 'United Kingdom', destination: 'Germany' });
      return game;
    }

    it('starts where the game began, with no trips made', () => {
      const game = gameFromUk();
      expect(game.here()).toBe('United Kingdom');
      expect(game.trail()).toEqual(['United Kingdom']);
      expect(game.hops()).toBe(0);
      expect(game.arrived()).toBe(false);
    });

    it('moves you to a country you can reach, and the options move with you', () => {
      const game = gameFromUk();
      expect(game.travel('France')).toBe(true);
      expect(game.here()).toBe('France');
      expect(game.trail()).toEqual(['United Kingdom', 'France']);
      expect(game.hops()).toBe(1);
      expect(game.reachable()).toContain('Germany');
      expect(game.reachable()).toContain('United Kingdom');
      expect(game.trips().every((trip) => trip.from === 'France')).toBe(true);
    });

    it('refuses a country that is not linked to where you are', () => {
      const game = gameFromUk();
      expect(game.travel('Japan')).toBe(false);
      expect(game.travel('United Kingdom')).toBe(false);
      expect(game.here()).toBe('United Kingdom');
      expect(game.hops()).toBe(0);
    });

    it('arrives when you reach the destination, and then there is nowhere left to go', () => {
      const game = gameFromUk();
      game.travel('France');
      expect(game.arrived()).toBe(false);
      game.travel('Germany');
      expect(game.arrived()).toBe(true);
      expect(game.hops()).toBe(2);
      expect(game.reachable()).toEqual([]);
      expect(game.trips()).toEqual([]);
      expect(game.travel('France')).toBe(false);
    });

    it('forgets the trail when a game ends or a new one starts', () => {
      const game = gameFromUk();
      game.travel('France');
      game.end();
      expect(game.here()).toBeNull();
      expect(game.trail()).toEqual([]);
      expect(game.hops()).toBe(0);

      game.route.set({ start: 'United Kingdom', destination: 'Germany' });
      game.travel('France');
      game.start();
      expect(game.hops()).toBe(0);
      expect(game.trail()).toEqual([game.route()!.start]);
    });

    it('cannot travel when no game is running', () => {
      const game = setup(mapWith('United Kingdom', 'France'));
      expect(game.travel('France')).toBe(false);
    });
  });

  it('has no options when no game is running', () => {
    const game = setup(mapWith('Japan', 'New Zealand'));
    expect(game.reachable()).toEqual([]);
    expect(game.trips()).toEqual([]);
  });
});
