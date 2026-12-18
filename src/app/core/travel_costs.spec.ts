import { PACKZUP_MID_RANGE_USD_PER_DAY } from './travel_costs.data';
import { packzupMidRangeFor } from './travel_costs';

describe('packzupMidRangeFor', () => {
    it('looks up a country whose World Bank and Packzup names match', () => {
        expect(packzupMidRangeFor({ id: 'JPN', name: 'Japan' })).toEqual({ min: 180, max: 300 });
    });

    it('maps World Bank name variants to Packzup names', () => {
        expect(packzupMidRangeFor({ id: 'KOR', name: 'Korea, Rep.' })).toEqual({
            min: 100,
            max: 180,
        });
        expect(packzupMidRangeFor({ id: 'TUR', name: 'Turkiye' })).toEqual({ min: 45, max: 90 });
        expect(packzupMidRangeFor({ id: 'CIV', name: "Cote d'Ivoire" })).toEqual({
            min: 45,
            max: 90,
        });
    });

    it('returns null when Packzup does not cover the selection', () => {
        expect(packzupMidRangeFor({ id: 'ABW', name: 'Aruba' })).toBeNull();
    });
});

describe('the generated Packzup data', () => {
    it('contains 200 countries with ordered positive ranges', () => {
        const ranges = Object.values(PACKZUP_MID_RANGE_USD_PER_DAY);
        expect(ranges).toHaveLength(200);
        for (const [min, max] of ranges) {
            expect(min).toBeGreaterThan(0);
            expect(max).toBeGreaterThan(min);
        }
    });
});
