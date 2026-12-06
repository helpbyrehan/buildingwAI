import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {handleWeather} from '../supabase/functions/weather/handler.ts';
const require=createRequire(import.meta.url), W=require('../weather-core.js');
const env={get:key=>({API_URL:'https://api.open-meteo.com/v1/forecast',ALLOWED_ORIGINS:'https://student.github.io,http://localhost:8000'})[key]};
const payload={current:{temperature_2m:24,relative_humidity_2m:48,wind_speed_10m:12,weather_code:0,is_day:1}};
const url='https://project.supabase.co/functions/v1/weather';
const request=(query='',options={})=>new Request(url+query,options);
test('helper returns exactly five school values and fixes upstream units',async()=>{
  const response=await handleWeather(request('?latitude=26.28&longitude=50.21',{headers:{origin:'https://student.github.io'}}),env,async upstream=>{
    assert.equal(upstream.hostname,'api.open-meteo.com');assert.equal(upstream.searchParams.get('wind_speed_unit'),'kmh');assert.equal(upstream.searchParams.get('temperature_unit'),'celsius');assert.equal(upstream.searchParams.get('latitude'),'26.28');
    assert.equal(upstream.searchParams.get('current').split(',').length,5);return Response.json(payload);
  });
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{temperature:24,humidity:48,wind_speed:12,weather_code:0,is_day:1});assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://student.github.io');
});
test('helper rejects missing, blank, nonnumeric and out-of-range coordinates without calling upstream',async()=>{
  for(const query of ['','?latitude=&longitude=0','?latitude=0&longitude=','?latitude=91&longitude=0','?latitude=0&longitude=-181','?latitude=NaN&longitude=0']){
    const response=await handleWeather(request(query),env,async()=>{assert.fail('upstream must not be called');});assert.equal(response.status,400,query);
  }
});
test('helper accepts zero coordinates and negative hemisphere coordinates',async()=>{
  for(const query of ['?latitude=0&longitude=0','?latitude=-33.87&longitude=151.21'])assert.equal((await handleWeather(request(query),env,async()=>Response.json(payload))).status,200);
});
test('helper preflight and origin restrictions',async()=>{
  const preflight=await handleWeather(request('',{method:'OPTIONS',headers:{origin:'https://student.github.io'}}),env);assert.equal(preflight.status,204);
  const blocked=await handleWeather(request('?latitude=0&longitude=0',{headers:{origin:'https://other.example'}}),env);assert.equal(blocked.status,403);assert.equal(blocked.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal((await handleWeather(request('',{method:'POST'}),env)).status,405);
});
test('helper refuses invalid secret configuration and arbitrary proxy destinations',async()=>{
  for(const value of [undefined,'https://evil.example/path','http://api.open-meteo.com/v1/forecast'])assert.equal((await handleWeather(request('?latitude=0&longitude=0'),{get:k=>k==='API_URL'?value:undefined})).status,500);
});
test('helper reports provider failures and null readings instead of inventing values',async()=>{
  const req=request('?latitude=0&longitude=0');
  for(const provider of [async()=>new Response('unavailable',{status:429}),async()=>Response.json({current:{...payload.current,temperature_2m:null}}),async()=>{throw new Error('offline');}])assert.equal((await handleWeather(req,env,provider)).status,502);
});
test('forecast uses real Unix times, all five current fields, hourly and seven-day data',()=>{
  const url=W.forecastUrl({lat:-33.87,lon:151.21});assert.equal(url.searchParams.get('timeformat'),'unixtime');assert.equal(url.searchParams.get('forecast_days'),'7');assert.equal(url.searchParams.get('timezone'),'auto');assert.ok(url.searchParams.get('current').includes('relative_humidity_2m'));assert.ok(url.searchParams.get('hourly').includes('precipitation_probability'));
});
test('weather presentation handles freezing, Fahrenheit, unknown codes and missing readings',()=>{
  assert.equal(W.temperature(0,'F'),'32°');assert.equal(W.temperature(-40,'F'),'-40°');assert.equal(W.temperature(null),'—');assert.equal(W.condition(96),'Thunderstorms');assert.equal(W.condition(999),'Unknown conditions');assert.equal(W.validateCurrent({temperature_2m:null}),false);
});
test('UTC sun position follows equinox and solstice and moves 180 degrees in 12 hours',()=>{
  const june=W.subsolar(new Date('2026-06-21T12:00:00Z')),dec=W.subsolar(new Date('2026-12-21T12:00:00Z')),equinox=W.subsolar(new Date('2026-03-20T12:00:00Z'));
  assert.ok(june.lat>23&&june.lat<24);assert.ok(dec.lat< -23&&dec.lat> -24);assert.ok(Math.abs(equinox.lat)<1);assert.ok(Math.abs(equinox.lon)<3);
  const midnight=W.subsolar(new Date('2026-03-20T00:00:00Z'));assert.ok(Math.abs(Math.abs(midnight.lon-equinox.lon)-180)<1);
});
