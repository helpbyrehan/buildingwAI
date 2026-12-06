(function (root) {
  'use strict';
  const CURRENT = 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day,apparent_temperature';
  function forecastUrl(place) {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({latitude:place.lat,longitude:place.lon,current:CURRENT,
      hourly:'temperature_2m,weather_code,precipitation_probability,is_day',
      daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone:'auto',timeformat:'unixtime',forecast_days:7});
    return url;
  }
  function validNumber(value) { return typeof value === 'number' && Number.isFinite(value); }
  function validateCurrent(current) {
    return current && ['temperature_2m','relative_humidity_2m','wind_speed_10m','weather_code','is_day'].every(k=>validNumber(current[k]));
  }
  function condition(code) {
    if(code===0)return 'Clear skies'; if(code===1)return 'Mostly clear';if(code===2)return 'Partly cloudy';if(code===3)return 'Overcast';
    if([45,48].includes(code))return 'Fog';if([51,53,55,56,57].includes(code))return 'Drizzle';
    if([61,63,65,66,67,80,81,82].includes(code))return 'Rain';if([71,73,75,77,85,86].includes(code))return 'Snow';
    if([95,96,99].includes(code))return 'Thunderstorms';return 'Unknown conditions';
  }
  function temperature(value, unit='C') {return validNumber(value)?Math.round(unit==='F'?value*9/5+32:value)+'°':'—';}
  function icon(code, isDay=1) {
    if(!validNumber(code))return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" stroke="#7b93a4"/></svg>';
    const cloud = '<path fill="#b6cbd9" d="M5 6h5v2h3v2h2v3H2v-3h1V8h2z"/>';
    const sun='<path fill="#f4d78a" d="M6 1h1v2H6zM1 6h2v1H1zM10 6h2v1h-2zM6 10h1v2H6zM3 3h1v1H3zM9 3h1v1H9zM3 9h1v1H3zM9 9h1v1H9zM4 4h5v5H4z"/>';
    const moon='<path fill="#a2d9ef" d="M5 2h4v2H7v4h4v2H5V8H3V4h2z"/>';
    let shapes=code===0?(isDay?sun:moon):code<3?(isDay?sun:moon)+cloud:cloud;
    if(code>=51&&code<70||code>=80&&code<83)shapes+='<path fill="#76b8de" d="M4 14h1v2H4zM8 14h1v2H8zM12 14h1v2h-1z"/>';
    if(code>=71&&code<=77||code===85||code===86)shapes+='<path fill="#d6f1f3" d="M3 14h2v2H3zM8 14h2v2H8zM13 14h2v2h-2z"/>';
    if(code>=95)shapes+='<path fill="#f4d78a" d="M7 10h4l-2 3h2l-5 4 1-4H5z"/>';
    return '<svg viewBox="0 0 17 18" aria-hidden="true">'+shapes+'</svg>';
  }
  // Approximate NOAA fractional-year solar declination and equation of time.
  function subsolar(date=new Date()) {
    const year=date.getUTCFullYear(), day=(date-Date.UTC(year,0,1))/86400000;
    const hour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
    const days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
    const g=2*Math.PI/days*(Math.floor(day)+(hour-12)/24);
    const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
    const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
    return {lat:dec*180/Math.PI,lon:((180-hour*15-eq/4+540)%360)-180};
  }
  const api={forecastUrl,validNumber,validateCurrent,condition,temperature,icon,subsolar};
  root.WeatherCore=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
