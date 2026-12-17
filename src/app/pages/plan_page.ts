import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { CountryApiService, CountryOption, Landmark } from '../core/country_api_service';
import { CurrencyConversion, CurrencyOption, CurrencyService } from '../core/currency_service';
import { Tracker } from '../core/tracker';
import { packzupMidRangeFor } from '../core/travel_costs';
import { StatusMessage } from '../shared/status_message';

@Component({
  selector: 'app-plan-page',
  imports: [DecimalPipe, FormsModule, StatusMessage],
  templateUrl: './plan_page.html',
  styleUrl: './plan_page.css',
})
export class PlanPage {
  private readonly countryApi = inject(CountryApiService);
  private readonly currencyApi = inject(CurrencyService);

  protected readonly countries = new Tracker<CountryOption[]>();
  protected readonly landmarks = new Tracker<Landmark[]>();
  protected readonly currencies = new Tracker<CurrencyOption[]>();
  protected readonly conversion = new Tracker<CurrencyConversion>();
  protected readonly selectedCountryCode = signal('');
  protected readonly validationError = signal('');
  protected readonly budgetValidationError = signal('');
  protected readonly dailyAllowance = signal<number | null>(null);

  protected totalBudget = 1400;
  protected tripDays = 7;
  protected amount = 100;
  protected fromCurrency = 'USD';
  protected toCurrency = 'EUR';

  protected readonly selectedCountry = computed<CountryOption | null>(
    () =>
      this.countries.state().data?.find((country) => country.id === this.selectedCountryCode()) ??
      null,
  );

  protected readonly selectedMidRange = computed(() => {
    const country = this.selectedCountry();
    return country ? packzupMidRangeFor(country) : null;
  });

  constructor() {
    this.loadCountries();
    this.loadCurrencies();
  }

  protected loadCountries(): void {
    this.countries.run(
      this.countryApi.getCountries().pipe(
        tap((countries) => {
          const preferred = countries.find((country) => country.id === 'USA') ?? countries[0];
          if (preferred && !this.selectedCountryCode()) {
            this.selectedCountryCode.set(preferred.id);
            this.loadLandmarks(preferred.name);
          }
        }),
      ),
    );
  }

  protected selectCountry(code: string): void {
    this.selectedCountryCode.set(code);
    this.loadLandmarks();
  }

  protected loadLandmarks(countryName = this.selectedCountry()?.name): void {
    if (!countryName) return;
    this.landmarks.run(this.countryApi.getLandmarks(countryName));
  }

  protected calculateDailyAllowance(): void {
    const allowance = dailyAllowanceFor(this.totalBudget, this.tripDays);
    if (allowance === null) {
      this.dailyAllowance.set(null);
      this.budgetValidationError.set(
        'Enter a total budget of zero or more and a trip length greater than zero days.',
      );
      return;
    }
    this.budgetValidationError.set('');
    this.dailyAllowance.set(allowance);
  }

  protected loadCurrencies(): void {
    this.currencies.run(
      this.currencyApi.getCurrencies().pipe(
        tap((currencies) => {
          if (!currencies.some((currency) => currency.code === this.fromCurrency)) {
            this.fromCurrency = currencies[0]?.code ?? '';
          }
          if (!currencies.some((currency) => currency.code === this.toCurrency)) {
            this.toCurrency = currencies[1]?.code ?? currencies[0]?.code ?? '';
          }
          this.convert();
        }),
      ),
    );
  }

  protected swapCurrencies(): void {
    [this.fromCurrency, this.toCurrency] = [this.toCurrency, this.fromCurrency];
    this.convert();
  }

  protected convert(): void {
    if (!Number.isFinite(this.amount) || this.amount < 0) {
      this.validationError.set('Enter an amount of zero or more.');
      return;
    }
    if (!this.fromCurrency || !this.toCurrency) {
      this.validationError.set('Choose both currencies.');
      return;
    }
    this.validationError.set('');
    this.conversion.run(this.currencyApi.convert(this.amount, this.fromCurrency, this.toCurrency));
  }
}


export function dailyAllowanceFor(totalBudget: number, tripDays: number): number | null {
  if (!Number.isFinite(totalBudget) || totalBudget < 0) return null;
  if (!Number.isFinite(tripDays) || tripDays <= 0) return null;
  return totalBudget / tripDays;
}
