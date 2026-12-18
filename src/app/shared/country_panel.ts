import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { CountryFacts } from '../core/country_facts';
import { Landmark } from '../core/country_api_service';
import { Place } from '../core/places';
import { Loadable } from '../core/tracker';
import { StatusMessage } from './status_message';
import { WeatherForecast } from './weather_forecast';

@Component({
  selector: 'app-country-panel',
  imports: [DecimalPipe, StatusMessage, WeatherForecast],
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
          <app-status [status]="facts().status" [error]="facts().error" (retry)="factsRetry.emit()">
            @if (facts().data; as data) {
              <dl class="facts">
                <div><dt>Region</dt><dd>{{ data.region }}</dd></div>
                <div><dt>Income level</dt><dd>{{ data.income }}</dd></div>
                <div>
                  <dt>Population</dt>
                  <dd>{{ data.population ? (data.population.value | number: '1.0-0') : 'n/a' }}<small>{{ data.population?.year }}</small></dd>
                </div>
                <div>
                  <dt>GDP per person</dt>
                  <dd>{{ data.gdpPerPerson ? '$' + (data.gdpPerPerson.value | number: '1.0-0') : 'n/a' }}<small>{{ data.gdpPerPerson?.year }}</small></dd>
                </div>
                <div>
                  <dt>Life expectancy</dt>
                  <dd>{{ data.lifeExpectancy ? (data.lifeExpectancy.value | number: '1.1-1') + ' years' : 'n/a' }}<small>{{ data.lifeExpectancy?.year }}</small></dd>
                </div>
              </dl>
            } @else {
              <p class="empty">No country facts were found for {{ place().country }}.</p>
            }
          </app-status>
        </section>

        <section>
          <h3>Weather</h3>
          <app-weather-forecast [lat]="place().lat" [lon]="place().lon" />
        </section>

        <section>
          <h3>Things to see</h3>
          <app-status [status]="sights().status" [error]="sights().error" (retry)="sightsRetry.emit()">
            @if (sights().data?.length) {
              <ul class="sights">
                @for (sight of sights().data; track sight.title) {
                  <li>
                    @if (sight.lat !== undefined) {
                      <button type="button" class="sight" title="Show on the map" (click)="sightPicked.emit(sight)">
                        @if (sight.thumbnail) {
                          <img [src]="sight.thumbnail" [alt]="sight.title" loading="lazy" />
                        }
                        <span>
                          <span class="sight-name">{{ sight.title }}</span>
                          <span class="sight-about">{{ sight.extract }}</span>
                        </span>
                      </button>
                    } @else {
                      <div class="sight">
                        @if (sight.thumbnail) {
                          <img [src]="sight.thumbnail" [alt]="sight.title" loading="lazy" />
                        }
                        <span>
                          <a class="sight-name" [href]="sight.url" target="_blank" rel="noopener">{{ sight.title }}</a>
                          <span class="sight-about">{{ sight.extract }}</span>
                        </span>
                      </div>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="empty">No landmarks with photos were found near here.</p>
            }
          </app-status>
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
    .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin: 0; }
    .facts div { padding: 0.5rem 0.65rem; border: 1px solid var(--line); border-radius: 10px; }
    .facts small { margin-left: 0.35rem; color: var(--muted); font-size: 0.7rem; font-weight: 400; }
    .sights { display: flex; flex-direction: column; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
    .sight { display: flex; gap: 0.6rem; align-items: center; box-sizing: border-box; width: 100%; padding: 0.25rem; border-radius: 10px; background: transparent; color: var(--ink); font-weight: 400; text-align: left; }
    button.sight:hover:not(:disabled) { background: var(--soft); }
    .sights img { flex: none; width: 4.5rem; height: 3.5rem; border-radius: 8px; object-fit: cover; }
    .sight-name { display: block; color: var(--accent-dark); font-weight: 600; }
    .sight-about { display: block; margin-top: 0.1rem; color: var(--muted); font-size: 0.8rem; }
    .empty { margin: 0; padding: 0.8rem; border: 1px dashed var(--line); border-radius: 10px; color: var(--muted); font-size: 0.85rem; }
  `,
})
export class CountryPanel {
  readonly place = input.required<Place>();
  readonly favorite = input(false);
  readonly canFavorite = input(false);
  readonly facts = input<Loadable<CountryFacts | null>>({ status: 'idle', data: null, error: '' });
  readonly factsRetry = output<void>();
  readonly sights = input<Loadable<Landmark[]>>({ status: 'idle', data: null, error: '' });
  readonly sightsRetry = output<void>();
  readonly sightPicked = output<Landmark>();
  readonly closed = output<void>();
  readonly favoriteToggled = output<void>();
}
