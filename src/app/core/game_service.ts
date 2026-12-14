import { Injectable, computed, inject, signal } from '@angular/core';
import { Route, pickRoute } from './game_engine';
import { Trip, linkedCountries, tripBetween } from './travel';
import { WorldDataService } from './world_service';

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly world = inject(WorldDataService);

  readonly route = signal<Route | null>(null);
  private readonly moves = signal<string[]>([]);

  readonly here = computed<string | null>(() => {
    const route = this.route();
    if (!route) return null;
    return this.moves().at(-1) ?? route.start;
  });

  readonly trail = computed<string[]>(() => {
    const route = this.route();
    return route ? [route.start, ...this.moves()] : [];
  });

  readonly hops = computed(() => this.moves().length);

  readonly arrived = computed(() => {
    const route = this.route();
    return !!route && this.here() === route.destination;
  });

  private readonly pool = computed(() =>
    (this.world.countries()?.features ?? [])
      .map((f) => f.properties?.['NAME'] as string | undefined)
      .filter((name): name is string => !!name && linkedCountries(name).length > 0),
  );

  readonly ready = computed(() => this.pool().length >= 2);

  readonly reachable = computed(() => {
    const here = this.here();
    return here && !this.arrived() ? linkedCountries(here) : [];
  });

  readonly trips = computed<Trip[]>(() => {
    const here = this.here();
    if (!here) return [];
    return this.reachable()
      .map((to) => tripBetween(here, to))
      .filter((trip): trip is Trip => trip !== null)
      .sort((a, b) => a.km - b.km);
  });

  start(): void {
    this.moves.set([]);
    this.route.set(pickRoute(this.pool()));
  }

  end(): void {
    this.moves.set([]);
    this.route.set(null);
  }

  travel(to: string): boolean {
    if (!this.reachable().includes(to)) return false;
    this.moves.update((moves) => [...moves, to]);
    return true;
  }
}
