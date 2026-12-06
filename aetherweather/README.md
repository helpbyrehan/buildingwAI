# AetherWeather

A complete, buildless weather website starter for GitHub Pages. Navy and mint, pixel weather icons, a satellite-textured 3D Earth, city search, real current conditions, forecasts, and an optional Supabase Edge Function for the school assignment.

## Preview it now

Open **AetherWeather-preview.html** for the single-file version. Its renderer, styles, code, and Earth textures are embedded. Internet access is still needed for weather and city search. For reliable browser location permission, use GitHub Pages (HTTPS) or localhost.

For editing, use `index.html` and the separate source files. Serve the project folder locally rather than double-clicking `index.html`, because browsers may block local WebGL texture loading:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000. Stop the server with Ctrl+C. No npm install, framework, API key, account, or build step is required for the default weather website.

## Put it on GitHub Pages

1. Extract the ZIP and create a repository named `aetherweather` in GitHub. A public repository works with GitHub Free. Do not put credentials in the repository.
2. Upload the **contents** of the extracted `aetherweather` folder to the repository root. `index.html` must be at the root, not inside another nested folder. Include `assets/`, `vendor/`, and `.github/workflows/pages.yml`. GitHub Desktop can make uploading hidden folders easier.
3. In the repository, go to **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. Open **Actions → Publish AetherWeather to GitHub Pages → Run workflow**, choose `main`, and run it. If the first automatic run failed before Pages was enabled, rerun it now.
5. When deployment succeeds, open the URL shown in the workflow or Pages settings. For a repository called `aetherweather`, it usually looks like `https://YOUR_USERNAME.github.io/aetherweather/`.

The included workflow also republishes when you push to `main`. If you use another branch name, update `branches: [main]` in `.github/workflows/pages.yml`. All site paths are relative, so repository subpaths work.

The workflow uploads only the website files, assets, and renderer. It does not upload the Supabase source, tests, or local environment files to the Pages artifact. GitHub Pages runs the front end only; the optional helper runs on Supabase.

