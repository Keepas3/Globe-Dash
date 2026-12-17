import { Injectable, effect, inject, linkedSignal, signal } from '@angular/core';
import { CountryService } from './country_service';
import { Place, placesOf } from './places';

export function pickRandom<T>(items: readonly T[], random: () => number = Math.random): T | null {
  return items.length ? items[Math.floor(random() * items.length)] : null;
}

const STORAGE_KEY = 'globe-dash.trip';


interface SavedTrip {
  destination: string | null;
  city: Place | null;
  start: string;
  end: string;
}


@Injectable({ providedIn: 'root' })
export class TripService {
  private readonly countries = inject(CountryService);
  private readonly saved = readSavedTrip();

  readonly home = signal<string | null>(null);
  readonly destination = signal<string | null>(this.saved.destination);
  
  readonly city = linkedSignal<string | null, Place | null>({
    source: this.destination,
    computation: (_, previous) => (previous === undefined ? this.saved.city : null),
  });
  
  readonly start = signal(this.saved.start);
  readonly end = signal(this.saved.end);

  constructor() {
    effect(() => {
      const trip: SavedTrip = { destination: this.destination(), city: this.city(), start: this.start(), end: this.end() };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
      } catch {
        
      }
    });
  }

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

function readSavedTrip(): SavedTrip {
  const empty: SavedTrip = { destination: null, city: null, start: '', end: '' };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<SavedTrip> | null;
    if (!saved || typeof saved !== 'object') return empty;
    return {
      destination: typeof saved.destination === 'string' ? saved.destination : null,
      city: saved.city && typeof saved.city.lat === 'number' ? saved.city : null,
      start: typeof saved.start === 'string' ? saved.start : '',
      end: typeof saved.end === 'string' ? saved.end : '',
    };
  } catch {
    return empty;
  }
}
