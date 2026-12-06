(function(){
  'use strict';
  const $=id=>document.getElementById(id), W=WeatherCore;
  const places=[
    {name:'London',country:'United Kingdom',lat:51.507,lon:-.128},
    {name:'Tokyo',country:'Japan',lat:35.676,lon:139.65},
    {name:'Dubai',country:'United Arab Emirates',lat:25.204,lon:55.27},
    {name:'Paris',country:'France',lat:48.857,lon:2.352},
    {name:'New York',country:'United States',lat:40.713,lon:-74.006},
    {name:'Sydney',country:'Australia',lat:-33.869,lon:151.209}
  ];
  let selected={name:'Al Khobar',country:'Saudi Arabia',lat:26.28,lon:50.21}, unit='C', activeData=null, activeStale=false, range='hourly',sequence=0,selectionController=null;
  const memory=new Map(), cardData=new Map();let toastTimer;
  const helper=(window.AETHER_CONFIG?.weatherHelperUrl||'').trim();
  const key=p=>`${p.lat.toFixed(3)},${p.lon.toFixed(3)}:${helper?'helper':'direct'}`;
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6500);}
  function cacheRead(place){if(place.private)return null;const k=key(place);if(memory.has(k)&&Date.now()-memory.get(k).fetched<86400000)return memory.get(k);try{const val=JSON.parse(localStorage.getItem('aether-weather:'+k));if(val&&Date.now()-val.fetched<86400000&&W.validateCurrent(val.data.current)){memory.set(k,val);return val;}}catch{}return null;}
  function cacheWrite(place,value){if(place.private)return;const k=key(place);memory.set(k,value);try{localStorage.setItem('aether-weather:'+k,JSON.stringify(value));const keys=Object.keys(localStorage).filter(k=>k.startsWith('aether-weather:'));while(keys.length>16)localStorage.removeItem(keys.shift());}catch{}}
  async function json(url,signal){const controller=new AbortController();const abort=()=>controller.abort();if(signal){if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});}const timeout=setTimeout(abort,14000);try{const response=await fetch(url,{signal:controller.signal,referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('Weather service returned '+response.status);return await response.json();}finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}}
  async function weather(place,signal){
    const requests=[json(W.forecastUrl(place),signal)];
    if(helper){const url=new URL(helper);if(url.protocol!=='https:'&&url.hostname!=='localhost'&&url.hostname!=='127.0.0.1')throw new Error('Helper must use HTTPS');url.searchParams.set('latitude',place.lat);url.searchParams.set('longitude',place.lon);requests.push(json(url,signal));}
    const results=await Promise.all(requests);const data=results[0];
    if(helper){const current=results[1];data.current={...data.current,temperature_2m:current.temperature,relative_humidity_2m:current.humidity,wind_speed_10m:current.wind_speed,weather_code:current.weather_code,is_day:current.is_day};}
    if(!W.validateCurrent(data.current)||!Array.isArray(data.hourly?.time)||!Array.isArray(data.daily?.time))throw new Error('Invalid weather response');
    return {data,fetched:Date.now()};
  }
  function time(epoch,options={}){try{return new Intl.DateTimeFormat('en-GB',{timeZone:activeData?.timezone||'UTC',...options}).format(new Date(epoch*1000));}catch{return new Date(epoch*1000).toISOString().slice(11,16);}}
  function paintCurrent(){
    const current=activeData?.current;
    $('temperature').textContent=W.temperature(current?.temperature_2m,unit);
    $('weatherIcon').innerHTML=W.icon(current?.weather_code,current?.is_day);
    $('condition').textContent=current?W.condition(current.weather_code):'Weather unavailable';
    $('humidity').textContent=W.validNumber(current?.relative_humidity_2m)?current.relative_humidity_2m+'%':'—';
    $('windSpeed').textContent=W.validNumber(current?.wind_speed_10m)?(unit==='F'?Math.round(current.wind_speed_10m*.621371)+' mph':Math.round(current.wind_speed_10m)+' km/h'):'—';
    $('feelsLike').textContent=W.temperature(current?.apparent_temperature,unit)+(W.validNumber(current?.apparent_temperature)?unit:'');
    const chance=activeData?.daily?.precipitation_probability_max?.[0];$('rainChance').textContent=W.validNumber(chance)?chance+'%':'—';
    $('dayBadge').textContent=current?(current.is_day?'DAY':'NIGHT'):'—';
  }
  function paintForecast(){
    const holder=$('forecastCards');holder.replaceChildren();
    if(!activeData){const empty=document.createElement('p');empty.className='empty';empty.textContent='Forecast unavailable. Search a city or refresh to try again.';holder.append(empty);$('forecastStatus').textContent='Waiting for weather';return;}
    $('forecastStatus').textContent=`${selected.name} · ${activeData.timezone||'UTC'} · ${activeStale?'cached forecast':'live forecast'} · temperatures in °${unit}`;
    const daily=range==='daily', data=daily?activeData.daily:activeData.hourly;
    const now=Math.floor(Date.now()/1000);const indices=daily?data.time.map((_,i)=>i).slice(0,7):data.time.map((v,i)=>({v,i})).filter(o=>o.v>=now-1800).filter((_,i)=>i%3===0).slice(0,8).map(o=>o.i);
    holder.style.gridTemplateColumns=daily&&window.innerWidth>860?'repeat(7,1fr)':'';
    if(!indices.length){const empty=document.createElement('p');empty.className='empty';empty.textContent='This cached forecast has expired. Refresh for a new forecast.';holder.append(empty);return;}
    for(const i of indices){const box=document.createElement('div');box.className='forecast-item';
      const label=document.createElement('span');label.className='time';label.textContent=daily?time(data.time[i],{weekday:'short',day:'numeric'}):time(data.time[i],{hour:'2-digit',minute:'2-digit'});
      const visual=document.createElement('span');visual.innerHTML=W.icon(data.weather_code[i],daily?1:data.is_day?.[i]);visual.title=W.condition(data.weather_code[i]);
      const temp=document.createElement('strong');temp.textContent=W.temperature(daily?data.temperature_2m_max[i]:data.temperature_2m[i],unit);
      const detail=document.createElement('small');const probability=daily?data.precipitation_probability_max?.[i]:data.precipitation_probability?.[i];
      detail.textContent=daily?`Low ${W.temperature(data.temperature_2m_min?.[i],unit)} · ${W.validNumber(probability)?probability+'% rain':'rain —'}`:W.validNumber(probability)?probability+'% rain chance':'Rain chance —';
      box.append(label,visual,temp,detail);holder.append(box);
    }
  }
  function renderData(value,stale){activeData=value?.data||null;activeStale=stale;paintCurrent();paintForecast();
    if(value){const fetched=new Date(value.fetched).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});const modelTime=activeData.current.time?time(activeData.current.time,{hour:'2-digit',minute:'2-digit'}):'';
      $('weatherStatus').className='data-status '+(stale?'stale':'live');$('weatherStatus').textContent=stale?`CACHED · retrieved ${new Date(value.fetched).toLocaleString()} · refresh to retry`:`LIVE · retrieved ${fetched} · model ${modelTime} local${helper?' · via Supabase':''}`;
    }
  }
  async function select(place,{focus=true}={}){
    selected=place;const token=++sequence;selectionController?.abort();selectionController=new AbortController();
    $('placeName').textContent=place.name;$('placeRegion').textContent=place.country||'';
    const coordinate=(v,pos,neg)=>Math.abs(v).toFixed(2)+'° '+(v>=0?pos:neg);
    $('coords').textContent=coordinate(place.lat,'N','S')+' · '+coordinate(place.lon,'E','W');
    if(focus)AetherGlobe.focus(place);updateCardSelection();
    activeData=null;const cached=cacheRead(place);if(cached)renderData(cached,true);else{paintCurrent();paintForecast();$('condition').textContent='Reading the atmosphere…';$('weatherStatus').className='data-status';$('weatherStatus').textContent='Connecting to Open-Meteo'+(helper?' + Supabase':'')+'…';}
    $('refresh').disabled=true;
    try{const value=await weather(place,selectionController.signal);if(token!==sequence)return;cacheWrite(place,value);renderData(value,false);}
    catch(error){if(token!==sequence)return;if(cached){renderData(cached,true);toast('Weather connection failed. Showing labeled cached data.');}else{activeData=null;paintCurrent();paintForecast();$('weatherStatus').className='data-status stale';$('weatherStatus').textContent='Unable to retrieve live weather. Please try again later.';}}
    finally{if(token===sequence)$('refresh').disabled=false;}
  }
  function createDestinationCards(){for(const place of places){const button=document.createElement('button');button.className='destination';button.dataset.key=key(place);button.setAttribute('aria-label','Show weather for '+place.name);button.addEventListener('click',()=>select(place));const city=document.createElement('span');city.className='city';city.textContent=place.name;const country=document.createElement('span');country.className='country';country.textContent=place.country;button.append(city,country);for(const name of ['reading','summary','stamp']){const el=document.createElement('span');el.className=name;button.append(el);}$('destinationCards').append(button);paintCard(place);}}
  function paintCard(place){const button=[...$('destinationCards').children].find(b=>b.dataset.key===key(place));if(!button)return;const entry=cardData.get(key(place)),current=entry?.value.data.current;button.querySelector('.reading').innerHTML='<span>'+W.temperature(current?.temperature_2m,unit)+'</span>'+W.icon(current?.weather_code,current?.is_day);button.querySelector('.summary').textContent=current?W.condition(current.weather_code):'No weather available';button.querySelector('.stamp').textContent=entry?(entry.stale?'CACHED':'LIVE · '+new Date(entry.value.fetched).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})):'AWAITING DATA';}
  function updateCardSelection(){for(const button of $('destinationCards').children){const active=button.dataset.key===key(selected);button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));}}
  async function loadDestinations(){await Promise.allSettled(places.map(async place=>{const k=key(place),cached=cacheRead(place);if(cached){cardData.set(k,{value:cached,stale:true});paintCard(place);}try{const value=await weather(place);cacheWrite(place,value);cardData.set(k,{value,stale:false});}catch{if(!cached)cardData.delete(k);}paintCard(place);}));const live=[...cardData.values()].filter(v=>!v.stale).length;$('destStatus').textContent=`${live} of 6 live · select a destination`;}
  let searchSequence=0,searchController;
  $('searchForm').addEventListener('submit',async event=>{event.preventDefault();const query=$('citySearch').value.trim();if(query.length<2){$('searchStatus').textContent='Enter at least two characters.';return;}const token=++searchSequence;searchController?.abort();searchController=new AbortController();$('searchStatus').textContent='Searching the world…';$('searchResults').replaceChildren();try{const url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.search=new URLSearchParams({name:query,count:5,language:'en',format:'json'});const data=await json(url,searchController.signal);if(token!==searchSequence)return;const results=data.results||[];$('searchStatus').textContent=results.length?'Choose a place below':'No cities found. Try a nearby city or a different spelling.';for(const result of results){const button=document.createElement('button');button.type='button';button.textContent=result.name;const sub=document.createElement('small');sub.textContent=[result.admin1,result.country].filter(Boolean).join(', ');button.append(sub);button.addEventListener('click',()=>{select({name:result.name,country:[result.admin1,result.country].filter(Boolean).join(', '),lat:result.latitude,lon:result.longitude});$('searchResults').replaceChildren();$('searchStatus').textContent='Selected '+result.name;$('citySearch').value='';});$('searchResults').append(button);}}catch{if(token===searchSequence)$('searchStatus').textContent='City search is unavailable. Please try again.';}});
  $('citySearch').addEventListener('input',()=>{searchSequence++;searchController?.abort();$('searchResults').replaceChildren();$('searchStatus').textContent='Press Enter or the search button to find cities';});
  $('locate').addEventListener('click',()=>{
    if(!window.isSecureContext){toast('Location needs HTTPS or localhost. You can still search a city.');return;}if(!navigator.geolocation){toast('Location is unavailable in this browser. Search a city instead.');return;}
    $('locate').disabled=true;$('locate').textContent='◎ Locating…';
    navigator.geolocation.getCurrentPosition(position=>{select({name:'Your location',country:'Permission granted · approximate coordinates',lat:position.coords.latitude,lon:position.coords.longitude,private:true});$('locate').disabled=false;$('locate').textContent='◎ Use my location';},error=>{toast(error.code===1?'Location permission was declined. Search a city to explore.':error.code===3?'Location took too long. Please retry or search a city.':'Your location could not be found. Search a city instead.');$('locate').disabled=false;$('locate').textContent='◎ Use my location';},{enableHighAccuracy:false,timeout:12000,maximumAge:300000});
  });
  $('units').addEventListener('click',()=>{unit=unit==='C'?'F':'C';$('units').textContent=unit==='C'?'°C / °F':'°F / °C';$('units').setAttribute('aria-label',unit==='C'?'Switch to Fahrenheit':'Switch to Celsius');paintCurrent();paintForecast();places.forEach(paintCard);});
  $('focus').addEventListener('click',()=>AetherGlobe.focus(selected));$('refresh').addEventListener('click',()=>select(selected,{focus:false}));
  $('zoomIn').addEventListener('click',()=>AetherGlobe.zoom(-.25));$('zoomOut').addEventListener('click',()=>AetherGlobe.zoom(.25));$('resetView').addEventListener('click',()=>{AetherGlobe.reset();AetherGlobe.focus(selected);});
  function paintPause(){const paused=AetherGlobe.isPaused();$('pause').textContent=paused?'▷':'Ⅱ';$('pause').setAttribute('aria-pressed',String(paused));$('pause').setAttribute('aria-label',paused?'Resume animation':'Pause animation');}
  $('pause').addEventListener('click',()=>{AetherGlobe.setPaused(!AetherGlobe.isPaused());paintPause();});paintPause();
  document.querySelectorAll('[data-layer]').forEach(input=>input.addEventListener('change',()=>{AetherGlobe.setLayer(input.dataset.layer,input.checked);const simulated=[...document.querySelectorAll('[data-layer]:checked')].filter(i=>['wind','temperature','rain'].includes(i.dataset.layer)).map(i=>({wind:'WIND FLOW',temperature:'TEMPERATURE',rain:'PRECIPITATION'})[i.dataset.layer]);$('layerSummary').textContent=simulated.length?simulated.join(' + ')+' · SIMULATED':document.querySelector('[data-layer="dayNight"]').checked?'STATIC EARTH · UTC DAY / NIGHT':'STATIC EARTH · UNIFORM LIGHTING';}));
  for(const [id,value]of[['hourlyTab','hourly'],['dailyTab','daily']])$(id).addEventListener('click',()=>{range=value;$('hourlyTab').setAttribute('aria-pressed',String(value==='hourly'));$('dailyTab').setAttribute('aria-pressed',String(value==='daily'));paintForecast();});
  const openAbout=()=>$('about').showModal();$('aboutButton').addEventListener('click',openAbout);$('creditsButton').addEventListener('click',openAbout);$('closeAbout').addEventListener('click',()=>$('about').close());$('about').addEventListener('click',event=>{if(event.target===$('about')){const r=$('about').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('about').close();}});
  window.addEventListener('earthselect',event=>select(event.detail));
  window.addEventListener('resize',()=>{if(activeData)paintForecast();});
  function clock(){$('clock').textContent=new Date().toISOString().slice(11,19)+' UTC';}clock();setInterval(clock,1000);
  createDestinationCards();AetherGlobe.setCities(places);select(selected);loadDestinations();
  setInterval(()=>{if(!document.hidden){select(selected,{focus:false});loadDestinations();}},15*60*1000);
})();
