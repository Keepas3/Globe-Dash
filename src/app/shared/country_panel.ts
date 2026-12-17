import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { Place } from '../core/places';
import { WeatherForecast } from './weather_forecast';

@Component({
  selector: 'app-country-panel',
  imports: [DecimalPipe, WeatherForecast],
  template: `
    <section class="card" aria-live="polite">
      <header>
        <div>
          <h2>{{ place().name }}</h2>
          <p class="country">{{ place().country }}</p>
          @if (place().capital) {
            <span class="badge">Capital city</span>
          }
        </div>
        <div class="actions">
          <button
            type="button"
            class="ghost star"
            [class.on]="favorite()"
            [disabled]="!canFavorite()"
            [attr.aria-pressed]="favorite()"
            [attr.aria-label]="favorite() ? 'Remove from favorites' : 'Add to favorites'"
            [title]="canFavorite() ? '' : 'Log in to save favorites'"
            (click)="favoriteToggled.emit()"
          >
            {{ favorite() ? '★' : '☆' }}
          </button>
          <button type="button" class="ghost close" (click)="closed.emit()">Close</button>
        </div>
      </header>

      <div class="body">
        <dl class="stats">
          <div>
            <dt>City population</dt>
            <dd>{{ place().population === null ? 'n/a' : (place().population | number) }}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{{ place().lat | number: '1.2-2' }}, {{ place().lon | number: '1.2-2' }}</dd>
          </div>
        </dl>

        <section>
          <h3>Country facts</h3>
          <p class="empty">Region, population and GDP will show here.</p>
        </section>

        <section>
          <h3>Weather</h3>
          <app-weather-forecast [lat]="place().lat" [lon]="place().lon" />
        </section>

        <section>
          <h3>Things to see</h3>
          <p class="empty">Landmarks and photos will show here.</p>
        </section>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .card { display: flex; flex-direction: column; box-sizing: border-box; height: 100%; padding: 0; overflow: hidden; }
    header { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; padding: 0.9rem 1rem; border-bottom: 1px solid var(--line); background: var(--soft); }
    .actions { display: flex; gap: 0.4rem; }
    .star { font-size: 1.1rem; line-height: 1; }
    .star.on { color: #d99a00; }
    h2 { margin: 0; font-size: 1.35rem; line-height: 1.25; }
    .country { margin: 0.1rem 0 0; color: var(--muted); font-size: 0.9rem; }
    .badge { display: inline-block; margin-top: 0.4rem; padding: 0.1rem 0.55rem; border-radius: 999px; background: var(--accent); color: #fff; font-size: 0.75rem; }
    .body { display: flex; flex-direction: column; gap: 1rem; min-height: 0; padding: 1rem; overflow-y: auto; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin: 0; }
    .stats div { padding: 0.5rem 0.65rem; border: 1px solid var(--line); border-radius: 10px; }
    dt { color: var(--muted); font-size: 0.75rem; }
    dd { margin: 0; font-weight: 600; }
    h3 { margin: 0 0 0.4rem; color: var(--muted); font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; }
    .empty { margin: 0; padding: 0.8rem; border: 1px dashed var(--line); border-radius: 10px; color: var(--muted); font-size: 0.85rem; }
  `,
})
export class CountryPanel {
  readonly place = input.required<Place>();
  readonly favorite = input(false);
  readonly canFavorite = input(false);
  readonly closed = output<void>();
  readonly favoriteToggled = output<void>();
}
