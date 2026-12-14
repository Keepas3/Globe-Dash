export interface Route {
  start: string;
  destination: string;
}

export function pickRoute(countries: readonly string[], random: () => number = Math.random): Route | null {
  if (countries.length < 2) return null;
  const a = Math.floor(random() * countries.length);
  let b = Math.floor(random() * (countries.length - 1));
  if (b >= a) b++; 
  return { start: countries[a], destination: countries[b] };
}