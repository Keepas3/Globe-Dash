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
});
