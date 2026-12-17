import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, input, untracked } from '@angular/core';
import { Place } from '../core/places';
import { Tracker } from '../core/tracker';
import { TripService } from '../core/trip_service';
import { TripWeather } from '../core/weather';
import { WeatherService } from '../core/weather_service';
import { ForecastDayRow } from './forecast_day';
import { StatusMessage } from './status_message';
import { TemperaturePipe } from './weather_pipes';

const RAINY = 50;

@Component({
  selector: 'app-trip-forecast',
  imports: [DatePipe, ForecastDayRow, StatusMessage, TemperaturePipe],
  template: `
    <section class="card">
      <div class="top">
        <h2>Weather@if (target(); as t) { in {{ t.name }} }</h2>
        <button type="button" class="ghost unit" (click)="weather.toggleUnit()" [attr.aria-label]="'Show temperatures in °' + otherUnit()">
          °{{ otherUnit() }}
        </button>
      </div>

      @if (!target()) {
        <p class="hint">Pick a destination city to see its weather.</p>
      } @else if (!hasDates()) {
        <p class="hint">Choose your travel dates to see the forecast for them.</p>
      } @else {
        <app-status [status]="tripWeather.state().status" [error]="tripWeather.state().error" (retry)="load()">
          @if (tripWeather.state().data; as trip) {
            @if (trip.days.length) {
              <p class="summary">
                {{ low() | temperature: weather.unit() }} to {{ high() | temperature: weather.unit() }} ·
                @switch (rainyDays()) {
                  @case (0) { no rainy days expected }
                  @case (1) { 1 rainy day, pack an umbrella }
                  @default { {{ rainyDays() }} rainy days, pack an umbrella }
                }
              </p>
              <div class="days">
                @for (day of trip.days; track day.date) {
                  <app-forecast-day [day]="day" [unit]="weather.unit()" />
                }
              </div>
            }
            @if (trip.later.length) {
              <p class="note">
                Forecasts only go 16 days ahead, up to {{ trip.lastDate | date: 'd MMMM' }}.
                @if (trip.days.length) {
                  The other {{ trip.later.length }} day{{ trip.later.length === 1 ? '' : 's' }} of your trip will show closer to the date.
                } @else {
                  Your trip is too far away for a forecast yet. Check back closer to the date.
                }
              </p>
            }
          }
        </app-status>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.5rem; }
    h2 { margin: 0; font-size: 1.1rem; }
    .unit { padding: 0.2rem 0.6rem; font-size: 0.8rem; }
    .summary { margin: 0 0 0.5rem; }
    .days { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
    .note { margin: 0.6rem 0 0; padding: 0.5rem 0.7rem; border-left: 3px solid var(--accent); background: var(--soft); font-size: 0.9rem; }
    .hint { margin: 0; }
  `,
})
export class TripForecast {
  protected readonly weather = inject(WeatherService);
  private readonly trip = inject(TripService);

  readonly start = input<string | null | undefined>(null);
  readonly end = input<string | null | undefined>(null);
  readonly place = input<Place | null>(null);

  protected readonly tripWeather = new Tracker<TripWeather>();
  protected readonly target = computed(() => this.place() ?? this.trip.city());
  protected readonly hasDates = computed(() => {
    const start = this.start();
    const end = this.end();
    return !!start && !!end && end >= start;
  });
  protected readonly otherUnit = computed(() => (this.weather.unit() === 'C' ? 'F' : 'C'));

  private readonly days = computed(() => this.tripWeather.state().data?.days ?? []);
  protected readonly low = computed(() => Math.min(...this.days().map((d) => d.min)));
  protected readonly high = computed(() => Math.max(...this.days().map((d) => d.max)));
  protected readonly rainyDays = computed(() => this.days().filter((d) => (d.rainChance ?? 0) >= RAINY).length);

  constructor() {
    effect(() => {
      this.target();
      this.start();
      this.end();
      untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.tripWeather.reset());
  }

  load(): void {
    const place = this.target();
    const start = this.start();
    const end = this.end();
    if (!place || !start || !end || end < start) {
      this.tripWeather.reset();
      return;
    }
    this.tripWeather.run(this.weather.trip(place.lat, place.lon, start, end));
  }
}
