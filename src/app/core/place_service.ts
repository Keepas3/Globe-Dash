import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { WorldDataService } from './world_service';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export interface SearchResult {
  name: string;
  country: string | null;
  lat: number;
  lon: number;
  population: number | null;
  detail: string;
}

interface GeocodingResult {
  name: string;
  latitude: number;
  longitude: number;
  population?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
}

@Injectable({ providedIn: 'root' })
export class PlaceService {
  private readonly http = inject(HttpClient);
  private readonly world = inject(WorldDataService);

  search(query: string): Observable<SearchResult[]> {
    return this.http
      .get<{ results?: GeocodingResult[] }>(GEOCODING_URL, { params: { name: query, count: 8, language: 'en', format: 'json' } })
      .pipe(
        map(({ results }) =>
          (results ?? []).map((result) => ({
            name: result.name,
            country: this.mapName(result.country_code),
            lat: result.latitude,
            lon: result.longitude,
            population: result.population ?? null,
            detail: [result.admin1, result.country].filter(Boolean).join(', '),
          })),
        ),
      );
  }

  private mapName(code: string | undefined): string | null {
    if (!code) return null;
    const match = this.world.countries()?.features.find((feature) => feature.properties?.['ISO_A2_EH'] === code);
    return (match?.properties?.['NAME'] as string | undefined) ?? null;
  }
}
