import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { PlaceService, SearchResult } from '../core/place_service';
import { SavedPlaces } from '../core/saved_places';
import { Tracker } from '../core/tracker';
import { TripService } from '../core/trip_service';
import { StatusMessage } from './status_message';

@Component({
  selector: 'app-place-search',
  imports: [DecimalPipe, StatusMessage],
  template: `
    <label class="field">
      Search any city
      <input type="search" placeholder="e.g. Honolulu, Venice, Phuket" autocomplete="off" [value]="text()" (input)="type($event)" />
    </label>

    @if (results.state().status !== 'idle') {
      <div class="results card">
        <app-status [status]="results.state().status" [error]="results.state().error" (retry)="search(text())">
          @for (result of results.state().data; track $index) {
            <button type="button" class="ghost result" (click)="pick(result)">
              <strong>{{ result.name }}</strong>
              <span>{{ result.detail }}@if (result.population) { · {{ result.population | number }} people }</span>
            </button>
          } @empty {
            <p class="hint">No places found.</p>
          }
        </app-status>
      </div>
    }

    @if (note()) {
      <p class="note" role="status">{{ note() }}</p>
    }
  `,
  styles: `
    :host { display: block; position: relative; flex: 1 1 240px; max-width: 360px; }
    input { width: 100%; box-sizing: border-box; }
    .results { position: absolute; z-index: 2000; top: 100%; left: 0; right: 0; display: grid; gap: 0.25rem; max-height: 320px; overflow-y: auto; margin-top: 0.25rem; padding: 0.5rem; }
    .result { display: flex; flex-direction: column; align-items: flex-start; text-align: left; }
    .result span { color: var(--muted); font-size: 0.8rem; }
    .hint { margin: 0; }
    .note { margin: 0.35rem 0 0; color: var(--error); font-size: 0.85rem; }
  `,
})
export class PlaceSearch {
  private readonly places = inject(PlaceService);
  private readonly trip = inject(TripService);
  private readonly saved = inject(SavedPlaces);
  private readonly typed = new Subject<string>();

  protected readonly text = signal('');
  protected readonly note = signal('');
  protected readonly results = new Tracker<SearchResult[]>();

  constructor() {
    this.typed.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed()).subscribe((query) => this.search(query));
  }

  protected type(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    this.note.set('');
    this.typed.next(value.trim());
  }

  protected search(query: string): void {
    const trimmed = query.trim();
    if (trimmed.length < 2) this.results.reset();
    else this.results.run(this.places.search(trimmed));
  }

  protected pick(result: SearchResult): void {
    const { name, country, lat, lon, population } = result;
    if (country) {
      const place = { name, country, lat, lon, population, capital: false };
      this.saved.add(place);
      this.trip.pick(place);
    } else this.note.set(`${name} is in a place that is not on this map.`);
    this.text.set('');
    this.results.reset();
    this.typed.next('');
  }
}
