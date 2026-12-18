import { Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import type { Feature, FeatureCollection } from 'geojson';
import * as L from 'leaflet';
import type { Landmark } from '../core/country_api_service';
import { type Place, samePlace } from '../core/places';
import { WorldDataService } from '../core/world_service';

const BASE: L.PathOptions = { color: '#ffffff', weight: 0.6, fillColor: '#9fb8a0', fillOpacity: 1, bubblingMouseEvents: false };
const SELECTED: L.PathOptions = { fillColor: '#e8833a' };
const REACHABLE: L.PathOptions = { fillColor: '#f6d55c', weight: 1 };
const HERE: L.PathOptions = { fillColor: '#f2a900', weight: 1.5 };
const WORLD_CENTER: L.LatLngExpression = [20, 0];
const WORLD_ZOOM = 2;
const TILE_ZOOM = 4;
const CITY_ZOOM = 7;
const SIGHT_ZOOM = 13;
const TILES_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const TILES_CREDIT = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ';

@Component({
  selector: 'app-world-map',
  template: `<div #host class="map"></div>`,
  styles: `
    :host { display: block; }
    .map { height: var(--map-height, 65vh); min-height: 320px; background: #cfe6f3; border-radius: 12px; }
  `,
})
export class WorldMap {
  
  readonly selected = model<string | null>(null);
  
  readonly start = input<string | null>(null);
  readonly reachable = input<string[]>([]);
  readonly cities = input<Place[]>([]);
  readonly activeCity = input<Place | null>(null);
  readonly favorites = input<Place[]>([]);
  readonly sights = input<Landmark[]>([]);
  readonly citySelected = output<Place>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly data = inject(WorldDataService);
  private readonly mapReady = signal(false);
  private map?: L.Map;
  private layer?: L.GeoJSON;
  private labels?: L.LayerGroup;
  private resizeObserver?: ResizeObserver;
  private cityLayer?: L.LayerGroup;
  private starLayer?: L.LayerGroup;
  private sightLayer?: L.LayerGroup;
  private readonly sightPins = new Map<string, L.CircleMarker>();
  private detailLevel = 0;

  constructor() {
    this.data.load();

    afterNextRender(() => {
      this.map = L.map(this.host().nativeElement, {
        minZoom: 1,
        zoomSnap: 0.5,
        maxBounds: [[-90, -180], [90, 180]],
        maxBoundsViscosity: 1,
        scrollWheelZoom: false,
      }).setView(WORLD_CENTER, WORLD_ZOOM);
      this.addResetButton(this.map);
      document.addEventListener('keydown', this.onKey);
      L.tileLayer(TILES_URL, { minZoom: TILE_ZOOM, maxZoom: 16, attribution: TILES_CREDIT }).addTo(this.map);
      this.map.on('zoomend', () => this.updateDetail());
      const element = this.host().nativeElement;
      element.addEventListener('mousedown', () => this.map?.scrollWheelZoom.enable());
      element.addEventListener('mouseleave', () => this.map?.scrollWheelZoom.disable());
      this.labels = L.layerGroup().addTo(this.map);
      this.map.createPane('sights').style.zIndex = '440';
      this.sightLayer = L.layerGroup().addTo(this.map);
      this.map.createPane('cities').style.zIndex = '450';
      this.cityLayer = L.layerGroup().addTo(this.map);
      this.map.createPane('stars').style.zIndex = '460';
      this.starLayer = L.layerGroup().addTo(this.map);
      this.map.on('click', () => this.selected.set(null));
      this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
      this.resizeObserver.observe(this.host().nativeElement);
      this.mapReady.set(true);
    });

    effect(() => {
      const countries = this.data.countries();
      if (!this.mapReady() || !countries) return;
      untracked(() => this.draw(countries));
    });

    effect(() => {
      this.selected();
      this.start();
      this.reachable();
      untracked(() => this.restyle());
    });

    effect(() => {
      const name = this.selected();
      untracked(() => this.zoomTo(name));
    });

    effect(() => {
      const from = this.start();
      const next = this.reachable();
      if (from) untracked(() => this.frame([from, ...next]));
    });

    effect(() => {
      const cities = this.cities();
      const active = this.activeCity();
      const favorites = this.favorites();
      if (!this.mapReady()) return;
      untracked(() => {
        this.drawCities(
          cities.filter((city) => !favorites.some((favorite) => samePlace(favorite, city))),
          active,
        );
        this.drawStars(favorites, active);
      });
    });

    effect((onCleanup) => {
      const sights = this.sights();
      const city = this.activeCity();
      if (!this.mapReady()) return;
      untracked(() => this.drawSights(sights));
      if (!city || !sights.length) return;
      const timer = setTimeout(() => this.frameSights(city, sights), 500);
      onCleanup(() => clearTimeout(timer));
    });

    effect((onCleanup) => {
      const city = this.activeCity();
      if (!city) return;
      const timer = setTimeout(() => this.bringIntoView(city), 400);
      onCleanup(() => clearTimeout(timer));
    });

    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', this.onKey);
      this.resizeObserver?.disconnect();
      this.map?.remove();
    });
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName));
    if (event.key === '0' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) this.resetView();
  };

  resetView(): void {
    this.map?.setView(WORLD_CENTER, WORLD_ZOOM);
  }

  private addResetButton(map: L.Map): void {
    const control = new L.Control({ position: 'topleft' });
    control.onAdd = () => {
      const bar = L.DomUtil.create('div', 'leaflet-bar');
      const button = L.DomUtil.create('a', '', bar);
      button.href = '#';
      button.role = 'button';
      button.title = 'Show the whole world (0)';
      button.setAttribute('aria-label', 'Show the whole world');
      button.textContent = '⌂';
      button.style.fontSize = '20px';
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(button, 'click', (event) => {
        L.DomEvent.preventDefault(event);
        this.resetView();
      });
      return bar;
    };
    control.addTo(map);
  }

  private bringIntoView(city: Place): void {
    const point = L.latLng(city.lat, city.lon);
    if (this.map && !this.map.getBounds().pad(-0.05).contains(point)) this.map.panTo(point);
  }

  private drawSights(sights: Landmark[]): void {
    this.sightLayer?.clearLayers();
    this.sightPins.clear();
    for (const sight of sights) {
      if (sight.lat === undefined || sight.lon === undefined) continue;
      const link = document.createElement('a');
      link.href = sight.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = sight.title;
      const pin = L.circleMarker([sight.lat, sight.lon], {
        pane: 'sights',
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: '#e8833a',
        fillOpacity: 1,
        bubblingMouseEvents: false,
      })
        .bindTooltip(sight.title, { direction: 'top', offset: [0, -6] })
        .bindPopup(link)
        .addTo(this.sightLayer!);
      this.sightPins.set(sight.title, pin);
    }
  }

  showSight(sight: Landmark): void {
    const pin = this.sightPins.get(sight.title);
    if (!this.map || !pin) return;
    const zoom = this.map.getZoom() < CITY_ZOOM ? SIGHT_ZOOM : this.map.getZoom();
    this.map.setView(pin.getLatLng(), zoom);
    pin.openPopup();
    this.host().nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }

  private frameSights(city: Place, sights: Landmark[]): void {
    const points = sights.filter((s) => s.lat !== undefined && s.lon !== undefined).map((s) => L.latLng(s.lat!, s.lon!));
    this.map?.fitBounds(L.latLngBounds([L.latLng(city.lat, city.lon), ...points]), { maxZoom: 13, padding: [40, 40] });
  }

  private drawStars(favorites: Place[], active: Place | null): void {
    this.starLayer?.clearLayers();
    for (const place of favorites) {
      const icon = L.divIcon({
        className: samePlace(place, active) ? 'fav-star active' : 'fav-star',
        html: '★',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([place.lat, place.lon], { icon, pane: 'stars', keyboard: false })
        .bindTooltip(place.name, { permanent: true, direction: 'top', offset: [0, -12], className: 'city-label' })
        .on('click', () => this.citySelected.emit(place))
        .addTo(this.starLayer!);
    }
  }

  private drawCities(cities: Place[], active: Place | null): void {
    this.cityLayer?.clearLayers();
    for (const city of cities) {
      const isActive = samePlace(city, active);
      L.circleMarker([city.lat, city.lon], {
        pane: 'cities',
        radius: isActive ? 9 : 6,
        color: '#ffffff',
        weight: 2,
        fillColor: isActive ? '#1b7f9e' : '#1c2a33',
        fillOpacity: 1,
        bubblingMouseEvents: false,
      })
        .bindTooltip(city.name, { permanent: true, direction: 'top', offset: [0, -6], className: 'city-label' })
        .on('click', () => this.citySelected.emit(city))
        .addTo(this.cityLayer!);
    }
  }

  private draw(countries: FeatureCollection): void {
    this.layer?.remove();
    this.layer = L.geoJSON(countries, {
      style: () => BASE,
      onEachFeature: (feature: Feature, layer: L.Layer) => {
        const name = feature.properties?.['NAME'] as string | undefined;
        if (!name) return;
        layer.bindTooltip(name, { sticky: true });
        layer.on('click', () => this.selected.set(name));
      },
    }).addTo(this.map!);
    this.restyle();
    this.zoomTo(this.selected());
  }

  
  private styleFor(name: string | null): L.PathOptions {
    if (!name) return BASE;
    let style: L.PathOptions = BASE;
    if (name === this.start()) style = { ...BASE, ...HERE };
    else if (this.reachable().includes(name)) style = { ...BASE, ...REACHABLE };
    else if (name === this.selected()) style = { ...BASE, ...SELECTED };
    return name === this.selected() ? { ...style, color: '#1c2a33', weight: 2.5 } : style;
  }

  private restyle(): void {
    this.layer?.eachLayer((l) => {
      const path = l as L.Path;
      const name = nameOf(l);
      path.setStyle(this.detailed(this.styleFor(name)));
      if (name && name === this.selected()) path.bringToFront();
    });
    this.updateLabels();
  }

  private updateDetail(): void {
    const zoom = this.map?.getZoom() ?? 0;
    const level = zoom >= CITY_ZOOM ? 2 : zoom >= TILE_ZOOM ? 1 : 0;
    if (level === this.detailLevel) return;
    this.detailLevel = level;
    this.restyle();
  }

  private detailed(style: L.PathOptions): L.PathOptions {
    if (this.detailLevel === 0) return style;
    if (this.detailLevel === 2) return { ...style, fillOpacity: 0, opacity: 0 };
    return { ...style, fillOpacity: 0.35, color: style.color === '#ffffff' ? '#6f8576' : style.color, weight: Math.max(style.weight ?? 1, 1) };
  }

  
  private updateLabels(): void {
    if (!this.labels) return;
    this.labels.clearLayers();
    const wanted = new Set([this.start(), ...this.reachable()].filter((n): n is string => !!n));
    this.layer?.eachLayer((l) => {
      const name = nameOf(l);
      if (!name || !wanted.has(name)) return;
      L.tooltip({ permanent: true, direction: 'center', className: 'country-label' })
        .setContent(name)
        .setLatLng(labelPoint(l as L.Polygon))
        .addTo(this.labels!);
    });
  }

  private zoomTo(name: string | null): void {
    if (!name || !this.layer || !this.map) return;
    this.layer.eachLayer((l) => {
      if (nameOf(l) === name) this.map!.fitBounds(mainBounds(l as L.Polygon), { maxZoom: 5, padding: [20, 20] });
    });
  }

  
  private frame(names: string[]): void {
    if (!this.layer || !this.map) return;
    const wanted = new Set(names);
    let bounds: L.LatLngBounds | undefined;
    this.layer.eachLayer((l) => {
      const name = nameOf(l);
      if (!name || !wanted.has(name)) return;
      const box = (l as L.Polygon).getBounds();
      bounds = bounds ? bounds.extend(box) : L.latLngBounds(box.getSouthWest(), box.getNorthEast());
    });
    if (bounds) this.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 5 });
  }
}

