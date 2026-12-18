import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { AuthService } from '../core/auth_service';
import { CityList } from '../core/city_list';
import { CountryApiService, CountryOption, Landmark } from '../core/country_api_service';
import { CountryService } from '../core/country_service';
import { Place, distanceKm } from '../core/places';
import { CurrencyConversion, CurrencyOption, CurrencyService } from '../core/currency_service';
import { Tracker } from '../core/tracker';
import { packzupMidRangeFor } from '../core/travel_costs';
import { addDays, parseIsoDate, toIsoDate } from '../core/weather';
import { TODAY } from '../core/weather_service';
import { StatusMessage } from '../shared/status_message';
import { WeatherForecast } from '../shared/weather_forecast';

@Component({
  selector: 'app-plan-page',
  imports: [DecimalPipe, FormsModule, StatusMessage, WeatherForecast],
  templateUrl: './plan_page.html',
  styleUrl: './plan_page.css',
})
export class PlanPage {
  private readonly countryApi = inject(CountryApiService);
  private readonly currencyApi = inject(CurrencyService);
  private readonly countryService = inject(CountryService);
  private readonly cityList = inject(CityList);
  private readonly today = inject(TODAY);
  private readonly auth = inject(AuthService);

  protected readonly countries = new Tracker<CountryOption[]>();
  protected readonly landmarks = new Tracker<Landmark[]>();
  protected readonly currencies = new Tracker<CurrencyOption[]>();
  protected readonly conversion = new Tracker<CurrencyConversion>();
  protected readonly selectedCountryCode = signal('');
  protected readonly selectedCityName = signal('');
  protected readonly homeCode = linkedSignal<string | null, string>({
    source: this.auth.user,
    computation: (user) => readSaved('home-country', user),
  });
  protected readonly homeCityName = linkedSignal<string | null, string>({
    source: this.auth.user,
    computation: (user) => readSaved('home-city', user),
  });
  protected readonly validationError = signal('');
  protected readonly budgetValidationError = signal('');
  protected readonly dailyAllowance = signal<number | null>(null);

  protected readonly NaN = Number.NaN;
  protected readonly todayIso =toIsoDate(this.today());
  protected readonly startDate = signal(toIsoDate(addDays(this.today(), 1)));
  protected readonly tripDays = signal(5);
  protected readonly totalBudget = signal(1400);

  protected amount = 100;
  protected fromCurrency = 'USD';
  protected toCurrency = 'EUR';

  protected readonly selectedCountry = computed<CountryOption | null>(
    () =>
      this.countries.state().data?.find((country) => country.id === this.selectedCountryCode()) ??
      null,
  );
  
  protected readonly cities = computed<Place[]>(() => this.citiesIn(this.selectedCountry()));

  protected readonly selectedCity = computed<Place | null>(
    () => this.cities().find((city) => city.name === this.selectedCityName()) ?? null,
  );

  protected readonly weatherPlace = computed<{ name: string; lat: number; lon: number } | null>(() => {
    const city = this.selectedCity();
    if (city) return { name: city.name, lat: city.lat, lon: city.lon };
    const country = this.selectedCountry();
    if (!country || country.latitude === null || country.longitude === null) return null;
    return { name: country.capital || country.name, lat: country.latitude, lon: country.longitude };
  });

  protected readonly selectedMidRange = computed(() => {
    const country = this.selectedCountry();
    return country ? packzupMidRangeFor(country) : null;
  });

  protected readonly homeCountry = computed<CountryOption | null>(
    () => this.countries.state().data?.find((country) => country.id === this.homeCode()) ?? null,
  );

  protected readonly homeCities = computed<Place[]>(() => this.citiesIn(this.homeCountry()));

  private readonly homePlace = computed<{ name: string; lat: number; lon: number } | null>(() => {
    const city = this.homeCities().find((c) => c.name === this.homeCityName());
    if (city) return { name: city.name, lat: city.lat, lon: city.lon };
    const country = this.homeCountry();
    if (!country || country.latitude === null || country.longitude === null) return null;
    return { name: country.capital || country.name, lat: country.latitude, lon: country.longitude };
  });

  protected readonly journey = computed<Journey | null>(() => {
    const home = this.homePlace();
    const destination = this.weatherPlace();
    if (!home || !destination) return null;
    const km = distanceKm(home.lat, home.lon, destination.lat, destination.lon);
    return {
      from: home.name,
      to: destination.name,
      km: Math.round(km),
      miles: Math.round(km * MILES_PER_KM),
      flight: flightTime(km),
    };
  });

