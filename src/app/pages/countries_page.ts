import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Country, CountryService } from '../core/country_service';
import { CityList } from '../core/city_list';
import { Favorites } from '../core/favorites';
import { Place } from '../core/places';
import { TripService } from '../core/trip_service';
import { StatusMessage } from '../shared/status_message';

type SortKey = 'name' | 'population' | 'continent';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

@Component({
  selector: 'app-countries-page',
  imports: [DecimalPipe, RouterLink, StatusMessage],
  template: `
    <header class="page-head">
      <h1>Countries</h1>
      <p class="hint">Find any country, then open it to see its cities.</p>
    </header>

    <app-status [status]="countryService.status()" error="The countries could not be loaded." (retry)="countryService.load()">
      @if (sortKey() === 'name') {
        <nav class="letters" aria-label="Jump to a letter">
          <span class="meta">Countries that start with:</span>
          @for (letter of letters; track letter) {
            <button type="button" class="letter" [disabled]="!firstRows().has(letter)" (click)="jump(letter)">{{ letter }}</button>
          }
        </nav>
      }

      <div class="bar">
        <label class="field">
          Continent
          <select (change)="continent.set(text($event))">
            <option value="">All continents</option>
            @for (name of continents(); track name) {
              <option [value]="name">{{ name }}</option>
            }
          </select>
        </label>
        <label class="field grow">
          Search by name
          <input type="search" placeholder="Search..." autocomplete="off" [value]="query()" (input)="query.set(text($event))" />
        </label>
      </div>

      <p class="count" role="status">Showing {{ shown().length }} of {{ countryService.countries().length }} countries</p>

      @if (shown().length) {
        <div class="table-wrap card">
          <table>
            <thead>
              <tr>
                <th scope="col" class="num">#</th>
                <th scope="col" [attr.aria-sort]="ariaSort('name')">
                  <button type="button" class="sort" (click)="sortOn('name')">Country <span class="arrow">{{ arrow('name') }}</span></button>
                </th>
                <th scope="col" class="right" [attr.aria-sort]="ariaSort('population')">
                  <button type="button" class="sort" (click)="sortOn('population')">Population <span class="arrow">{{ arrow('population') }}</span></button>
                </th>
                <th scope="col" class="region" [attr.aria-sort]="ariaSort('continent')">
                  <button type="button" class="sort" (click)="sortOn('continent')">Continent <span class="arrow">{{ arrow('continent') }}</span></button>
                </th>
                <th scope="col" class="chev"><span class="sr-only">Cities</span></th>
              </tr>
            </thead>
            <tbody>
              @for (country of shown(); track country.name; let i = $index) {
                <tr class="row" [class.open]="open() === country.name" [attr.id]="'row-' + i" (click)="toggle(country)">
                  <td class="num">{{ i + 1 }}</td>
                  <td>
                    <button type="button" class="link" [attr.aria-expanded]="open() === country.name">
                      <span class="country-name">{{ country.name }}</span>
                    </button>
                  </td>
                  <td class="right pop">{{ country.population === null ? 'n/a' : (country.population | number) }}</td>
                  <td class="region">{{ country.continent }}</td>
                  <td class="chev"><span class="chevron" aria-hidden="true">▾</span></td>
                </tr>
                @if (open() === country.name) {
                  <tr class="detail">
                    <td colspan="5">
                      <div class="cities" role="region" [attr.aria-label]="'Cities in ' + country.name">
                        <div class="cities-head">
                          <span class="meta">Cities in {{ country.name }}</span>
                          <button type="button" class="ghost small" (click)="showCountry(country)">Show country on map</button>
                        </div>
                        <ul class="city-list">
                          @for (city of cities(); track city.name) {
                            <li>
                              <button type="button" class="city" (click)="showCity(city)">
                                <span class="city-name">
                                  {{ city.name }}
                                  @if (isFavorite(city)) {
                                    <span class="fav" title="Your favorite">★</span>
                                  }
                                  @if (city.capital) {
                                    <span class="badge">Capital</span>
                                  }
                                </span>
                                <span class="meta">{{ city.population === null ? 'Population n/a' : (city.population | number) + ' people' }}</span>
                              </button>
                            </li>
                          }
                        </ul>
                        <p class="meta note">Can't see your city? Use <a routerLink="/">Search any city</a> on the map page.</p>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="empty card">No countries match your search. Try a shorter name or choose All continents.</p>
      }
    </app-status>
  `,
  styles: `
    .page-head { margin-bottom: 0.9rem; }
    .page-head h1 { margin: 0; }
    .page-head .hint { margin: 0.15rem 0 0; }
    .letters { display: flex; flex-wrap: wrap; align-items: center; gap: 0.1rem 0.15rem; margin-bottom: 0.9rem; }
    .letters .meta { margin-right: 0.4rem; }
    .letter { min-width: 1.6rem; padding: 0.15rem 0.3rem; background: transparent; color: var(--accent-dark); font-weight: 600; text-decoration: underline; }
    .letter:hover:not(:disabled) { background: var(--soft); color: var(--accent-dark); }
    .letter:disabled { background: transparent; color: #aab8c0; text-decoration: none; }
    .bar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.75rem; }
    .bar select { width: 100%; box-sizing: border-box; }
    .bar label { flex: 1 1 150px; }
    .bar .grow { flex: 2 1 240px; }
    .bar input { width: 100%; box-sizing: border-box; }
    @media (min-width: 700px) {
      .bar { position: sticky; top: 3.4rem; z-index: 16; margin: 0 0 0.5rem; padding: 0.5rem 0; background: #f6f9fa; }
      .bar label { flex: 0 0 auto; }
      .bar .grow { flex: 0 1 280px; }
      .bar select { width: auto; }
    }
    .count { margin: 0 0 0.5rem; color: var(--muted); font-size: 0.85rem; }
    .table-wrap { padding: 0; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.55rem 0.9rem; border-bottom: 1px solid var(--line); text-align: left; }
    thead th { background: var(--soft); border-bottom: 2px solid var(--line); white-space: nowrap; }
    tbody tr:last-child td { border-bottom: 0; }
    .num { width: 3rem; color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
    .right { text-align: right; }
    .pop { font-weight: 600; color: var(--accent-dark); font-variant-numeric: tabular-nums; }
    .region { color: var(--muted); }
    .chev { width: 2rem; text-align: center; }
    .row { cursor: pointer; scroll-margin-top: 8rem; }
    .row:hover, .row.open { background: var(--soft); }
    .row.open td { border-bottom-color: transparent; }
    .chevron { display: inline-block; color: var(--muted); transition: transform 0.15s; }
    .open .chevron { transform: rotate(180deg); }
    .sort { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0; background: transparent; color: var(--ink); font-weight: 700; }
    .sort:hover:not(:disabled) { background: transparent; color: var(--accent-dark); }
    .arrow { color: var(--muted); font-size: 0.75rem; }
    .link { padding: 0; background: transparent; color: var(--accent-dark); font-weight: 600; text-align: left; }
    .link:hover:not(:disabled) { background: transparent; text-decoration: underline; }
    .meta { color: var(--muted); font-size: 0.8rem; }
    .detail td { padding: 0 0.9rem 1rem; background: var(--soft); }
    .cities-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.6rem; }
    .small { padding: 0.25rem 0.7rem; font-size: 0.8rem; }
    .city-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
    .city { display: flex; flex-direction: column; gap: 0.1rem; box-sizing: border-box; width: 100%; height: 100%; padding: 0.55rem 0.75rem; border: 1px solid var(--line); border-radius: 10px; background: #fff; color: var(--ink); text-align: left; }
    .city:hover:not(:disabled) { border-color: var(--accent); background: #fff; }
    .city-name { font-weight: 600; }
    .fav { color: #f5b301; }
    .badge { margin-left: 0.3rem; padding: 0.05rem 0.45rem; border-radius: 999px; background: var(--accent); color: #fff; font-size: 0.7rem; font-weight: 500; }
    .note { margin: 0.7rem 0 0; }
    .empty { margin: 0; color: var(--muted); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    @media (max-width: 600px) {
      .region { display: none; }
      th, td { padding: 0.55rem 0.6rem; }
    }
  `,
})
export class CountriesPage {
  protected readonly countryService = inject(CountryService);
  private readonly trip = inject(TripService);
  private readonly router = inject(Router);
  private readonly favorites = inject(Favorites);
  private readonly cityList = inject(CityList);

