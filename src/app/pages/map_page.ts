import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { CountryService } from '../core/country_service';
import { Place, placesOf } from '../core/places';
import { StatusMessage } from '../shared/status_message';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [DecimalPipe, WorldMap, StatusMessage],
  template: `
    <h1>World map</h1>

    <app-status [status]="countries.status()" error="The map could not be loaded." (retry)="countries.load()">
      <p class="hint">{{ countries.countries().length }} countries on the map.</p>
      <app-world-map [(selected)]="country" [cities]="places()" [activeCity]="place()" (citySelected)="city.set($event)" />
    </app-status>

    <section class="panel">
      @if (country(); as name) {
        <h2>{{ name }}</h2>
        @if (place(); as chosen) {
          <p>
            <strong>{{ chosen.name }}</strong>
            @if (chosen.capital) { (capital) }
            @if (chosen.population) { · {{ chosen.population | number }} people }
          </p>
        }
        <button type="button" (click)="country.set(null)">Clear</button>
      } @else {
        <p class="hint">Click any country on the map.</p>
      }
    </section>
  `,
  styles: `
    .panel { margin-top: 1rem; padding: 1rem; border: 1px solid #d5dde3; border-radius: 12px; }
  `,
})
export class MapPage {
  protected readonly countries = inject(CountryService);
  protected readonly country = signal<string | null>(null);
  protected readonly city = signal<Place | null>(null);

  protected readonly places = computed<Place[]>(() => {
    const selected = this.countries.countries().find((c) => c.name === this.country());
    return selected ? placesOf(selected) : [];
  });

  protected readonly place = computed<Place | null>(() => {
    const places = this.places();
    const chosen = this.city();
    return places.find((p) => p.name === chosen?.name && p.country === chosen?.country) ?? places.find((p) => p.capital) ?? places[0] ?? null;
  });

  constructor() {
    this.countries.load();
  }
}
