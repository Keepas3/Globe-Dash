import {Component, inject, input, signal} from '@angular/core';
import {NonNullableFormBuilder, ReactiveFormsModule,Validators} from '@angular/forms';
import {AuthService} from '../core/auth_service';
import {Router} from '@angular/router';

@Component({
    selector:'app-login-page',
    imports:[ReactiveFormsModule],
    template: ` <h1>Log in</h1>
    <form class="card" [formGroup]="form" (ngSubmit)="submit()">
      <label class="field">
        Username
        <input formControlName="name" autocomplete="username" [class.invalid]="invalid('name')" />
        @if (invalid('name')) { <span class="error">Enter your username.</span> }
      </label>
      <label class="field">
        Password
        <input type="password" formControlName="password" autocomplete="current-password" [class.invalid]="invalid('password')" />
        @if (invalid('password')) { <span class="error">Enter your password.</span> }
      </label>
      @if (failed()) {
        <p class="error" role="alert">Wrong username or password.</p>
      }
      <button type="submit">Log in</button>
    </form>
  `,
  styles: `
    :host { display: block; max-width: 380px; margin: 2.5rem auto 0; }
    h1 { text-align: center; }
    form { display: grid; gap: 1rem; padding: 1.5rem; box-shadow: 0 4px 16px rgba(28, 42, 51, 0.08); }
    button[type='submit'] { width: 100%; padding: 0.6rem; }
    .error { color: var(--error); font-size: 0.85rem; }
  `,
    
})
export class LoginPage {
    private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly builder = inject(NonNullableFormBuilder);

  readonly returnUrl = input<string>();
  protected readonly failed = signal(false);

  protected readonly form = this.builder.group({
    name: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected invalid(field: 'name' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { name, password } = this.form.getRawValue();
    if (!this.auth.login(name, password)) {
      this.failed.set(true);
      return;
    }
    const target = this.returnUrl();
    this.router.navigateByUrl(target?.startsWith('/') ? target : '/');
  }
}