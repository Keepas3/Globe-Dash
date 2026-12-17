import { FormControl, FormGroup } from '@angular/forms';
import { notInPast, tripDates } from './trip_dates';

const today = () => new Date(2026, 11, 15);

function trip(start: string, end: string, maxDays = 30) {
  return new FormGroup(
    { start: new FormControl(start), end: new FormControl(end) },
    { validators: tripDates(maxDays) },
  );
}

describe('notInPast', () => {
  it('rejects yesterday, accepts today, and leaves empty values alone', () => {
    const validator = notInPast(today);
    expect(validator(new FormControl('2026-12-14'))).toEqual({ pastDate: true });
    expect(validator(new FormControl('2026-12-15'))).toBeNull();
    expect(validator(new FormControl(''))).toBeNull();
  });
});

describe('tripDates', () => {
  it('accepts a normal trip', () => {
    expect(trip('2026-12-20', '2026-12-27').errors).toBeNull();
  });

  it('rejects an end before the start', () => {
    expect(trip('2026-12-20', '2026-12-18').errors).toEqual({ endBeforeStart: true });
  });

  it('rejects a trip that is too long', () => {
    expect(trip('2026-12-01', '2026-12-10', 7).errors).toEqual({ tripTooLong: { max: 7, actual: 10 } });
  });
});
