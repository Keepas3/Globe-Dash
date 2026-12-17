import { HttpErrorResponse } from '@angular/common/http';
import { Subject, throwError } from 'rxjs';
import { Tracker, messageOf } from './tracker';

describe('Tracker', () => {
  it('starts idle, then loading, then ok with the data', () => {
    const tracker = new Tracker<number>();
    const source = new Subject<number>();
    expect(tracker.state().status).toBe('idle');
    tracker.run(source);
    expect(tracker.state().status).toBe('loading');
    source.next(5);
    expect(tracker.state()).toEqual({ status: 'ok', data: 5, error: '' });
  });

  it('keeps an error message and no data when the source fails', () => {
    const tracker = new Tracker<number>();
    tracker.run(throwError(() => new Error('Nope')));
    expect(tracker.state()).toEqual({ status: 'error', data: null, error: 'Nope' });
  });

  it('ignores an old source once a new one starts', () => {
    const tracker = new Tracker<string>();
    const first = new Subject<string>();
    const second = new Subject<string>();
    tracker.run(first);
    tracker.run(second);
    first.next('old');
    expect(tracker.state().status).toBe('loading');
    second.next('new');
    expect(tracker.state().data).toBe('new');
  });

  it('goes back to idle on reset and ignores the old source', () => {
    const tracker = new Tracker<number>();
    const source = new Subject<number>();
    tracker.run(source);
    tracker.reset();
    source.next(1);
    expect(tracker.state()).toEqual({ status: 'idle', data: null, error: '' });
  });

  it('can load again after an error', () => {
    const tracker = new Tracker<number>();
    tracker.run(throwError(() => new Error('Nope')));
    const retry = new Subject<number>();
    tracker.run(retry);
    retry.next(1);
    expect(tracker.state()).toEqual({ status: 'ok', data: 1, error: '' });
  });
});

describe('messageOf', () => {
  it('explains a network failure in plain words', () => {
    expect(messageOf(new HttpErrorResponse({ status: 0 }))).toContain('Could not reach');
  });

  it('names the status of a server error', () => {
    expect(messageOf(new HttpErrorResponse({ status: 503 }))).toContain('503');
  });

  it('falls back to a general message', () => {
    expect(messageOf('weird')).toBe('Something went wrong.');
  });
});
