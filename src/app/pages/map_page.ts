import { Component, computed, inject, signal } from '@angular/core';
import { GameService } from '../core/game_service';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [WorldMap],
  template: `
    <h1>World map</h1>

    <div class="bar">
      @if (game.route(); as r) {
        @if (game.arrived()) {
          <p class="mission">
            You made it to <strong class="goal">{{ r.destination }}</strong> in
            {{ game.hops() }} {{ game.hops() === 1 ? 'trip' : 'trips' }}!
          </p>
        } @else {
          <p class="mission">
            You are in <strong class="here">{{ game.here() }}</strong>. Travel to <strong class="goal">{{ r.destination }}</strong>.
          </p>
        }
        <button type="button" (click)="game.start()">New game</button>
        <button type="button" (click)="game.end()">Quit</button>
      } @else {
        <p class="hint">Press start to be dropped into a random country with a destination to reach.</p>
        <button type="button" [disabled]="!game.ready()" (click)="game.start()">Start game</button>
      }
    </div>

    @if (game.route()) {
      <ul class="legend" aria-label="Map key">
        <li><span class="swatch here-fill"></span> You are here</li>
        <li><span class="swatch reach-fill"></span> You can travel to</li>
        <li><span class="swatch goal-fill"></span> Destination</li>
      </ul>
    }

    <app-world-map
      [(selected)]="country"
      [start]="game.here()"
      [destination]="game.route()?.destination ?? null"
      [reachable]="game.reachable()"
    />

    @if (game.hops() > 0) {
      <p class="trail">Route so far: {{ game.trail().join(' → ') }}</p>
    }

    @if (game.trips().length) {
      <section class="panel" aria-label="Where to next">
        <h2>Where to next</h2>
        <ul class="trips">
          @for (trip of game.trips(); track trip.to) {
            <li>
              <span class="kind" [class.sea]="trip.kind === 'sea'">{{ trip.kind === 'sea' ? 'Sea' : 'Land' }}</span>
              <strong>{{ trip.to }}</strong>
              <span class="detail">{{ trip.km }} km · {{ trip.days }} {{ trip.days === 1 ? 'day' : 'days' }}</span>
            </li>
          }
        </ul>
      </section>
    }

    <section class="panel">
      @if (country(); as name) {
        <h2>{{ name }}</h2>
        @if (selectedTrip(); as trip) {
          <p>
            <span class="kind" [class.sea]="trip.kind === 'sea'">{{ trip.kind === 'sea' ? 'Sea' : 'Land' }}</span>
            <span class="detail">{{ trip.km }} km · {{ trip.days }} {{ trip.days === 1 ? 'day' : 'days' }}</span>
          </p>
          <button type="button" class="go" (click)="travelTo(name)">Travel to {{ name }}</button>
        } @else if (name === game.here()) {
          <p class="hint">You are here.</p>
        }
        <button type="button" (click)="country.set(null)">Clear</button>
      } @else {
        <p class="hint">Click any country on the map.</p>
      }
    </section>
  `,
  styles: `
    .hint { color: #5b6770; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
    .bar p { margin: 0; flex: 1 1 260px; }
    .here { color: #b27a00; }
    .goal { color: #d1495b; }
    .legend { display: flex; flex-wrap: wrap; gap: 1rem; margin: 0 0 0.75rem; padding: 0; list-style: none; font-size: 0.9rem; }
    .swatch { display: inline-block; width: 0.9rem; height: 0.9rem; margin-right: 0.3rem; border-radius: 3px; vertical-align: -0.1rem; }
    .here-fill { background: #f2a900; }
    .reach-fill { background: #f6d55c; }
    .goal-fill { background: #d1495b; }
    .panel { margin-top: 1rem; padding: 1rem; border: 1px solid #d5dde3; border-radius: 12px; }
    .trail { margin: 0.75rem 0 0; color: #5b6770; font-size: 0.9rem; }
    .go { margin-right: 0.5rem; font-weight: 600; }
    .trips { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.4rem; }
    .trips li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
    .kind { min-width: 3.2rem; padding: 0.05rem 0.45rem; border-radius: 999px; background: #e3ece4; color: #2f5d3a; font-size: 0.8rem; text-align: center; }
    .kind.sea { background: #dcebf7; color: #1d5a8a; }
    .detail { color: #5b6770; font-size: 0.9rem; }
  `,
})
export class MapPage {
  protected readonly game = inject(GameService);
  protected readonly country = signal<string | null>(null);

  protected readonly selectedTrip = computed(() => this.game.trips().find((trip) => trip.to === this.country()) ?? null);

  protected travelTo(name: string): void {
    if (this.game.travel(name)) this.country.set(null);
  }
}