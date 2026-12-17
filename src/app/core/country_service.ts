import { Injectable, computed, inject } from '@angular/core';
import { CAPITALS } from './capitals.data';
import { LoadStatus } from './tracker';
import { WorldDataService } from './world_service';

export interface Country {
  name: string;
  lat: number;
  lon: number;
  continent: string;
  population: number | null;
}

@Injectable({ providedIn: 'root' })
export class CountryService {
  private readonly world = inject(WorldDataService);

  readonly status = computed<LoadStatus>(() => this.world.status());

  readonly countries = computed<Country[]>(() => {
    const countries: Country[] = [];
    for (const feature of this.world.countries()?.features ?? []) {
      const name = feature.properties?.['NAME'] as string | undefined;
      const capital = name ? CAPITALS[name] : undefined;
      if (!name || !capital) continue;
      const continent = feature.properties?.['CONTINENT'] as string | undefined;
      const population = feature.properties?.['POP_EST'] as number | undefined;
      countries.push({
        name,
        lat: capital[0],
        lon: capital[1],
        continent: !continent || continent.startsWith('Seven seas') ? 'Other' : continent,
        population: population && population > 0 ? population : null,
      });
    }
    return countries.sort((a, b) => a.name.localeCompare(b.name));
  });

  load(): void {
    this.world.load();
  }
}
