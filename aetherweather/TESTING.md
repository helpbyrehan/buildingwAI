# Verification

Checked on 1 December 2026.

## Automated data and helper checks

`node --test scripts/weather.test.mjs`: **9 passing, 0 failures**.

- Exactly five returned values, correct mapping and fixed units.
- Rejects missing, blank, invalid, and out-of-range coordinates without upstream calls; accepts zero and Southern Hemisphere coordinates.
- CORS preflight, origin rejection, and unsupported methods.
- Rejects absent/invalid API_URL and arbitrary proxy targets.
- Handles rate-limit/upstream failures, missing readings, and network exceptions.
- Forecast request includes Unix timestamps, timezone selection, and hourly/seven-day data.
- Correct freezing-point/Fahrenheit conversion, unknown codes, and null readings.
- Sun position at equinox and both solstices, including its UTC longitude change.

JavaScript syntax checks passed for app.js, globe.js, weather-core.js, and config.js. The helper is executed by the Node test runner with injected environment/fetch implementations; its Deno entry point still needs a real deployment check.

## Browser checks

- Local static server returned HTTP 200; bundled textures and renderer loaded.
- Actual WebGL Earth rendered with its satellite surface, night side, and wind trails. No application or shader errors were captured; the bundled Three.js classic build emits its upstream deprecation warning.
- Open-Meteo current conditions and all six destination cards returned real values.
- Search for Singapore returned multiple matching places; selecting a result updated weather, coordinates, timezone, and camera focus.
- Destination selection updated current weather and forecast.
- Celsius/Fahrenheit switch updated current readings, wind units, destination cards, and forecast.
- 24-hour and seven-day tabs, grid and temperature layer checkboxes, and source/privacy dialog worked.
- Phone viewport at 390 CSS pixels had no horizontal page overflow. Narrow/tablet globe sizing was adjusted to fit its column and rechecked.
- Standalone preview rendering and its embedded textures were checked separately after generation.

## Limits of verification

No repository was supplied, so GitHub Actions/Pages was not actually deployed. No Supabase project or credentials were supplied, so the helper was validated locally but not deployed. Actual location permission was not granted or precise personal coordinates transmitted during testing. Physical phone pinch gestures, graphics-context recovery, every browser/device combination, real rate-limit exhaustion, and a live offline/cache transition were not exhaustively tested. These remain manual acceptance checks for the owner.
