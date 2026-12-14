import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'World map',
    loadComponent: () => import('./pages/map_page').then((m) => m.MapPage),                                            
  },
];