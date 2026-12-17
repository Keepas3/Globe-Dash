import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth_service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav aria-label="Main">
      <a class="brand" routerLink="/">GlobeDash</a>
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Map</a>
      <a routerLink="/countries" routerLinkActive="active">Countries</a>
      <a routerLink="/plan" routerLinkActive="active">Plan a trip</a>

      <span class="spacer"></span>

      @if (auth.user(); as name) {
        <span class="user">{{ name }}</span>
        <button type="button" class="ghost" (click)="logout()">Log out</button>
      } @else {
        <a routerLink="/login" routerLinkActive="active">Log in</a>
      }
    </nav>
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 3000; background: #1c2a33; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2); }
    nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; box-sizing: border-box; max-width: 1100px; margin: 0 auto; padding: 0.6rem 1rem; }
    a { padding: 0.35rem 0.8rem; border-radius: 8px; color: #cfe3ec; text-decoration: none; transition: background 0.15s; }
    a:hover:not(.active) { background: rgba(255, 255, 255, 0.12); }
    a.active { background: #1b7f9e; color: #fff; }
    .brand { margin-right: 0.75rem; color: #fff; font-weight: 700; }
    .spacer { flex: 1; }
    .user { margin-right: 0.5rem; color: #cfe3ec; }
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}