function nameOf(layer: L.Layer): string | null {
  const feature = (layer as unknown as { feature?: Feature }).feature;
  return (feature?.properties?.['NAME'] as string | undefined) ?? null;
}


function piecesOf(polygon: L.Polygon): L.LatLng[][][] {
  const latLngs = polygon.getLatLngs() as L.LatLng[][] | L.LatLng[][][];
  return latLngs[0]?.[0] instanceof L.LatLng ? [latLngs as L.LatLng[][]] : (latLngs as L.LatLng[][][]);
}

function mainBounds(polygon: L.Polygon): L.LatLngBounds {
  const boxes = piecesOf(polygon).map((rings) => L.latLngBounds(rings[0]));
  const size = (box: L.LatLngBounds) => (box.getNorth() - box.getSouth()) * (box.getEast() - box.getWest());
  const main = boxes.reduce((biggest, box) => (size(box) > size(biggest) ? box : biggest));
  const centre = main.getCenter();
  const bounds = L.latLngBounds(main.getSouthWest(), main.getNorthEast());
  for (const box of boxes) {
    const near = Math.abs(box.getCenter().lng - centre.lng) <= 50 && Math.abs(box.getCenter().lat - centre.lat) <= 35;
    if (near) bounds.extend(box);
  }
  return bounds;
}

function labelPoint(polygon: L.Polygon): L.LatLng {
  const pieces = piecesOf(polygon);
  let best = pieces[0];
  let bestArea = -1;
  for (const rings of pieces) {
    const box = L.latLngBounds(rings[0]);
    const area = (box.getNorth() - box.getSouth()) * (box.getEast() - box.getWest());
    if (area > bestArea) {
      best = rings;
      bestArea = area;
    }
  }
  return L.latLngBounds(best[0]).getCenter();
}