  protected readonly letters = LETTERS;
  protected readonly query = signal('');
  protected readonly continent = signal('');
  protected readonly sortKey = signal<SortKey>('name');
  protected readonly ascending = signal(true);
  protected readonly open = signal<string | null>(null);

  protected readonly continents = computed(() => [...new Set(this.countryService.countries().map((c) => c.continent))].sort());

  protected readonly shown = computed<Country[]>(() => {
    const query = fold(this.query().trim());
    const continent = this.continent();
    const key = this.sortKey();
    const direction = this.ascending() ? 1 : -1;
    const matches = this.countryService
      .countries()
      .filter((c) => (!continent || c.continent === continent) && fold(c.name).includes(query));
    return [...matches].sort((a, b) => {
      if (key === 'population') {
        if (a.population === null || b.population === null) return a.population === b.population ? 0 : a.population === null ? 1 : -1;
        return (a.population - b.population) * direction || a.name.localeCompare(b.name);
      }
      const first = key === 'continent' ? a.continent.localeCompare(b.continent) * direction : 0;
      return first || a.name.localeCompare(b.name) * (key === 'name' ? direction : 1);
    });
  });

  protected readonly firstRows = computed(() => {
    const rows = new Map<string, number>();
    this.shown().forEach((country, index) => {
      const letter = fold(country.name).charAt(0).toUpperCase();
      if (!rows.has(letter)) rows.set(letter, index);
    });
    return rows;
  });

  protected readonly cities = computed<Place[]>(() => {
    const country = this.countryService.countries().find((c) => c.name === this.open());
    return country ? this.cityList.citiesOf(country) : [];
  });

  constructor() {
    this.countryService.load();
  }

  protected text(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected sortOn(key: SortKey): void {
    if (this.sortKey() === key) {
      this.ascending.update((value) => !value);
      return;
    }
    this.sortKey.set(key);
    this.ascending.set(key !== 'population');
  }

  protected arrow(key: SortKey): string {
    if (this.sortKey() !== key) return '⇅';
    return this.ascending() ? '▲' : '▼';
  }

  protected ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== key) return 'none';
    return this.ascending() ? 'ascending' : 'descending';
  }

  protected jump(letter: string): void {
    const index = this.firstRows().get(letter);
    if (index !== undefined) document.getElementById('row-' + index)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected toggle(country: Country): void {
    this.open.update((current) => (current === country.name ? null : country.name));
  }

  protected showCountry(country: Country): void {
    this.trip.destination.set(country.name);
    this.router.navigateByUrl('/');
  }

  protected isFavorite(city: Place): boolean {
    return this.favorites.has(city);
  }

  protected showCity(city: Place): void {
    this.trip.pick(city);
    this.router.navigateByUrl('/');
  }
}