Official references: [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Features

- Real WebGL sphere with bundled satellite surface, historical night-light texture, and atmospheric rim.
- Approximate UTC day/night terminator recalculated every second from the device clock.
- Mouse/touch drag, pinch/wheel zoom, keyboard arrows, plus/minus, Home, selected-place camera focus, and a pause button. Reduced-motion preferences pause the wind by default.
- Click a destination pin or any point on the globe to fetch weather there. Exact globe/location selections are not persisted.
- Permission-based browser geolocation; never requested automatically. Permission denial, timeout, and insecure origins have useful messages.
- Worldwide city/postal-code search through Open-Meteo Geocoding, with multiple matching places shown.
- Current temperature, humidity, wind speed, weather condition, day/night, apparent temperature, and today's maximum rain probability.
- Six travel destinations with live model estimates: London, Tokyo, Dubai, Paris, New York, and Sydney. Each card changes the selected place and globe focus.
- Hourly forecast at three-hour steps across the next 24 hours and seven-day high/low forecasts, shown in the selected place's timezone.
- Celsius/Fahrenheit and km/h/mph switching.
- Individual satellite, day/night, wind, temperature, precipitation, cloud, grid, and city-pin toggles.
- Fifteen-minute refresh while the page is visible, manual refresh, request timeouts, race protection for rapid city changes, and a small city-weather cache. Cached data always says CACHED. No fabricated weather fallback.
- Responsive layout, keyboard-visible focus, labeled controls, source/privacy notes, and no tracking scripts or external font dependencies.

## Live versus illustrated

| Feature | Source / status |
| --- | --- |
| Current conditions, travel cards, forecast | Live API responses: latest available Open-Meteo model estimates, not local sensor observations |
| City search | Open-Meteo / GeoNames |
| Day/night terminator | Approximate astronomy from the current device UTC clock |
| Earth satellite and night lights | Static historical images; not live satellite imagery |
| Cloud cover overlay | Static image; not today's clouds |
| Wind trails | **SIMULATED**, original mathematical vector field |
| Global temperature colors | **SIMULATED**, illustrative latitude-based pattern; no numeric scale because it is not a forecast grid |
| Global precipitation patches | **SIMULATED**, illustrative mathematical pattern; not radar |
| Coordinate grid / pins | Geographic reference and selected coordinates |

This is a starter inspired by earth.nullschool.net, not a reproduction of its global forecast engine. To make global weather layers live, add a separately licensed, timestamped gridded model feed, interpolation, particle integration, caching, and a real legend. Local Open-Meteo readings cannot truthfully represent a full global wind field.

## School assignment: Supabase helper

The website works immediately with Open-Meteo directly. The ready-to-deploy helper is included at `supabase/functions/weather/`. It reads the required **API_URL** server secret and returns exactly **five** values:

| Returned field | Open-Meteo source | Unit / meaning |
| --- | --- | --- |
| `temperature` | `current.temperature_2m` | °C |
| `humidity` | `current.relative_humidity_2m` | % |
| `wind_speed` | `current.wind_speed_10m` | km/h |
| `weather_code` | `current.weather_code` | WMO weather code |
| `is_day` | `current.is_day` | 1 day / 0 night |

Example response (illustrative, not saved live data):

```json
{"temperature":24,"humidity":48,"wind_speed":12,"weather_code":0,"is_day":1}
```

### Deploy with the Supabase CLI

Install the [official Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), create your own Supabase project, and run these commands **from this project's folder**. Replace the uppercase placeholders first:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set API_URL=https://api.open-meteo.com/v1/forecast
supabase secrets set ALLOWED_ORIGINS=https://YOUR_USERNAME.github.io,http://localhost:8000
supabase functions deploy weather --no-verify-jwt
```

`ALLOWED_ORIGINS` contains origins only: no `/aetherweather/` path and no trailing slash. Add your own HTTPS custom-domain origin if using one. For `http://127.0.0.1:8000`, explicitly add that origin too. The default allowed origin, when no secret is set, is `http://localhost:8000`. The example environment file is a template, not a deployed secret file. Never commit actual `.env` files.

This function is intentionally public because it exposes only public weather and requires no client secret. `supabase/config.toml` also specifies `verify_jwt = false`. It does not access a database or use a service-role key. CORS limits permitted browser origins; it is **not** authentication and does not stop non-browser clients. Add server-side rate limiting or authentication before a high-traffic deployment; free service quotas still apply.

### Connect the front end

Edit `config.js`:

```js
window.AETHER_CONFIG = {
  weatherHelperUrl: "https://YOUR_PROJECT_REF.supabase.co/functions/v1/weather"
};
```

The configured helper supplies the five current fields for the selected place and destination cards. The page still calls Open-Meteo directly for forecasts and apparent temperature, and its geocoding API for city search. A helper failure produces a labeled cached result or an error; it does not silently claim that the helper succeeded by falling back to direct current values.

The function URL is public configuration, not a secret. **Never add a service-role key, Supabase secret key, access token, or API secret to config.js, index.html, or GitHub.** Open-Meteo requires no key for this noncommercial starter. `API_URL` lives in Supabase secrets to satisfy the assignment even though the endpoint URL itself is public.

After changing config, commit the edit to GitHub. To regenerate the standalone preview as well, run:

```sh
python3 scripts/make-preview.py
```

Test the deployed helper in a browser or terminal (sample coordinates):

```sh
curl 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/weather?latitude=26.28&longitude=50.21'
```

Official references: [Supabase secrets](https://supabase.com/docs/guides/functions/secrets), [function configuration](https://supabase.com/docs/guides/functions/function-configuration).

### What the helper handles

Only GET and OPTIONS; origin allowlist; strict numeric coordinate ranges; fixed upstream host/path to avoid arbitrary proxying; upstream timeout; provider-error handling; null-value validation; exactly five numeric fields; no-store responses; no request-coordinate logging in project code. Hosting providers may independently retain infrastructure logs.

## Project files

```text
index.html                     Page structure
styles.css                     Responsive navy/mint design
config.js                      Public optional helper URL
weather-core.js                Weather formatting and solar calculation
app.js                         Weather, search, forecast and UI
globe.js                       3D Earth, shaders, controls and simulation
assets/                        Bundled Earth textures and favicon
vendor/                        Three.js renderer and its license
supabase/functions/weather/    Helper entry point and testable handler
supabase/config.toml           Public weather function configuration
supabase/.env.example          Server environment template
.github/workflows/pages.yml    GitHub Pages deployment
scripts/weather.test.mjs        Meaningful data/helper tests
scripts/make-preview.py         Single-file preview generator
AetherWeather-preview.html     Generated self-contained front end
THIRD_PARTY.md                 Attribution and source links
TESTING.md                     What was verified and what wasn't
```

## Verification and local tests

With Node.js 24 or newer:

```sh
node --test scripts/weather.test.mjs
```

The test runner executes the shared handler with mock upstream responses; Supabase hosting is not required. Browser verification and remaining limits are recorded in TESTING.md.

## Privacy and limits

Geolocation is opt-in. Coordinates go to Open-Meteo and, if configured, your Supabase function. They stay in page memory and are not written to this page's weather cache. Regular searched/destination city weather is cached locally, with a 24-hour validity limit and up to 16 entries. Clearing site data removes that cache. There are no analytics or account sign-ins in the front end.

Weather and search need the network and may hit API quotas. A first visit without internet shows an error, not demo weather. The standalone globe works offline after opening its file; modular `index.html` should be served over HTTP(S). Location permission needs a secure context and may be restricted in embedded browsers. The globe needs WebGL; if unavailable, the rest of the weather UI still works. Device clocks affect day/night accuracy. The sun calculation is approximate, not navigation-grade. Wind is drawn on the globe, has no measured speed scale, and is not linked to selected-city wind speed.

This package has not created or published a GitHub repository or deployed a Supabase project. Those account-specific steps require your repository and project. See THIRD_PARTY.md for licenses, provider terms, and attribution.
