import { handleWeather } from './handler.ts';
Deno.serve((req: Request) => handleWeather(req, Deno.env));
