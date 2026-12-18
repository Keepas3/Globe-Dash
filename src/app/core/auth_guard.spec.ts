import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { authGuard } from './auth_guard';
import { AuthService } from './auth_service';

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const run = (url: string) =>
    TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
  return { run, auth: TestBed.inject(AuthService), router: TestBed.inject(Router) };
}

describe('authGuard', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('sends a visitor to the login page and remembers where they were going', () => {
    const { run, router } = setup();
    const result = run('/plan');
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fplan');
  });

  it('lets a logged in user through', () => {
    localStorage.setItem('user', 'user');
    const { run } = setup();
    expect(run('/plan')).toBe(true);
  });

  it('blocks again after logging out', () => {
    localStorage.setItem('user', 'user');
    const { run, auth } = setup();
    auth.logout();
    expect(run('/plan')).toBeInstanceOf(UrlTree);
  });

  it('protects the plan page and leaves the other pages open', () => {
    const guarded = routes.filter((route) => route.canActivate?.includes(authGuard)).map((route) => route.path);
    expect(guarded).toEqual(['plan']);
  });
});
