import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { toIsoDate, tripLength } from './weather';

export function notInPast(today: () => Date = () => new Date()): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string | null;
    if (!value) return null; // empty is Validators.required's job
    return value < toIsoDate(today()) ? { pastDate: true } : null;
  };
}

export function tripDates(maxDays = 30, startKey = 'start', endKey = 'end'): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const start = group.get(startKey)?.value as string | null;
    const end = group.get(endKey)?.value as string | null;
    if (!start || !end) return null;
    if (end < start) return { endBeforeStart: true };
    const actual = tripLength(start, end);
    return actual > maxDays ? { tripTooLong: { max: maxDays, actual } } : null;
  };
}