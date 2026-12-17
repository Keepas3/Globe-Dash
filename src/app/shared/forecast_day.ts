import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { ForecastDay, TempUnit } from '../core/weather';
import { TemperaturePipe, WeatherPipe } from './weather_pipes';

/** One row of a forecast. Click it to show that day's rain and wind. */
@Component({
  selector: 'app-forecast-day',
  imports: [DatePipe, TemperaturePipe, WeatherPipe],
  template: `
    <button type="button" class="row" [class.open]="open()" [attr.aria-expanded]="open()" (click)="toggled.emit(day())">
      <span class="date"><strong>{{ day().date | date: 'EEE' }}</strong> {{ day().date | date: 'd MMM' }}</span>
      <span class="icon" aria-hidden="true">{{ day().code | weather: 'icon' }}</span>
      <span class="label">{{ day().code | weather }}</span>
      <span class="temps"><strong>{{ day().max | temperature: unit() }}</strong> {{ day().min | temperature: unit() }}</span>
    </button>
    @if (open()) {
      <dl class="details">
        <div><dt>Chance of rain</dt><dd>{{ day().rainChance === null ? 'n/a' : day().rainChance + '%' }}</dd></div>
        <div><dt>Rain</dt><dd>{{ day().rainMm }} mm</dd></div>
        <div><dt>Wind</dt><dd>up to {{ day().windKmh }} km/h</dd></div>
      </dl>
    }
  `,
  styles: `
    :host { display: block; border-bottom: 1px solid var(--line); }
    :host(:last-child) { border-bottom: 0; }
    .row { display: grid; grid-template-columns: 5.2rem 1.6rem minmax(0, 1fr) auto; align-items: center; gap: 0.4rem; width: 100%; padding: 0.45rem 0.25rem; border-radius: 0; background: none; color: var(--ink); text-align: left; }
    .row:hover:not(:disabled), .row.open { background: var(--soft); }
    .date { font-size: 0.85rem; white-space: nowrap; }
    .icon { font-size: 1.2rem; text-align: center; }
    .label { overflow: hidden; color: var(--muted); font-size: 0.85rem; text-overflow: ellipsis; white-space: nowrap; }
    .temps { font-size: 0.9rem; white-space: nowrap; }
    .temps strong { margin-right: 0.2rem; }
    .details { display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; margin: 0; padding: 0.2rem 0.5rem 0.6rem; background: var(--soft); }
    dt { color: var(--muted); font-size: 0.72rem; }
    dd { margin: 0; font-size: 0.85rem; font-weight: 600; }
  `,
})
export class ForecastDayRow {
  readonly day = input.required<ForecastDay>();
  readonly unit = input<TempUnit>('C');
  readonly open = input(false);
  readonly toggled = output<ForecastDay>();
}
