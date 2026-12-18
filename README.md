# GlobeDash

An Angular app for researching and planning a trip.

## Features

- **Map:** pick a city to see country facts, weather and things to see. Search any city, or let the app surprise you.
- **Countries:** a sortable list you can filter by letter, continent or name, with the bigger cities of each country.
- **Plan a trip** (needs login): choose dates and a destination to see landmarks, the forecast, distance from home, a budget check and a currency converter.
- **Favorites:** logged in users can star cities.

## Setup

You need [Node.js](https://nodejs.org/) and npm.

```bash
npm install
npm start
```

Then open `http://localhost:4200/`.

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app and reloads on changes |
| `npm test` | Runs the unit tests with Vitest |
| `npm run build` | Builds into `dist/` |


## Architecture

Standalone components, signals and lazy loaded routes. Components handle the screen, and services handle data.

```
src/app/
  pages/    one component per route
  shared/   components used by the pages (map, city panel, search, weather, status)
  layout/   navigation bar
  core/     services, route guard, data types and stored data
```

| Route | Page | Login |
| --- | --- | --- |
| `/` | Map | No |
| `/countries` | Countries | No |
| `/login` | Login | No |
| `/plan` | Plan a trip | Yes |

- **Services** call the APIs with `HttpClient` and turn each reply into the app's own types.
- **`Tracker`** (`core/tracker.ts`) holds the loading, success and error state of a request. `StatusMessage` shows the spinner, or the error with a "Try again" button.
- **`authGuard`** sends visitors who are not logged in to `/login`, then back to the page they wanted.
- **Saved data** (session, favorites, home country and city) is kept in `localStorage`.
- **Stored data:** country shapes are in `public/countries.geojson`, and cities, capitals and daily costs are in `core/*.data.ts`. The files in `scripts/` generate them.

## API documentation

All requests are `GET` and none needs a key.

### World Bank (`core/country_api_service.ts`, `core/country_facts.ts`)

| Endpoint | Parameters | Returns |
| --- | --- | --- |
| `https://api.worldbank.org/v2/country` | `format=json`, `per_page=400` | Countries with codes, capital, coordinates, region and income level |
| `https://api.worldbank.org/v2/country/all/indicator/{code}` | `format=json`, `per_page=400`, `mrnev=1` (latest value) | One value and year per country |

Indicator codes: `SP.POP.TOTL` (population), `NY.GDP.PCAP.CD` (GDP per person), `SP.DYN.LE00.IN` (life expectancy).

### Open-Meteo (`core/weather_service.ts`, `core/place_service.ts`)

| Endpoint | Parameters | Returns |
| --- | --- | --- |
| `https://api.open-meteo.com/v1/forecast` | `latitude`, `longitude`, `daily`, `timezone=auto`, and `forecast_days` or `start_date` and `end_date` | Daily weather code, high, low, rain and wind |
| `https://geocoding-api.open-meteo.com/v1/search` | `name`, `count=8`, `language=en`, `format=json` | Matching places with country, coordinates and population |

### Wikipedia (`core/country_api_service.ts`)

Endpoint: `https://en.wikipedia.org/w/api.php` with `action=query`, `format=json` and `origin=*`.

| Query | Main parameters | Returns |
| --- | --- | --- |
| Category search | `list=search`, `srsearch=incategory:"Tourist attractions in {city}"` | Page titles |
| Nearby search | `list=geosearch`, `gscoord`, `gsradius=10000` | Titles of pages near the city |
| Page details | `titles`, `prop=pageimages\|description\|pageviews\|coordinates` | Photo, description, views and position |
| Country landmarks | `generator=search`, `gsrsearch`, `prop=pageimages\|extracts\|info\|coordinates` | Pages with a summary and photo |

City results are filtered to sights near the city, ranked by page views and limited to 9.

### Frankfurter (`core/currency_service.ts`)

| Endpoint | Parameters | Returns |
| --- | --- | --- |
| `https://api.frankfurter.dev/v1/currencies` | none | Currency codes and names |
| `https://api.frankfurter.dev/v1/latest` | `amount`, `from`, `to` | Converted amount and the rate date |

### Other sources

| Source | Used for |
| --- | --- |
| [Natural Earth](https://www.naturalearthdata.com/) | Country shapes and cities (stored) |
| [Packzup](https://packzup.com/travel-cost-index-2026/) | Typical daily costs (stored) |
| [Esri](https://www.esri.com/) | Map background images |

## Limitations

- Forecasts reach 16 days ahead.
- Flight time is an estimate from straight-line distance, not real flight data.
- Landmark results depend on how Wikipedia is organized.
- Saved data stays in one browser.
