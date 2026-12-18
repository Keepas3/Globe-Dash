import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth_service';

const service = () => TestBed.inject(AuthService);

describe('AuthService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('starts logged out', () => {
    expect(service().user()).toBeNull();
  });

  it('logs in with the right details and saves the session', () => {
    const auth = service();
    expect(auth.login('user', 'password')).toBe(true);
    expect(auth.user()).toBe('user');
    expect(localStorage.getItem('user')).toBe('user');
  });

  it('refuses a wrong username or password', () => {
    const auth = service();
    expect(auth.login('user', 'nope')).toBe(false);
    expect(auth.login('someone', 'password')).toBe(false);
    expect(auth.user()).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('stays logged in after a reload', () => {
    localStorage.setItem('user', 'user');
    expect(service().user()).toBe('user');
  });

  it('forgets the session on logout', () => {
    const auth = service();
    auth.login('user', 'password');
    auth.logout();
    expect(auth.user()).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
