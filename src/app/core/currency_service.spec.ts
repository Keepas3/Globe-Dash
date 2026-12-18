import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CurrencyService } from './currency_service';

function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(CurrencyService), http: TestBed.inject(HttpTestingController) };
}

describe('CurrencyService', () => {
    it('turns the currency object into sorted dropdown options', () => {
        const { service, http } = setup();
        let result: unknown;
        service.getCurrencies().subscribe((currencies) => (result = currencies));

        http.expectOne('https://api.frankfurter.dev/v1/currencies').flush({
            USD: 'United States Dollar',
            EUR: 'Euro',
        });

        expect(result).toEqual([
            { code: 'EUR', name: 'Euro' },
            { code: 'USD', name: 'United States Dollar' },
        ]);
        http.verify();
    });

    it('sends conversion parameters and derives the unit rate', () => {
        const { service, http } = setup();
        let result: unknown;
        service.convert(100, 'USD', 'EUR').subscribe((conversion) => (result = conversion));

        const request = http.expectOne((req) => req.url === 'https://api.frankfurter.dev/v1/latest');
        expect(request.request.params.get('amount')).toBe('100');
        expect(request.request.params.get('from')).toBe('USD');
        expect(request.request.params.get('to')).toBe('EUR');
        request.flush({ amount: 100, base: 'USD', date: '2026-12-15', rates: { EUR: 93.17 } });

        expect(result).toEqual({
            amount: 100,
            from: 'USD',
            to: 'EUR',
            converted: 93.17,
            rate: 0.9317,
            date: '2026-12-15',
        });
        http.verify();
    });
});