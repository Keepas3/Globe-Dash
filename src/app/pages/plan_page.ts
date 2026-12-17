import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CountryService } from '../core/country_service';
import { placesOf } from '../core/places';
import { notInPast, tripDates } from '../core/trip_dates';
import { TripService } from '../core/trip_service';
import { toIsoDate, tripLength } from '../core/weather';
import { StatusMessage } from '../shared/status_message';
import { TripForecast } from '../shared/trip_forecast';

export const MAX_TRIP_DAYS = 30;

@Component({
  selector: 'app-plan-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, StatusMessage, TripForecast],
  template: `
    <h1>Plan a trip</h1>

    <form class="card form" [formGroup]="form" novalidate>
      <h2>Where and when</h2>

      <app-status [status]="countries.status()" error="The country list could not be loaded." (retry)="countries.load()">
        <div class="fields">
          <label class="field">
            Country
            <select formControlName="country" [class.invalid]="show('country')">
              <option value="" disabled>Choose a country</option>
              @for (c of countries.countries(); track c.name) {
                <option [value]="c.name">{{ c.name }}</option>
              }
            </select>
            @if (show('country')) { <span class="error">Choose a country.</span> }
          </label>

          <label class="field">
            City
            <select formControlName="city" [class.invalid]="show('city')">
              <option value="" disabled>{{ cities().length ? 'Choose a city' : 'Choose a country first' }}</option>
              @for (p of cities(); track p.name) {
                <option [value]="p.name">{{ p.name }}{{ p.capital ? ' (capital)' : '' }}</option>
              }
            </select>
            @if (show('city')) { <span class="error">Choose a city.</span> }
          </label>

          <label class="field">
            Start date
            <input type="date" formControlName="start" [min]="today" [class.invalid]="show('start')" />
            @if (show('start', 'required')) { <span class="error">Choose a start date.</span> }
            @if (show('start', 'pastDate')) { <span class="error">The trip can't start in the past.</span> }
          </label>

          <label class="field">
            End date
            <input type="date" formControlName="end" [min]="form.controls.start.value || today" [class.invalid]="show('end') || rangeError()" />
            @if (show('end', 'required')) { <span class="error">Choose an end date.</span> }
            @if (show('end', 'pastDate')) { <span class="error">The trip can't end in the past.</span> }
          </label>
        </div>
      </app-status>

      @if (form.hasError('endBeforeStart')) {
        <p class="error" role="alert">The end date must be on or after the start date.</p>
      }
      @if (form.getError('tripTooLong'); as err) {
        <p class="error" role="alert">Trips can be at most {{ err.max }} days. This one is {{ err.actual }}.</p>
      }

      <div class="actions">
        <button type="button" class="ghost" [disabled]="!countries.countries().length" (click)="trip.surprise()">Surprise me</button>
        <a routerLink="/">Pick on the map instead</a>
        <button type="button" class="ghost" (click)="clear()">Clear trip</button>
      </div>
    </form>

    @if (summary(); as s) {
      <section class="card summary" aria-live="polite">
        <strong>{{ s.days }} day{{ s.days === 1 ? '' : 's' }} in {{ s.city }}, {{ s.country }}</strong>
        <span>{{ s.start | date: 'EEE d MMM' }} → {{ s.end | date: 'EEE d MMM y' }}</span>
      </section>
    }

    <app-trip-forecast [start]="dates().start" [end]="dates().end" />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 1rem; }
    h1 { margin-bottom: 0; }
    h2 { margin: 0 0 0.75rem; font-size: 1.1rem; }
    .fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: 0.75rem 1rem; }
    .field select, .field input { width: 100%; box-sizing: border-box; }
    .error { margin: 0; color: var(--error); font-size: 0.8rem; }
    p.error { margin-top: 0.75rem; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1rem; margin-top: 1rem; }
    .summary { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem 1rem; border-left: 4px solid var(--accent); }
  `,
})
export class PlanPage {
  protected readonly countries = inject(CountryService);
  protected readonly trip = inject(TripService);
  protected readonly today = toIsoDate(new Date());

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      country: [this.trip.destination() ?? '', Validators.required],
      city: [this.trip.city()?.name ?? '', Validators.required],
      start: [this.trip.start(), [Validators.required, notInPast()]],
      end: [this.trip.end(), [Validators.required, notInPast()]],
    },
    { validators: tripDates(MAX_TRIP_DAYS) },
  );

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  private readonly status = toSignal(this.form.statusChanges, { initialValue: this.form.status });

  /** Cities of the chosen country, from the team's city list. */
  protected readonly cities = computed(() => {
    const country = this.countries.countries().find((c) => c.name === this.value().country);
    return country ? placesOf(country) : [];
  });

  /** Dates for the forecast, only when both dates are valid. */
  protected readonly dates = computed(() => {
    this.status(); // re-check whenever validity changes
    const { start, end } = this.form.controls;
    const ok = start.valid && end.valid && !this.rangeError();
    return ok ? { start: start.value, end: end.value } : { start: null, end: null };
  });

  protected readonly summary = computed(() => {
    const city = this.trip.city();
    const { start, end } = this.dates();
    if (!city || !start || !end) return null;
    return { city: city.name, country: city.country, start, end, days: tripLength(start, end) };
  });

  constructor() {
    this.countries.load();

    // Form → TripService: what the user picks here is shared with the map page and saved.
    const sub = this.form.valueChanges.subscribe(() => {
      const { country, city, start, end } = this.form.getRawValue();
      if (country !== this.trip.destination()) this.trip.destination.set(country || null);
      const place = this.cities().find((p) => p.name === city) ?? null;
      if (place?.name !== this.trip.city()?.name) this.trip.city.set(place);
      this.trip.start.set(start);
      this.trip.end.set(end);
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());

    // TripService → form: "Surprise me" or a city picked on the map shows up here.
    effect(() => {
      const next = {
        country: this.trip.destination() ?? '',
        city: this.trip.city()?.name ?? '',
        start: this.trip.start(),
        end: this.trip.end(),
      };
      untracked(() => {
        const current = this.form.getRawValue();
        const changed = (Object.keys(next) as (keyof typeof next)[]).some((key) => current[key] !== next[key]);
        if (changed) this.form.patchValue(next);
      });
    });
  }

  protected rangeError(): boolean {
    return this.form.hasError('endBeforeStart') || this.form.hasError('tripTooLong');
  }

  protected show(name: 'country' | 'city' | 'start' | 'end', error?: string): boolean {
    const control = this.form.controls[name];
    const touched = control.touched || control.dirty;
    return touched && (error ? control.hasError(error) : control.invalid);
  }

  protected clear(): void {
    this.trip.destination.set(null);
    this.form.reset({ country: '', city: '', start: '', end: '' });
  }
}
