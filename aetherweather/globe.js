(function(){
  'use strict';
  const root=document.getElementById('globe'), status=document.getElementById('globeStatus');
  const rad=Math.PI/180, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layers={satellite:true,dayNight:true,wind:true,temperature:false,rain:false,clouds:false,grid:false,cities:true};
  let renderer,scene,camera,earth,wind,grid,markers,selection,paused=reduced,lat=24,lon=50,distance=3.3,target=null,last=0,lastSun=0,dragging=false,moved=0;
  const pointers=new Map();let previousPinch=0;
  const vector=(la,lo,r=1)=>new THREE.Vector3(Math.cos(la*rad)*Math.cos(lo*rad)*r,Math.sin(la*rad)*r,-Math.cos(la*rad)*Math.sin(lo*rad)*r);
  const assets=window.AETHER_ASSETS||{day:'assets/earth-day.jpg',night:'assets/earth-night.png',clouds:'assets/earth-clouds.png'};
  let uniforms,windPositions,windGeometry,particles,pinPlaces=[];
  function fail(){document.getElementById('globeFallback').hidden=false;status.textContent='WEBGL UNAVAILABLE';}
  function init(){
    try {
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));root.appendChild(renderer.domElement);
      scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,1,.01,30);
      const loader=new THREE.TextureLoader();let loaded=0;
      function texture(src){return loader.load(src,()=>{if(++loaded===3)status.textContent='3D EARTH / READY';},undefined,()=>{status.textContent='TEXTURE LOAD FAILED';document.getElementById('globeFallback').textContent='Earth imagery could not load. Serve the project on localhost instead of opening index.html directly, or use the standalone preview.';document.getElementById('globeFallback').hidden=false;});}
      uniforms={dayMap:{value:texture(assets.day)},nightMap:{value:texture(assets.night)},cloudMap:{value:texture(assets.clouds)},sun:{value:vector(0,0)},satellite:{value:1},lighting:{value:1},clouds:{value:0},heat:{value:0},rain:{value:0}};
      const material=new THREE.ShaderMaterial({uniforms,vertexShader:`varying vec2 vUv;varying vec3 n;void main(){vUv=uv;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`precision highp float;varying vec2 vUv;varying vec3 n;uniform sampler2D dayMap,nightMap,cloudMap;uniform vec3 sun;uniform float satellite,lighting,clouds,heat,rain;
        void main(){float light=dot(normalize(n),sun);float day=smoothstep(-.12,.13,light);float shade=mix(1.,.16+.84*max(light,0.),lighting);
        vec3 base=mix(vec3(.055,.13,.19),texture2D(dayMap,vUv).rgb,satellite);vec3 col=base*shade;
        col+=texture2D(nightMap,vUv).rgb*(1.-day)*lighting*.95;
        float latitude=abs(vUv.y-.5)*2.;float warmth=clamp(1.-latitude+.12*sin(vUv.x*32.)*sin(vUv.y*19.),0.,1.);
        vec3 thermal=mix(vec3(.19,.34,.71),vec3(.97,.42,.18),warmth);thermal=mix(thermal,vec3(.22,.76,.63),.25);
        col=mix(col,thermal*(.6+.4*day),heat*.65);
        float pattern=sin(vUv.x*58.+sin(vUv.y*42.)*2.)+cos(vUv.y*63.-vUv.x*34.);float rainMask=smoothstep(1.15,1.85,pattern)*(.35+.65*(1.-latitude));
        col=mix(col,vec3(.26,.68,.95),rainMask*rain*.85);
        vec4 c=texture2D(cloudMap,vUv);float cloudAmount=c.r*c.a;
        col=mix(col,vec3(.72,.80,.84)*(.23+.77*day),cloudAmount*clouds*.7);
        gl_FragColor=vec4(col,1.);}`});
      earth=new THREE.Mesh(new THREE.SphereGeometry(1,96,64),material);scene.add(earth);
      const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.025,64,48),new THREE.ShaderMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,vertexShader:'varying vec3 n;varying vec3 view;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);view=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n;varying vec3 view;void main(){float a=pow(1.-max(dot(n,view),0.),4.);gl_FragColor=vec4(.18,.48,.65,a*.34);}'}));scene.add(atmosphere);
      grid=new THREE.Group();const gm=new THREE.LineBasicMaterial({color:0x8fc7bf,transparent:true,opacity:.18});
      for(let la=-75;la<=75;la+=15){const p=[];for(let lo=-180;lo<=180;lo+=2)p.push(vector(la,lo,1.006));grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),gm));}
      for(let lo=-180;lo<180;lo+=15){const p=[];for(let la=-90;la<=90;la+=2)p.push(vector(la,lo,1.006));grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),gm));}grid.visible=false;scene.add(grid);
      markers=new THREE.Group();scene.add(markers);
      selection=new THREE.Mesh(new THREE.SphereGeometry(.014,12,8),new THREE.MeshBasicMaterial({color:0xf7dd97}));scene.add(selection);selection.position.copy(vector(26.28,50.21,1.022));
      const count=window.innerWidth<600?550:1050, segments=7;
      particles=Array.from({length:count},()=>({lat:Math.asin(Math.random()*2-1)/rad,lon:Math.random()*360-180,phase:Math.random()*Math.PI*2}));
      windPositions=new Float32Array(count*segments*6);const colors=new Float32Array(windPositions.length);
      for(let i=0;i<count;i++)for(let j=0;j<segments;j++)for(let k=0;k<2;k++){let o=(i*segments*2+j*2+k)*3;let a=.18+.82*(j/segments);colors[o]=.55*a;colors[o+1]=.95*a;colors[o+2]=.81*a;}
      windGeometry=new THREE.BufferGeometry();windGeometry.setAttribute('position',new THREE.BufferAttribute(windPositions,3));windGeometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      wind=new THREE.LineSegments(windGeometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false}));scene.add(wind);updateWind(0);
      new ResizeObserver(resize).observe(root);resize();bindControls();requestAnimationFrame(frame);
    } catch(error){console.warn('Earth unavailable:',error);fail();}
  }
  function flow(la,lo){return {x:7*Math.cos(la*rad*3)+2.8*Math.sin(lo*rad*3+la*rad*2),y:2.2*Math.sin(lo*rad*2)*Math.cos(la*rad*2)};}
  function updateWind(dt){
    const seg=7;let offset=0;
    for(const p of particles){const f=flow(p.lat,p.lon);p.lon=(p.lon+f.x*dt+540)%360-180;p.lat=Math.max(-85,Math.min(85,p.lat+f.y*dt));
      for(let j=0;j<seg;j++){const a=(j-seg)*.065,b=(j+1-seg)*.065;const v1=vector(p.lat+f.y*a,p.lon+f.x*a,1.012),v2=vector(p.lat+f.y*b,p.lon+f.x*b,1.012);windPositions.set([v1.x,v1.y,v1.z,v2.x,v2.y,v2.z],offset);offset+=6;}}
    windGeometry.attributes.position.needsUpdate=true;windGeometry.computeBoundingSphere();
  }
  function resize(){if(!renderer)return;const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function frame(t){requestAnimationFrame(frame);if(document.hidden){last=t;return;}const dt=Math.min((t-last)/1000,.05);last=t;
    if(target){const speed=reduced?1:Math.min(1,dt*5);lat+=(target.lat-lat)*speed;lon+=(((target.lon-lon+540)%360)-180)*speed;if(Math.abs(target.lat-lat)<.01&&Math.abs(((target.lon-lon+540)%360)-180)<.01)target=null;}
    // Fit the sphere even when a narrow tablet column has a portrait aspect ratio.
    const fittedDistance=distance/Math.min(1,camera.aspect);
    camera.position.copy(vector(lat,lon,fittedDistance));camera.lookAt(0,0,0);
    if(t-lastSun>1000){const sun=WeatherCore.subsolar();uniforms.sun.value.copy(vector(sun.lat,sun.lon));lastSun=t;}
    if(!paused&&layers.wind)updateWind(dt);renderer.render(scene,camera);
  }
  function zoom(delta){distance=Math.max(1.55,Math.min(5.5,distance+delta));}
  function bindControls(){
    root.addEventListener('pointerdown',e=>{root.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});target=null;dragging=true;moved=0;previousPinch=0;});
    root.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const prev=pointers.get(e.pointerId);const dx=e.clientX-prev.x,dy=e.clientY-prev.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});moved+=Math.abs(dx)+Math.abs(dy);
      if(pointers.size===2){const [a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(previousPinch)zoom((previousPinch-d)*.009);previousPinch=d;}else{lon-=dx*.27;lat=Math.max(-85,Math.min(85,lat+dy*.27));}});
    root.addEventListener('pointerup',e=>{if(moved<6&&pointers.size===1)pick(e);pointers.delete(e.pointerId);dragging=pointers.size>0;previousPinch=0;});
    root.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);dragging=pointers.size>0;});
    root.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*.13);},{passive:false});
    root.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home'].includes(e.key)){e.preventDefault();target=null;if(e.key==='ArrowLeft')lon-=7;if(e.key==='ArrowRight')lon+=7;if(e.key==='ArrowUp')lat=Math.min(85,lat+7);if(e.key==='ArrowDown')lat=Math.max(-85,lat-7);if(e.key==='+'||e.key==='=')zoom(-.2);if(e.key==='-')zoom(.2);if(e.key==='Home'){distance=3.3;lat=24;lon=50;}}});
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();status.textContent='GRAPHICS CONTEXT LOST';document.getElementById('globeFallback').textContent='Graphics context lost. Reload the page to restore the globe.';document.getElementById('globeFallback').hidden=false;});
  }
  function pick(e){const rect=root.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const hit=ray.intersectObject(earth)[0];if(!hit)return;const n=hit.point.clone().normalize();const la=Math.asin(n.y)/rad,lo=Math.atan2(-n.z,n.x)/rad;
    const near=layers.cities?pinPlaces.find(p=>vector(p.lat,p.lon).distanceTo(n)<.045):null;
    window.dispatchEvent(new CustomEvent('earthselect',{detail:near||{name:'Selected coordinates',country:'Globe selection',lat:+la.toFixed(3),lon:+lo.toFixed(3),private:true}}));
  }
  window.AetherGlobe={
    focus(place){if(!renderer)return;target={lat:Math.max(-85,Math.min(85,place.lat)),lon:place.lon};selection.position.copy(vector(place.lat,place.lon,1.022));},
    zoom,reset(){distance=3.3;target={lat:24,lon:50};},
    setLayer(key,on){layers[key]=on;if(!renderer)return;if(key==='satellite')uniforms.satellite.value=+on;if(key==='dayNight')uniforms.lighting.value=+on;if(key==='temperature')uniforms.heat.value=+on;if(key==='rain')uniforms.rain.value=+on;if(key==='clouds')uniforms.clouds.value=+on;if(key==='wind')wind.visible=on;if(key==='grid')grid.visible=on;if(key==='cities'){markers.visible=on;selection.visible=on;}},
    setPaused(value){paused=value;},isPaused(){return paused;},
    setCities(places){pinPlaces=places;if(!renderer)return;while(markers.children.length){const child=markers.children[0];markers.remove(child);child.geometry.dispose();child.material.dispose();}for(const place of places){const pin=new THREE.Mesh(new THREE.SphereGeometry(.008,8,6),new THREE.MeshBasicMaterial({color:0x9ae8c4}));pin.position.copy(vector(place.lat,place.lon,1.016));markers.add(pin);}}
  };
  if(typeof THREE==='undefined'){fail();return;}init();
})();
