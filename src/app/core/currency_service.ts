import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface CurrencyOption {
    code: string;
    name: string;
}

export interface CurrencyConversion {
    amount: number;
    from: string;
    to: string;
    converted: number;
    rate: number;
    date: string;
}

interface FrankfurterLatest {
    amount: number;
    base: string;
    date: string;
    rates: Record<string, number>;
}

@Injectable({ providedIn: 'root' })
export class CurrencyService {
    private readonly http = inject(HttpClient);
    private readonly base = 'https://api.frankfurter.dev/v1';

    /* Frankfurter returns a code-to-name object; dropdowns want a sorted array. */
    getCurrencies(): Observable<CurrencyOption[]> {
        return this.http.get<Record<string, string>>(`${this.base}/currencies`).pipe(
            map((currencies) =>
                Object.entries(currencies)
                    .map(([code, name]) => ({ code, name }))
                    .sort((a, b) => a.code.localeCompare(b.code)),
            ),
        );
    }

    convert(amount: number, from: string, to: string): Observable<CurrencyConversion> {
        const params = new HttpParams().set('amount', amount).set('from', from).set('to', to);
        return this.http.get<FrankfurterLatest>(`${this.base}/latest`, { params }).pipe(
            map((response) => {
                const converted = response.rates[to] ?? amount;
                return {
                    amount,
                    from,
                    to,
                    converted,
                    rate: amount === 0 ? 0 : converted / amount,
                    date: response.date,
                };
            }),
        );
    }
}
