import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CountryPanel } from './country_panel';

async function show() {
  await TestBed.configureTestingModule({
    imports: [CountryPanel],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  }).compileComponents();
  const fixture = TestBed.createComponent(CountryPanel);
  fixture.componentRef.setInput('place', { name: 'Lyon', country: 'France', lat: 45.75, lon: 4.85, population: 1400000, capital: false });
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('CountryPanel', () => {
  it('names the chosen city and its country', async () => {
    const { el } = await show();
    expect(el.querySelector('h2')?.textContent).toBe('Lyon');
    expect(el.textContent).toContain('France');
  });

  it('shows the population and marks a capital only when it is one', async () => {
    const { fixture, el } = await show();
    expect(el.querySelector('.stats')?.textContent).toContain('1,400,000');
    expect(el.querySelector('.badge')).toBeNull();
    fixture.componentRef.setInput('place', { name: 'Paris', country: 'France', lat: 48.87, lon: 2.33, population: null, capital: true });
    await fixture.whenStable();
    expect(el.querySelector('.badge')?.textContent).toContain('Capital');
    expect(el.querySelector('.stats')?.textContent).toContain('n/a');
  });

  it('asks to be closed when you press Close', async () => {
    const { fixture, el } = await show();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    el.querySelector<HTMLButtonElement>('button.close')?.click();
    expect(closed).toBe(1);
  });

  it('shows a filled star for a favorite and asks to toggle it when pressed', async () => {
    const { fixture, el } = await show();
    fixture.componentRef.setInput('canFavorite', true);
    await fixture.whenStable();
    const star = el.querySelector<HTMLButtonElement>('button.star')!;
    expect(star.textContent?.trim()).toBe('☆');
    let toggled = 0;
    fixture.componentInstance.favoriteToggled.subscribe(() => toggled++);
    star.click();
    expect(toggled).toBe(1);
    fixture.componentRef.setInput('favorite', true);
    await fixture.whenStable();
    expect(star.textContent?.trim()).toBe('★');
    expect(star.getAttribute('aria-pressed')).toBe('true');
  });

  it('turns the star off when nobody is logged in', async () => {
    const { el } = await show();
    expect(el.querySelector<HTMLButtonElement>('button.star')?.disabled).toBe(true);
  });
  describe('things to see', () => {
    const SIGHTS = [
      { title: 'Louvre', extract: 'Art museum in Paris', thumbnail: 'https://img/louvre.jpg', url: 'https://en.wikipedia.org/wiki/Louvre', lat: 48.86, lon: 2.34 },
      { title: 'Arc de Triomphe', extract: 'Monument in Paris', thumbnail: null, url: 'https://en.wikipedia.org/wiki/Arc_de_Triomphe', lat: 48.87, lon: 2.29 },
    ];

    it('shows nothing until a city has asked for its landmarks', async () => {
      const { el } = await show();
      expect(el.querySelector('.sights')).toBeNull();
      expect(el.textContent).not.toContain('No landmarks');
    });

    it('says it is loading', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('sights', { status: 'loading', data: null, error: '' });
      await fixture.whenStable();
      expect(el.querySelector('.loading')).not.toBeNull();
    });

    it('lists each landmark with its photo, name and description', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('sights', { status: 'ok', data: SIGHTS, error: '' });
      await fixture.whenStable();
      const items = el.querySelectorAll('.sights li');
      expect(items.length).toBe(2);
      expect(items[0].querySelector('img')?.getAttribute('src')).toBe('https://img/louvre.jpg');
      expect(items[0].querySelector('.sight-name')?.textContent).toBe('Louvre');
      expect(items[0].querySelector('a')).toBeNull();
      expect(items[0].textContent).toContain('Art museum in Paris');
      expect(items[1].querySelector('img')).toBeNull();
    });

    it('asks to show the landmark on the map when its card is pressed', async () => {
      const { fixture, el } = await show();
      const picked: string[] = [];
      fixture.componentInstance.sightPicked.subscribe((sight) => picked.push(sight.title));
      fixture.componentRef.setInput('sights', { status: 'ok', data: SIGHTS, error: '' });
      await fixture.whenStable();
      el.querySelectorAll<HTMLButtonElement>('button.sight')[1].click();
      expect(picked).toEqual(['Arc de Triomphe']);
    });

    it('links to Wikipedia instead when a landmark has no position to show', async () => {
      const { fixture, el } = await show();
      const nowhere = { title: 'Lost Hall', extract: 'Hall', thumbnail: null, url: 'https://en.wikipedia.org/wiki/Lost_Hall' };
      fixture.componentRef.setInput('sights', { status: 'ok', data: [nowhere], error: '' });
      await fixture.whenStable();
      expect(el.querySelector('button.sight')).toBeNull();
      expect(el.querySelector('.sight a')?.getAttribute('href')).toBe(nowhere.url);
    });

    it('says so when nothing was found', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('sights', { status: 'ok', data: [], error: '' });
      await fixture.whenStable();
      expect(el.textContent).toContain('No landmarks with photos were found near here.');
    });

    it('shows the error and asks to try again', async () => {
      const { fixture, el } = await show();
      let retries = 0;
      fixture.componentInstance.sightsRetry.subscribe(() => retries++);
      fixture.componentRef.setInput('sights', { status: 'error', data: null, error: 'Could not reach the service.' });
      await fixture.whenStable();
      expect(el.querySelector('.error')?.textContent).toContain('Could not reach the service.');
      el.querySelector<HTMLButtonElement>('.error button')!.click();
      expect(retries).toBe(1);
    });
  });
  describe('country facts', () => {
    const FACTS = {
      name: 'France',
      region: 'Europe & Central Asia',
      income: 'High income',
      population: { value: 68000000, year: '2025' },
      gdpPerPerson: { value: 46000.4, year: '2024' },
      lifeExpectancy: { value: 82.46, year: '2023' },
    };

    it('shows nothing until the facts are asked for', async () => {
      const { el } = await show();
      expect(el.querySelector('.facts')).toBeNull();
      expect(el.textContent).not.toContain('No country facts');
    });

    it('shows each fact with the year it is from', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('facts', { status: 'ok', data: FACTS, error: '' });
      await fixture.whenStable();
      const text = el.querySelector('.facts')!.textContent!.replace(/\s+/g, ' ');
      expect(text).toContain('Europe & Central Asia');
      expect(text).toContain('High income');
      const values = [...el.querySelectorAll('.facts dd')].map((dd) => [dd.firstChild?.textContent, dd.querySelector('small')?.textContent]);
      expect(values.slice(2)).toEqual([
        ['68,000,000', '2025'],
        ['$46,000', '2024'],
        ['82.5 years', '2023'],
      ]);
    });

    it('shows n/a for a missing figure', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('facts', { status: 'ok', data: { ...FACTS, gdpPerPerson: null, lifeExpectancy: null }, error: '' });
      await fixture.whenStable();
      expect(el.querySelector('.facts')!.textContent!.match(/n\/a/g)?.length).toBe(2);
    });

    it('says so when there are no facts for the country', async () => {
      const { fixture, el } = await show();
      fixture.componentRef.setInput('facts', { status: 'ok', data: null, error: '' });
      await fixture.whenStable();
      expect(el.textContent).toContain('No country facts were found for France.');
    });

    it('shows the error and asks to try again', async () => {
      const { fixture, el } = await show();
      let retries = 0;
      fixture.componentInstance.factsRetry.subscribe(() => retries++);
      fixture.componentRef.setInput('facts', { status: 'error', data: null, error: 'The service answered with an error (500).' });
      await fixture.whenStable();
      expect(el.querySelector('.error')?.textContent).toContain('(500)');
      el.querySelector<HTMLButtonElement>('.error button')!.click();
      expect(retries).toBe(1);
    });
  });
});
