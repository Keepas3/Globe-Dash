import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav aria-label="Main">
      <a class="brand" routerLink="/">GlobeDash</a>
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Map</a>
      <a routerLink="/countries" routerLinkActive="active">Countries</a>
      <a routerLink="/plan" routerLinkActive="active">Plan a trip</a>
    </nav>
  `,
  styles: `
    nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; padding: 0.6rem 1rem; background: #1c2a33; }
    a { padding: 0.35rem 0.8rem; border-radius: 8px; color: #cfe3ec; text-decoration: none; }
    a.active { background: #1b7f9e; color: #fff; }
    .brand { margin-right: 0.75rem; color: #fff; font-weight: 700; }
  `,
})
export class Navbar {}
