import { Injectable, inject, linkedSignal, signal } from '@angular/core';
import { CountryService } from './country_service';
import { Place, placesOf } from './places';

export function pickRandom<T>(items: readonly T[], random: () => number = Math.random): T | null {
  return items.length ? items[Math.floor(random() * items.length)] : null;
}

@Injectable({ providedIn: 'root' })
export class TripService {
  private readonly countries = inject(CountryService);

  readonly home = signal<string | null>(null);
  readonly destination = signal<string | null>(null);
  readonly city = linkedSignal<string | null, Place | null>({
    source: this.destination,
    computation: () => null,
  });

  pick(place: Place): void {
    this.destination.set(place.country);
    this.city.set(place);
  }

  surprise(random: () => number = Math.random): void {
    const others = this.countries.countries().filter((c) => c.name !== this.home() && c.name !== this.destination());
    const country = pickRandom(others, random);
    if (!country) return;
    this.destination.set(country.name);
    this.city.set(pickRandom(placesOf(country), random));
  }
}
