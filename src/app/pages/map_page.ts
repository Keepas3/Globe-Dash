import { Component, signal } from '@angular/core';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [WorldMap],
  template: `
    <h1>World map</h1>

    <app-world-map [(selected)]="country" />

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
    .hint { color: #5b6770; }
    .panel { margin-top: 1rem; padding: 1rem; border: 1px solid #d5dde3; border-radius: 12px; }
  `,
})
export class MapPage {
  protected readonly country = signal<string | null>(null);
}
