import { Component, input, output } from '@angular/core';
import { LoadStatus } from '../core/tracker';

@Component({
  selector: 'app-status',
  template: `
    @switch (status()) {
      @case ('loading') {
        <p class="loading" role="status"><span class="spinner"></span> Loading…</p>
      }
      @case ('error') {
        <div class="error" role="alert">
          <span>{{ error() }}</span>
          <button type="button" (click)="retry.emit()">Try again</button>
        </div>
      }
      @case ('ok') {
        <ng-content />
      }
    }
  `,
  styles: `
    .loading { display: flex; align-items: center; gap: 0.5rem; margin: 0.5rem 0; color: #5b6770; }
    .spinner { width: 0.9rem; height: 0.9rem; border: 2px solid #b9c7d0; border-top-color: #1b7f9e; border-radius: 50%; animation: spin 0.8s linear infinite; }
    .error { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.6rem 0.8rem; border: 1px solid #f3b5ae; border-radius: 10px; background: #fdecea; color: #b42318; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class StatusMessage {
  readonly status = input.required<LoadStatus>();
  readonly error = input('');
  readonly retry = output<void>();
}
