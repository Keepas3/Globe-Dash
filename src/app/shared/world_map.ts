import { Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import type { Feature, FeatureCollection } from 'geojson';
import * as L from 'leaflet';
import { WorldDataService } from '../core/world_service';

const BASE: L.PathOptions = { color: '#ffffff', weight: 0.6, fillColor: '#9fb8a0', fillOpacity: 1, bubblingMouseEvents: false };
const SELECTED: L.PathOptions = { fillColor: '#e8833a' };
const REACHABLE: L.PathOptions = { fillColor: '#f6d55c', weight: 1 };
const HERE: L.PathOptions = { fillColor: '#f2a900', weight: 1.5 };

@Component({
  selector: 'app-world-map',
  template: `<div #host class="map"></div>`,
  styles: `
    :host { display: block; }
    .map { height: 70vh; min-height: 320px; background: #cfe6f3; border-radius: 12px; }
  `,
})
export class WorldMap {
  
  readonly selected = model<string | null>(null);
  
  readonly start = input<string | null>(null);
  readonly reachable = input<string[]>([]);

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly data = inject(WorldDataService);
  private readonly mapReady = signal(false);
  private map?: L.Map;
  private layer?: L.GeoJSON;
  private labels?: L.LayerGroup;
  private resizeObserver?: ResizeObserver;

  constructor() {
    this.data.load();

    afterNextRender(() => {
      this.map = L.map(this.host().nativeElement, {
        minZoom: 1,
        zoomSnap: 0.5,
        maxBounds: [[-90, -180], [90, 180]],
        maxBoundsViscosity: 1,
      }).setView([20, 0], 2);
      this.labels = L.layerGroup().addTo(this.map);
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

    inject(DestroyRef).onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.map?.remove();
    });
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
      path.setStyle(this.styleFor(name));
      if (name && name === this.selected()) path.bringToFront();
    });
    this.updateLabels();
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
      if (nameOf(l) === name) this.map!.fitBounds((l as L.Polygon).getBounds(), { maxZoom: 5, padding: [20, 20] });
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


function labelPoint(polygon: L.Polygon): L.LatLng {
  const latLngs = polygon.getLatLngs() as L.LatLng[][] | L.LatLng[][][];
  const pieces = latLngs[0]?.[0] instanceof L.LatLng ? [latLngs as L.LatLng[][]] : (latLngs as L.LatLng[][][]);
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