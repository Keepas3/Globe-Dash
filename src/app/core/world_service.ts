import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { FeatureCollection } from 'geojson';
import { LoadStatus } from './tracker';

@Injectable({ providedIn: 'root' })
export class WorldDataService {
  private readonly http = inject(HttpClient);

  readonly countries = signal<FeatureCollection | null>(null);
  readonly status = signal<LoadStatus>('idle');

  load(): void {
    if (this.status() === 'loading' || this.status() === 'ok') return;
    this.status.set('loading');
    this.http.get<FeatureCollection>('countries.geojson').subscribe({
      next: (countries) => {
        this.countries.set(countries);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }
}
