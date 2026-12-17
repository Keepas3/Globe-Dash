import { Component, DestroyRef, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { Tracker } from '../core/tracker';
import { ForecastDay } from '../core/weather';
import { WeatherService } from '../core/weather_service';
import { ForecastDayRow } from './forecast_day';
import { StatusMessage } from './status_message';
import { TemperaturePipe } from './weather_pipes';

@Component({
  selector: 'app-weather-forecast',
  imports: [ForecastDayRow, StatusMessage, TemperaturePipe],
  template: `
    <div class="top">
      <span class="summary">
        @if (range(); as r) {
          Next 7 days: {{ r.low | temperature: weather.unit() }} to {{ r.high | temperature: weather.unit() }}
        }
      </span>
      <button type="button" class="ghost unit" (click)="weather.toggleUnit()" [attr.aria-label]="'Show temperatures in °' + otherUnit()">
        °{{ otherUnit() }}
      </button>
    </div>

    <app-status [status]="forecast.state().status" [error]="forecast.state().error" (retry)="load()">
      <div class="days">
        @for (day of days(); track day.date) {
          <app-forecast-day [day]="day" [unit]="weather.unit()" [open]="day.date === openDate()" (toggled)="toggle($event)" />
        } @empty {
          <p class="hint">No forecast is available for this place.</p>
        }
      </div>
    </app-status>
  `,
  styles: `
    :host { display: block; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.4rem; }
    .summary { font-size: 0.85rem; }
    .unit { padding: 0.2rem 0.6rem; font-size: 0.8rem; }
    .days { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
    .hint { margin: 0; padding: 0.6rem; }
  `,
})
export class WeatherForecast {
  protected readonly weather = inject(WeatherService);

  readonly lat = input.required<number>();
  readonly lon = input.required<number>();

  protected readonly forecast = new Tracker<ForecastDay[]>();
  protected readonly days = computed(() => this.forecast.state().data ?? []);
  protected readonly otherUnit = computed(() => (this.weather.unit() === 'C' ? 'F' : 'C'));
  protected readonly range = computed(() => {
    const days = this.days();
    if (!days.length) return null;
    return { low: Math.min(...days.map((d) => d.min)), high: Math.max(...days.map((d) => d.max)) };
  });

  protected readonly openDate = linkedSignal<{ lat: number; lon: number }, string | null>({
    source: () => ({ lat: this.lat(), lon: this.lon() }),
    computation: () => null,
  });

  constructor() {
    effect(() => {
      this.lat();
      this.lon();
      untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.forecast.reset());
  }

  load(): void {
    this.forecast.run(this.weather.week(this.lat(), this.lon()));
  }

  protected toggle(day: ForecastDay): void {
    this.openDate.update((open) => (open === day.date ? null : day.date));
  }
}
