import { Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CountryApiService, Landmark } from '../core/country_api_service';
import { CountryFacts, CountryFactsService } from '../core/country_facts';
import { CountryService } from '../core/country_service';
import { Favorites } from '../core/favorites';
import { Place, placesOf } from '../core/places';
import { SavedPlaces } from '../core/saved_places';
import { Tracker } from '../core/tracker';
import { TripService } from '../core/trip_service';
import { CountryPanel } from '../shared/country_panel';
import { PlaceSearch } from '../shared/place_search';
import { StatusMessage } from '../shared/status_message';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [RouterLink, WorldMap, CountryPanel, PlaceSearch, StatusMessage],
  template: `
    <header class="page-head">
      <h1>World map</h1>
      <p class="hint">
        @if (trip.destination(); as name) {
          {{ name }} selected. Click a city dot to open its panel.
        } @else {
          Click any country on the map, search for a city, or select Surprise me.
        }
      </p>
    </header>

    <div class="bar card">
      <button type="button" [disabled]="!countries.countries().length" (click)="trip.surprise()">Surprise me</button>
      <app-place-search />
    </div>

    <div class="layout" [class.with-panel]="trip.city()">
      <app-status [status]="countries.status()" error="The map could not be loaded." (retry)="countries.load()">
        <app-world-map
          #map
          [(selected)]="trip.destination"
          [cities]="places()"
          [activeCity]="trip.city()"
          [favorites]="favorites.places()"
          [sights]="sights.state().data ?? []"
          (citySelected)="trip.pick($event)"
        />
      </app-status>

      @if (trip.city(); as chosen) {
        <app-country-panel
          [place]="chosen"
          [favorite]="favorites.has(chosen)"
          [canFavorite]="favorites.available()"
          [sights]="sights.state()"
          [facts]="facts.state()"
          (sightsRetry)="loadSights(chosen)"
          (sightPicked)="map.showSight($event)"
          (factsRetry)="loadFacts(chosen.country)"
          (favoriteToggled)="favorites.toggle(chosen)"
          (closed)="trip.city.set(null)"
        />
      }
    </div>
    <p class="caption">Click the map once to zoom with the scroll wheel. There's nothing in Antarctica, so don't bother checking for life.</p>

    <section class="favorites card">
      <h2>Your favorite cities</h2>
      @if (!favorites.available()) {
        <p class="hint"><a routerLink="/login">Log in</a> to keep favorite cities here. Press ☆ in a city's panel to add one.</p>
      } @else if (!favorites.places().length) {
        <p class="hint">No favorites yet. Pick a city and press ☆ in its panel to keep it here.</p>
      } @else {
        <ul>
          @for (place of favorites.places(); track place.name + place.country) {
            <li>
              <button type="button" class="ghost chip" (click)="show(place)">
                <span class="star">★</span> {{ place.name }} <span class="where">{{ place.country }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .page-head { margin-bottom: 0.9rem; }
    .page-head h1 { margin: 0; }
    .page-head .hint { margin: 0.15rem 0 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem; margin-bottom: 1rem; padding: 0.75rem 1rem; }
    .layout { --map-height: clamp(320px, 75vh, 820px); display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
    .caption { margin: 0.5rem 0 0; color: var(--muted); font-size: 0.8rem; }
    .favorites { margin-top: 1.5rem; }
    .favorites h2 { margin: 0 0 0.6rem; font-size: 1.1rem; }
    .favorites .hint { margin: 0; }
    ul { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
    .star { color: #d99a00; }
    .where { margin-left: 0.3rem; color: var(--muted); font-size: 0.8rem; }
    @media (min-width: 700px) {
      .layout.with-panel { grid-template-columns: minmax(0, 1fr) 320px; }
      app-country-panel { height: var(--map-height); }
    }
  `,
})
export class MapPage {
  protected readonly countries = inject(CountryService);
  protected readonly trip = inject(TripService);
  protected readonly favorites = inject(Favorites);
  private readonly saved = inject(SavedPlaces);
  private readonly api = inject(CountryApiService);
  private readonly factsApi = inject(CountryFactsService);
  protected readonly sights = new Tracker<Landmark[]>();
  protected readonly facts = new Tracker<CountryFacts | null>();

  protected readonly places = computed<Place[]>(() => {
    const selected = this.countries.countries().find((c) => c.name === this.trip.destination());
    if (!selected) return [];
    const places = placesOf(selected);
    const extra = [...this.saved.places(), this.trip.city()].filter((p): p is Place => !!p && p.country === selected.name);
    for (const place of extra) {
      if (!places.some((p) => p.name === place.name)) places.push(place);
    }
    return places;
  });

  constructor() {
    this.countries.load();
    effect(() => {
      const city = this.trip.city();
      untracked(() => (city ? this.loadSights(city) : this.sights.reset()));
    });
    const country = computed(() => this.trip.city()?.country ?? null);
    effect(() => {
      const name = country();
      untracked(() => (name ? this.loadFacts(name) : this.facts.reset()));
    });
  }

  protected loadFacts(country: string): void {
    this.facts.run(this.factsApi.factsOf(country));
  }

  protected loadSights(city: Place): void {
    this.sights.run(this.api.getCityLandmarks(city));
  }

  protected show(place: Place): void {
    this.trip.pick(place);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
