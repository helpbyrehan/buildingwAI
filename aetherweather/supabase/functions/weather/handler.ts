// Keep upstream configuration in Edge Function secrets, never in config.js.
type Environment = { get(name: string): string | undefined };
type Fetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;
export async function handleWeather(req: Request, env: Environment, fetcher: Fetcher = fetch): Promise<Response> {
  const origin = req.headers.get('origin');
  const allowed = (env.get('ALLOWED_ORIGINS') || 'http://localhost:8000').split(',').map(s => s.trim()).filter(Boolean);
  const cors: Record<string, string> = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Cache-Control': 'no-store' };
  if (origin && allowed.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (origin && !allowed.includes(origin)) return reply({ error: 'Origin is not allowed' }, 403);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'GET') return reply({ error: 'Use GET' }, 405);
  const url = new URL(req.url);
  const readCoordinate = (key: string, max: number) => {
    const text = url.searchParams.get(key);
    if (text === null || text.trim() === '') return null;
    const value = Number(text);
    return Number.isFinite(value) && Math.abs(value) <= max ? value : null;
  };
  const latitude = readCoordinate('latitude', 90), longitude = readCoordinate('longitude', 180);
  if (latitude === null || longitude === null) return reply({ error: 'Valid latitude (-90…90) and longitude (-180…180) are required' }, 400);
  let upstream: URL;
  try {
    upstream = new URL(env.get('API_URL') || '');
    // Fix the destination host/path so this public helper cannot become an arbitrary proxy.
    if (upstream.protocol !== 'https:' || upstream.hostname !== 'api.open-meteo.com' || upstream.pathname !== '/v1/forecast' || upstream.username || upstream.password || upstream.port) throw new Error();
    upstream.search = '';
  } catch { return reply({ error: 'Server API_URL secret is missing or invalid' }, 500); }
  upstream.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day', wind_speed_unit: 'kmh', temperature_unit: 'celsius', timezone: 'UTC' }).toString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetcher(upstream, { signal: controller.signal });
    if (!response.ok) return reply({ error: 'Weather provider is unavailable' }, 502);
    const body = await response.json(), c = body.current;
    const fields = ['temperature_2m', 'relative_humidity_2m', 'wind_speed_10m', 'weather_code', 'is_day'];
    if (!c || !fields.every(k => typeof c[k] === 'number' && Number.isFinite(c[k]))) return reply({ error: 'Weather provider returned incomplete data' }, 502);
    // Exactly the five values required by the school planning sheet. Units: °C, %, km/h.
    return reply({ temperature: c.temperature_2m, humidity: c.relative_humidity_2m, wind_speed: c.wind_speed_10m, weather_code: c.weather_code, is_day: c.is_day });
  } catch { return reply({ error: 'Unable to retrieve live weather. Please try again later.' }, 502); }
  finally { clearTimeout(timer); }
}
