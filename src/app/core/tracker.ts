import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

export type LoadStatus = 'idle' | 'loading' | 'ok' | 'error';

export interface Loadable<T> {
  status: LoadStatus;
  data: T | null;
  error: string;
}

export function messageOf(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    return error.status === 0
      ? 'Could not reach the service. Check your internet connection.'
      : `The service answered with an error (${error.status}).`;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export class Tracker<T> {
  readonly state = signal<Loadable<T>>({ status: 'idle', data: null, error: '' });
  private subscription?: Subscription;

  reset(): void {
    this.subscription?.unsubscribe();
    this.state.set({ status: 'idle', data: null, error: '' });
  }
  
  run(source: Observable<T>): void {
    this.subscription?.unsubscribe();
    this.state.set({ status: 'loading', data: null, error: '' });
    this.subscription = source.subscribe({
      next: (data) => this.state.set({ status: 'ok', data, error: '' }),
      error: (error: unknown) => this.state.set({ status: 'error', data: null, error: messageOf(error) }),
    });
  }
}
