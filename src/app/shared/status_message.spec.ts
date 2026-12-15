import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LoadStatus } from '../core/tracker';
import { StatusMessage } from './status_message';

@Component({
  imports: [StatusMessage],
  template: `<app-status [status]="status()" error="It broke" (retry)="retries = retries + 1"><p class="content">The data</p></app-status>`,
})
class Host {
  status = signal<LoadStatus>('idle');
  retries = 0;
}

async function show(status: LoadStatus) {
  await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.status.set(status);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('StatusMessage', () => {
  it('shows nothing while idle', async () => {
    const { el } = await show('idle');
    expect(el.textContent?.trim()).toBe('');
  });

  it('shows a loading message', async () => {
    const { el } = await show('loading');
    expect(el.textContent).toContain('Loading');
    expect(el.querySelector('.content')).toBeNull();
  });

  it('shows the content when the data is ready', async () => {
    const { el } = await show('ok');
    expect(el.querySelector('.content')?.textContent).toBe('The data');
  });

  it('shows the error and lets you try again', async () => {
    const { fixture, el } = await show('error');
    expect(el.textContent).toContain('It broke');
    expect(el.querySelector('.content')).toBeNull();
    el.querySelector('button')?.click();
    expect(fixture.componentInstance.retries).toBe(1);
  });
});
