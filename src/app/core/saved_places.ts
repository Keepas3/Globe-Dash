import { Injectable, inject, linkedSignal } from '@angular/core';
import { AuthService } from './auth_service';
import { Place } from './places';

function storageKey(user: string): string {
  return `saved-places:${user}`;
}

function readSaved(user: string | null): Place[] {
  if (!user) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(user)) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class SavedPlaces {
  private readonly auth = inject(AuthService);

  readonly places = linkedSignal<string | null, Place[]>({
    source: this.auth.user,
    computation: (user) => readSaved(user),
  });

  add(place: Place): void {
    const user = this.auth.user();
    if (!user || this.places().some((p) => p.name === place.name && p.country === place.country)) return;
    const next = [...this.places(), place];
    this.places.set(next);
    localStorage.setItem(storageKey(user), JSON.stringify(next));
  }
}
