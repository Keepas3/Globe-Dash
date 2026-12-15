import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'World map',
    loadComponent: () => import('./pages/map_page').then((m) => m.MapPage),
  },
  {
    path: 'countries',
    title: 'Countries',
    loadComponent: () => import('./pages/countries_page').then((m) => m.CountriesPage),
  },
  {
    path: 'plan',
    title: 'Plan a trip',
    loadComponent: () => import('./pages/plan_page').then((m) => m.PlanPage),
  },
  { path: '**', redirectTo: '' },
];
