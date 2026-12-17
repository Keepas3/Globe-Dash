import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { AuthService } from './auth_service';
import { Place, samePlace } from './places';

function storageKey(user: string): string {
  return `favorite-places:${user}`;
}

function readFavorites(user: string | null): Place[] {
  if (!user) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(user)) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class Favorites {
  private readonly auth = inject(AuthService);

  readonly available = computed(() => !!this.auth.user());

  readonly places = linkedSignal<string | null, Place[]>({
    source: this.auth.user,
    computation: (user) => readFavorites(user),
  });

  has(place: Place): boolean {
    return this.places().some((p) => samePlace(p, place));
  }

  toggle(place: Place): void {
    const user = this.auth.user();
    if (!user) return;
    const next = this.has(place) ? this.places().filter((p) => !samePlace(p, place)) : [...this.places(), place];
    this.places.set(next);
    localStorage.setItem(storageKey(user), JSON.stringify(next));
  }
}
