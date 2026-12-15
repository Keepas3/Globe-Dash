import { Component, inject, signal } from '@angular/core';
import { CountryService } from '../core/country_service';
import { StatusMessage } from '../shared/status_message';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [WorldMap, StatusMessage],
  template: `
    <h1>World map</h1>

    <app-status [status]="countries.status()" error="The map could not be loaded." (retry)="countries.load()">
      <p class="hint">{{ countries.countries().length }} countries on the map.</p>
      <app-world-map [(selected)]="country" />
    </app-status>

    <section class="panel">
      @if (country(); as name) {
        <h2>{{ name }}</h2>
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

  constructor() {
    this.countries.load();
  }
}
