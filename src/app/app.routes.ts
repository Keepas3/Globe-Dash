import { Routes } from '@angular/router';
import { authGuard } from './core/auth_guard';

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
  {path:'login', 
    title:'Login',
    loadComponent: () =>
    import ('./pages/login_page').then((m) =>m.LoginPage) 
  },
  {
    path: 'plan',
    title: 'Plan a trip',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/plan_page').then((m) => m.PlanPage),
  },
  { path: '**', redirectTo: '' },
];
