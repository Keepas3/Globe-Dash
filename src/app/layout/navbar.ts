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
    nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem; padding: 0.6rem 1rem; background: #1c2a33; }
    a { padding: 0.35rem 0.8rem; border-radius: 8px; color: #cfe3ec; text-decoration: none; }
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