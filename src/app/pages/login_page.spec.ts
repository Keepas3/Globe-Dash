import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../core/auth_service';
import { LoginPage } from './login_page';

async function show(returnUrl?: string) {
  await TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideRouter([])] }).compileComponents();
  const visited: string[] = [];
  TestBed.inject(Router).navigateByUrl = ((url: string) => {
    visited.push(url);
    return Promise.resolve(true);
  }) as Router['navigateByUrl'];
  const fixture = TestBed.createComponent(LoginPage);
  if (returnUrl !== undefined) fixture.componentRef.setInput('returnUrl', returnUrl);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const type = (name: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
  };
  const logIn = async (name: string, password: string) => {
    type('name', name);
    type('password', password);
    await submit();
  };
  return { el, visited, submit, logIn, auth: TestBed.inject(AuthService) };
}

describe('LoginPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('shows no errors before the form is used', async () => {
    const { el } = await show();
    expect(el.querySelectorAll('.error')).toHaveLength(0);
  });

  it('asks for both fields when submitted empty', async () => {
    const { el, submit, visited, auth } = await show();
    await submit();
    expect(el.textContent).toContain('Enter your username.');
    expect(el.textContent).toContain('Enter your password.');
    expect(auth.user()).toBeNull();
    expect(visited).toEqual([]);
  });

  it('says so when the details are wrong', async () => {
    const { el, logIn, visited } = await show();
    await logIn('user', 'nope');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Wrong username or password.');
    expect(visited).toEqual([]);
  });

  it('logs in and goes to the map', async () => {
    const { logIn, visited, auth } = await show();
    await logIn('user', 'password');
    expect(auth.user()).toBe('user');
    expect(visited).toEqual(['/']);
  });

  it('goes back to the page that asked for the login', async () => {
    const { logIn, visited } = await show('/plan');
    await logIn('user', 'password');
    expect(visited).toEqual(['/plan']);
  });

  it('ignores a return address that is not a page of the app', async () => {
    const { logIn, visited } = await show('https://example.com');
    await logIn('user', 'password');
    expect(visited).toEqual(['/']);
  });
});
