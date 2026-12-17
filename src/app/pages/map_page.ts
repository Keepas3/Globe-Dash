import { Component, computed, inject } from '@angular/core';
import { CountryService } from '../core/country_service';
import { Favorites } from '../core/favorites';
import { Place, placesOf } from '../core/places';
import { SavedPlaces } from '../core/saved_places';
import { TripService } from '../core/trip_service';
import { CountryPanel } from '../shared/country_panel';
import { PlaceSearch } from '../shared/place_search';
import { StatusMessage } from '../shared/status_message';
import { WorldMap } from '../shared/world_map';

@Component({
  selector: 'app-map-page',
  imports: [WorldMap, CountryPanel, PlaceSearch, StatusMessage],
  template: `
    <h1>World map</h1>

    <div class="bar">
      <button type="button" [disabled]="!countries.countries().length" (click)="trip.surprise()">Surprise me</button>
      <app-place-search />
    </div>

    <p class="hint">
      @if (trip.destination(); as name) {
        {{ name }} selected. Click a city dot to open its panel.
      } @else {
        Click any country on the map.
      }
    </p>

    <div class="layout" [class.with-panel]="trip.city()">
      <app-status [status]="countries.status()" error="The map could not be loaded." (retry)="countries.load()">
        <app-world-map
          [(selected)]="trip.destination"
          [cities]="places()"
          [activeCity]="trip.city()"
          [favorites]="favorites.places()"
          (citySelected)="trip.pick($event)"
        />
      </app-status>

      @if (trip.city(); as chosen) {
        <app-country-panel
          [place]="chosen"
          [favorite]="favorites.has(chosen)"
          [canFavorite]="favorites.available()"
          (favoriteToggled)="favorites.toggle(chosen)"
          (closed)="trip.city.set(null)"
        />
      }
    </div>
  `,
  styles: `
    .bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
    @media (min-width: 700px) {
      .layout.with-panel { grid-template-columns: minmax(0, 1fr) 320px; }
      app-country-panel { height: 70vh; min-height: 320px; }
    }
  `,
})
export class MapPage {
  protected readonly countries = inject(CountryService);
  protected readonly trip = inject(TripService);
  protected readonly favorites = inject(Favorites);
  private readonly saved = inject(SavedPlaces);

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
  }
}
