import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, untracked } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Tracker } from '../core/tracker';
import { ForecastDay, TripWeather, describeWeather, parseIsoDate } from '../core/weather';
import { WeatherService } from '../core/weather_service';
import { StatusMessage } from './status_message';

@Component({
  selector: 'app-weather-forecast',
  imports: [DatePipe, StatusMessage],
  template: `
    <div class="unit">
      <button type="button" class="ghost" (click)="weather.toggleUnit()" [attr.aria-label]="'Show temperatures in °' + other()">
        Show °{{ other() }}
      </button>
    </div>

    <app-status [status]="forecast.state().status" [error]="forecast.state().error" (retry)="load()">
      @if (forecast.state().data; as data) {
        @if (data.later.length) {
          <p class="later" role="note">
            @if (data.days.length) {
              Forecasts only reach {{ date(data.lastDate) | date: 'MMM d' }}, so
              {{ data.later.length === 1 ? '1 day' : data.later.length + ' days' }} of your trip
              ({{ date(data.later[0]) | date: 'MMM d' }} onward) cannot be forecast yet.
            } @else {
              Forecasts only reach {{ date(data.lastDate) | date: 'MMM d' }}, so your trip is too far ahead to forecast yet.
              Check again closer to {{ date(data.later[0]) | date: 'MMM d' }}.
            }
          </p>
        }
        <ul>
          @for (day of data.days; track day.date) {
            <li>
              <span class="day">{{ date(day.date) | date: 'EEE d' }}</span>
              <span class="icon" [title]="describe(day).label">{{ describe(day).icon }}</span>
              <span class="label">{{ describe(day).label }}</span>
              <span class="temps"><strong>{{ temp(day.max) }}°</strong> / {{ temp(day.min) }}°</span>
              <span class="rain">{{ day.rainChance === null ? '' : day.rainChance + '% rain' }}</span>
            </li>
          }
        </ul>
      }
    </app-status>
  `,
  styles: `
    :host { display: block; }
    .unit { display: flex; justify-content: flex-end; margin-bottom: 0.4rem; }
    .unit button { padding: 0.15rem 0.6rem; font-size: 0.8rem; }
    .later { margin: 0 0 0.6rem; padding: 0.5rem 0.7rem; border-radius: 10px; background: var(--soft); color: var(--muted); font-size: 0.85rem; }
    ul { display: grid; gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: 3.5rem 1.6rem 1fr auto; align-items: center; gap: 0.4rem; padding: 0.4rem 0.6rem; border: 1px solid var(--line); border-radius: 10px; font-size: 0.85rem; }
    .day { font-weight: 600; }
    .icon { font-size: 1.2rem; }
    .label { color: var(--muted); }
    .temps { text-align: right; white-space: nowrap; }
    .rain { grid-column: 3 / 5; color: var(--muted); font-size: 0.75rem; text-align: right; }
    .rain:empty { display: none; }
  `,
})
export class WeatherForecast {
  protected readonly weather = inject(WeatherService);

  readonly lat = input.required<number>();
  readonly lon = input.required<number>();
  readonly from = input<string | null>(null);
  readonly to = input<string | null>(null);

  protected readonly forecast = new Tracker<TripWeather>();

  constructor() {
    effect(() => {
      this.lat();
      this.lon();
      this.from();
      this.to();
      untracked(() => this.load());
    });
  }

  protected load(): void {
    this.forecast.run(this.request());
  }

  private request(): Observable<TripWeather> {
    const from = this.from();
    const to = this.to();
    if (from && to) return this.weather.trip(this.lat(), this.lon(), from, to);
    return this.weather.week(this.lat(), this.lon()).pipe(map((days) => ({ days, later: [], lastDate: this.weather.lastDate() })));
  }

  protected other(): string {
    return this.weather.unit() === 'C' ? 'F' : 'C';
  }

  protected temp(celsius: number): number {
    return Math.round(this.weather.unit() === 'C' ? celsius : (celsius * 9) / 5 + 32);
  }

  protected date(iso: string): Date {
    return parseIsoDate(iso);
  }

  protected describe(day: ForecastDay): { label: string; icon: string } {
    return describeWeather(day.code);
  }
}
