import { Injectable, inject } from '@angular/core';
import { Country, CountryService } from './country_service';
import { Favorites } from './favorites';
import { Place, placesOf, samePlace } from './places';
import { SavedPlaces } from './saved_places';
import { WorldDataService } from './world_service';

@Injectable({ providedIn: 'root' })
export class CityList {
  private readonly countryService = inject(CountryService);
  private readonly world = inject(WorldDataService);
  private readonly favorites = inject(Favorites);
  private readonly saved = inject(SavedPlaces);

  citiesOf(country: Pick<Country, 'name' | 'lat' | 'lon'>): Place[] {
    const list = placesOf(country);
    const mine = [...this.favorites.places(), ...this.saved.places()].filter((p) => p.country === country.name);
    for (const place of mine) {
      if (!list.some((p) => samePlace(p, place))) list.push(place);
    }
    return list;
  }

  citiesOfIso(iso2: string): Place[] {
    const feature = this.world.countries()?.features.find((f) => f.properties?.['ISO_A2_EH'] === iso2);
    const name = feature?.properties?.['NAME'] as string | undefined;
    const country = this.countryService.countries().find((c) => c.name === name);
    return country ? this.citiesOf(country) : [];
  }
}
