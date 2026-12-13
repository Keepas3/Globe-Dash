import { CAPITALS } from './capitals.data';
import { LINKS } from './links.data';
import { KM_PER_DAY, distanceKm, linkKind, linkedCountries, tripBetween } from './travel';

describe('links', () => {
  const names = Object.keys(LINKS);

  it('covers every country that has a capital, and no other', () => {
    expect([...names].sort()).toEqual(Object.keys(CAPITALS).sort());
  });

  it('never links a country to itself or lists a link twice', () => {
    for (const name of names) {
      const all = [...LINKS[name].land, ...LINKS[name].sea];
      expect(all).not.toContain(name);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('lists every link under both of its countries, as the same kind', () => {
    for (const a of names) {
      for (const b of LINKS[a].land) expect(LINKS[b].land).toContain(a);
      for (const b of LINKS[a].sea) expect(LINKS[b].sea).toContain(a);
    }
  });

  it('only links countries that exist', () => {
    for (const name of names) {
      for (const other of linkedCountries(name)) expect(names).toContain(other);
    }
  });

  it('lets you reach every country from every other', () => {
    const seen = new Set([names[0]]);
    const queue = [names[0]];
    while (queue.length) {
      for (const next of linkedCountries(queue.pop()!)) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    expect(seen.size).toBe(names.length);
  });

  it('knows land borders', () => {
    expect(linkKind('Germany', 'France')).toBe('land');
    expect(linkKind('France', 'Germany')).toBe('land');
  });

  it('knows short sea crossings', () => {
    expect(linkKind('United Kingdom', 'France')).toBe('sea');
    expect(linkKind('Japan', 'South Korea')).toBe('sea');
    expect(linkKind('United States of America', 'Cuba')).toBe('sea');
    expect(linkKind('United States of America', 'Russia')).toBe('sea');
  });

  it('only calls it a sea crossing when there is water in between', () => {
    expect(linkKind('Switzerland', 'Luxembourg')).toBeNull();
    expect(linkKind('Netherlands', 'Luxembourg')).toBeNull();
    expect(linkKind('Bhutan', 'Bangladesh')).toBeNull();
    expect(linkKind('Germany', 'Norway')).toBeNull();
    expect(linkKind('Gambia', 'Guinea-Bissau')).toBeNull();
  });

  it('gives no sea links to landlocked countries in Europe', () => {
    for (const name of ['Switzerland', 'Austria', 'Hungary', 'Czechia', 'Slovakia', 'Serbia']) {
      expect(LINKS[name].sea).toEqual([]);
    }
  });

  it('gives islands a way off', () => {
    for (const island of ['New Zealand', 'Fiji', 'Madagascar', 'Iceland', 'Australia']) {
      expect(linkedCountries(island).length).toBeGreaterThan(0);
    }
  });

  it('gives nothing for countries that are not linked or unknown', () => {
    expect(linkKind('Germany', 'Japan')).toBeNull();
    expect(linkKind('Atlantis', 'Germany')).toBeNull();
    expect(linkedCountries('Atlantis')).toEqual([]);
  });
});

describe('trips', () => {
  it('measures capital to capital in a straight line', () => {
    expect(distanceKm('Germany', 'France')).toBeGreaterThan(860);
    expect(distanceKm('Germany', 'France')).toBeLessThan(890);
    expect(distanceKm('Germany', 'Germany')).toBe(0);
    expect(distanceKm('Germany', 'Atlantis')).toBeNull();
  });

  it('describes a land trip: Berlin to Paris', () => {
    expect(tripBetween('Germany', 'France')).toMatchObject({ kind: 'land', days: 2 });
  });

  it('describes a sea trip: London to Paris', () => {
    expect(tripBetween('United Kingdom', 'France')).toMatchObject({ kind: 'sea', days: 1 });
  });

  it('takes the same time in both directions', () => {
    expect(tripBetween('France', 'Germany')?.days).toBe(tripBetween('Germany', 'France')?.days);
  });

  it('covers more km per day by sea than by land', () => {
    expect(KM_PER_DAY.sea).toBeGreaterThan(KM_PER_DAY.land);
  });

  it('is faster by sea on a long crossing: Washington to Havana', () => {
    const trip = tripBetween('United States of America', 'Cuba')!;
    expect(trip.days).toBe(3);
    expect(Math.ceil(trip.km / KM_PER_DAY.land)).toBe(4);
  });

  it('always takes at least one day', () => {
    expect(tripBetween('Luxembourg', 'Belgium')!.days).toBeGreaterThanOrEqual(1);
  });

  it('gives nothing when the countries are not linked', () => {
    expect(tripBetween('Germany', 'Japan')).toBeNull();
    expect(tripBetween('Atlantis', 'Germany')).toBeNull();
  });
});