  protected readonly tripError = computed(() => tripProblem(this.startDate(), this.tripDays(), this.todayIso));

  protected readonly tripRange = computed<{ from: string; to: string } | null>(() => {
    if (this.tripError()) return null;
    return { from: this.startDate(), to: toIsoDate(addDays(parseIsoDate(this.startDate()), this.tripDays() - 1)) };
  });

  protected readonly budgetCheck = computed<{ level: 'below' | 'within' | 'above'; text: string } | null>(() => {
    const allowance = this.dailyAllowance();
    const range = this.selectedMidRange();
    const country = this.selectedCountry();
    if (allowance === null || !range || !country) return null;
    const level = allowance < range.min ? 'below' : allowance > range.max ? 'above' : 'within';
    const perDay = `${Math.round(allowance)} USD per day`;
    const typical = `${range.min}–${range.max} USD per day in ${country.name}`;
    const text = {
      below: `${perDay} is below the typical mid-range of ${typical}. Expect to travel on a tight budget.`,
      within: `${perDay} is within the typical mid-range of ${typical}.`,
      above: `${perDay} is above the typical mid-range of ${typical}, so you have room to spare.`,
    }[level];
    return { level, text };
  });

  constructor() {
    effect(() => {
      this.totalBudget();
      this.tripDays();
      untracked(() => this.calculateDailyAllowance());
    });
    this.countryService.load();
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
            this.loadLandmarks(preferred);
          }
        }),
      ),
    );
  }

  protected selectCountry(code: string): void {
    this.selectedCountryCode.set(code);
    this.selectedCityName.set('');
    this.loadLandmarks();
  }

  protected chooseHome(code: string): void {
    if (code === this.homeCode()) return;
    this.homeCode.set(code);
    save('home-country', this.auth.user(), code);
    this.chooseHomeCity('');
  }

  protected chooseHomeCity(name: string): void {
    this.homeCityName.set(name);
    save('home-city', this.auth.user(), name);
  }

  protected selectCity(name: string): void {
    this.selectedCityName.set(name);
    this.loadLandmarks();
  }

  protected loadLandmarks(country = this.selectedCountry()): void {
    if (!country) return;
    this.landmarks.run(this.countryApi.getLandmarks(country, this.selectedCity()));
  }

  protected calculateDailyAllowance(): void {
    const allowance = dailyAllowanceFor(this.totalBudget(), this.tripDays());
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

  private citiesIn(country: CountryOption | null): Place[] {
    if (!country) return [];
    return this.cityList.citiesOfIso(country.iso2Code).filter((p) => !(p.capital && p.population === null && p.name === p.country));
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


export const MAX_TRIP_DAYS = 60;

function readSaved(name: string, user: string | null): string {
  if (!user) return '';
  try {
    return localStorage.getItem(`${name}:${user}`) ?? '';
  } catch {
    return '';
  }
}

function save(name: string, user: string | null, value: string): void {
  if (!user) return;
  try {
    if (value) localStorage.setItem(`${name}:${user}`, value);
    else localStorage.removeItem(`${name}:${user}`);
  } catch {
    return;
  }
}

const MILES_PER_KM = 0.621371;
const CRUISE_KMH = 850;
const TAKEOFF_AND_LANDING_HOURS = 0.5;
const NO_FLIGHT_BELOW_KM = 150;

export interface Journey {
  from: string;
  to: string;
  km: number;
  miles: number;
  flight: string | null;
}

export function flightTime(km: number): string | null {
  if (km < NO_FLIGHT_BELOW_KM) return null;
  const minutes = Math.round(((km / CRUISE_KMH + TAKEOFF_AND_LANDING_HOURS) * 60) / 10) * 10;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : hours === 0 ? `${rest} min` : `${hours} h ${rest} min`;
}

export function tripProblem(start: string, days: number, today: string): string {
  if (!start || Number.isNaN(parseIsoDate(start).getTime())) return 'Choose the date you are leaving.';
  if (start < today) return 'The leaving date cannot be in the past.';
  if (!Number.isInteger(days) || days < 1 || days > MAX_TRIP_DAYS) {
    return `Enter a whole number of days from 1 to ${MAX_TRIP_DAYS}.`;
  }
  return '';
}

export function dailyAllowanceFor(totalBudget: number, tripDays: number): number | null {
  if (!Number.isFinite(totalBudget) || totalBudget < 0) return null;
  if (!Number.isFinite(tripDays) || tripDays <= 0) return null;
  return totalBudget / tripDays;
}
