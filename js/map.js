/* ROCC Console · live fleet map (Leaflet + CARTO basemap).
   The map element is kept between re-renders, so the 5-second refresh never resets zoom or closes a popup.
   Weather comes from Indji through /api/weather once that is set up on Vercel; until then the sample alerts in data.js show. */
'use strict';
const FM={el:null,map:null,pins:{},list:[],fitKey:'',wxKey:'',src:{name:'sample',at:0}};
FM.ok=()=>typeof L!=='undefined';
FM.unack=s=>activeA().filter(a=>a.sid===s.id&&!a.acked&&!quiet(a)).length;

/* called after every render; moves the one live map into the page's #fmap slot */
FM.mount=()=>{const slot=$('#fmap');if(!slot||!FM.ok())return;
  if(!FM.el){FM.el=document.createElement('div');FM.el.className='lmap';FM.el.setAttribute('aria-label','Fleet map')}
  slot.replaceWith(FM.el);
  if(!FM.map){
    FM.map=L.map(FM.el,{zoomSnap:.25,minZoom:3,maxZoom:14,worldCopyJump:true}).setView([37.5,-97],4.25);
    /* Esri light gray canvas: quiet base so status colours stand out; labels drawn on top of the alert shading */
    const E='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_';
    L.tileLayer(E+'Base/MapServer/tile/{z}/{y}/{x}',{maxZoom:16,attribution:'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors'}).addTo(FM.map);
    FM.map.createPane('labels').style.zIndex=450;FM.map.getPane('labels').style.pointerEvents='none';
    L.tileLayer(E+'Reference/MapServer/tile/{z}/{y}/{x}',{maxZoom:16,pane:'labels'}).addTo(FM.map);
    FM.radar=L.tileLayer(FM.radarUrl(),{opacity:.55,maxZoom:16,maxNativeZoom:12,attribution:'Radar: NWS NEXRAD via Iowa Environmental Mesonet'});
    FM.wxL=L.layerGroup().addTo(FM.map);FM.pinL=L.layerGroup().addTo(FM.map)}
  else FM.map.invalidateSize();
  FM.draw()};

FM.icon=(s,st,un)=>{const r=Math.round(16+Math.min(14,s.cap/35));
  return L.divIcon({className:'',iconSize:[r,r],iconAnchor:[r/2,r/2],tooltipAnchor:[r/2,0],popupAnchor:[0,-r/2],
    html:`<span class="pin ${st}${un?' un':''}${s.bess?' bess':''}"></span>`})};

FM.pop=s=>{const st=status(s),un=FM.unack(s);
  return`<div class="fpop"><div class="fp1"><b>${esc(s.name)}</b><span class="chip">${s.type}</span></div>
   <div class="fp2"><span class="dot ${st}"></span>${esc(st==='ok'?'Running normally':headline(s))}</div>
   <dl><dt>Output</dt><dd>${s.comms?s.mw.toFixed(1):'--'} <span class="mut">of ${Math.round(s.cap)} MW</span></dd>
   <dt>POI voltage</dt><dd>${s.comms?s.poi.toFixed(1)+' kV':'--'}</dd>
   <dt>Alarms</dt><dd>${un?`<b class="red">${un} waiting</b>`:'None waiting'}</dd></dl>
   <div class="fp3">${esc(s.cust)} · ${esc(s.loc)} · ${s.iso}</div>
   <a class="btn sm pri" href="#site-${s.id}">Open site</a></div>`};

FM.draw=()=>{if(!FM.map)return;const list=FM.list,ids=new Set(list.map(s=>s.id));
  Object.keys(FM.pins).forEach(id=>{if(!ids.has(+id)){FM.pinL.removeLayer(FM.pins[id].m);delete FM.pins[id]}});
  list.forEach(s=>{const st=status(s),un=FM.unack(s),k=st+'|'+!!un,z=(9-STR[st])*100+(un?50:0);
    const tip=`<b>${esc(s.name)}</b> · ${esc(STL[st])} · ${s.comms?s.mw.toFixed(0)+' MW':'no data'}`;let p=FM.pins[s.id];
    if(!p){const m=L.marker([s.lat,s.lon],{icon:FM.icon(s,st,un),title:s.name,alt:s.name,riseOnHover:true,zIndexOffset:z})
        .bindTooltip(tip,{direction:'right',className:'ftip'}).bindPopup(()=>FM.pop(s),{className:'fpopw',maxWidth:280,autoPanPadding:[30,30]});
      FM.pinL.addLayer(m);p=FM.pins[s.id]={m,k}}
    else{if(p.k!==k){p.m.setIcon(FM.icon(s,st,un));p.m.setZIndexOffset(z);p.k=k}p.m.setTooltipContent(tip)}});
  /* weather alerts: Indji polygons when available, otherwise circles */
  const on=ST.mapWx!==false,wk=on+'|'+WX.map(w=>w.name+w.until).join();
  if(on!==FM.map.hasLayer(FM.radar))on?FM.radar.addTo(FM.map):FM.map.removeLayer(FM.radar);
  if(wk!==FM.wxKey){FM.wxKey=wk;FM.wxL.clearLayers();
    if(on)WX.forEach(w=>{const sty={color:'#2C64B5',weight:1.5,dashArray:'6 5',fillColor:'#6C97D6',fillOpacity:.14},
        t=`<b>${esc(w.name)}</b><br>${esc(w.area)}${w.until?' · until '+hm(w.until):''}`;
      const lyr=w.geo?L.geoJSON(w.geo,{style:()=>sty}):w.lat!=null?L.circle([w.lat,w.lon],{...sty,radius:(w.r||.5)*111000}):null;
      /* NWS county/zone alerts come without a shape: ring the sites inside instead */
      if(!lyr&&w.sids)w.sids.forEach(id=>{const s=S(id);FM.wxL.addLayer(L.circleMarker([s.lat,s.lon],{...sty,radius:22}).bindTooltip(t,{className:'ftip'}))});
      if(lyr)FM.wxL.addLayer(lyr.bindTooltip(t,{sticky:true,className:'ftip'}))})}
  /* zoom to the filtered sites whenever the filter changes */
  const fk=[...ids].sort().join();
  if(fk!==FM.fitKey&&list.length){FM.fitKey=fk;FM.map.fitBounds(L.latLngBounds(list.map(s=>[s.lat,s.lon])),{padding:[50,50],maxZoom:8})}};

/* Weather source, best first: Indji (through the Vercel function, once its key is set) > National Weather Service > sample alerts.
   NWS is free and needs no key: one request per site location, every 5 minutes, straight from the browser. */
const NWS_ACT=[[/tornado/i,'Tornado. Stow trackers, tell site staff to take shelter, watch breakers for trips.'],
 [/thunderstorm|hail/i,'Hail and high wind possible. Stow trackers if hail is forecast within 30 minutes and log which sites.'],
 [/wind|dust/i,'Expect tracker wind stow. Confirm stow in the HMI.'],
 [/flood/i,'Check substation access and site staff safety before sending anyone out.'],
 [/winter|ice|snow|blizzard|freez|frost/i,'Expect snow or ice derate. Watch for tracker faults and trips.'],
 [/heat/i,'Watch inverter and transformer temperatures.'],
 [/fire|red flag/i,'Fire risk. Tell the site and watch for comms loss.']];
FM.nws=()=>{const locs={};sites.forEach(s=>{const k=s.lat.toFixed(4)+','+s.lon.toFixed(4);(locs[k]=locs[k]||[]).push(s.id)});
  return Promise.allSettled(Object.entries(locs).map(([k,ids])=>fetch('https://api.weather.gov/alerts/active?point='+k,{headers:{Accept:'application/geo+json'}})
      .then(r=>r.ok?r.json():Promise.reject(r.status)).then(j=>({ids,f:j.features||[]})))).then(rs=>{
    const ok=rs.filter(r=>r.status==='fulfilled');if(!ok.length)return Promise.reject('NWS unreachable');const by={};
    ok.forEach(({value:{ids,f}})=>f.forEach(x=>{const p=x.properties,ar=(p.areaDesc||'').split(';').map(t=>t.trim());
      const w=by[p.id]||(by[p.id]={name:p.event,area:ar.slice(0,4).join(', ')+(ar.length>4?` and ${ar.length-4} more`:''),until:Date.parse(p.ends||p.expires)||null,
        act:(NWS_ACT.find(([re])=>re.test(p.event))||[0,p.headline||'See the NWS alert.'])[1],geo:x.geometry,sids:[],src:'NWS'});
      ids.forEach(i=>w.sids.includes(i)||w.sids.push(i))}));
    return Object.values(by)})};
/* live alerts replace the samples; training alerts stay. Real end times are shifted onto the console's simulated clock. */
FM.apply=(list,src)=>{const off=now()-Date.now();
  WX.splice(0,WX.length,...WX.filter(w=>w.train),...list.map(a=>({...a,name:a.name||'Weather alert',area:a.area||'',until:a.until?a.until+off:null,act:a.act||'Check the forecast and stow trackers if needed.',r:a.r||.5,geo:a.geo||null,src})));
  FM.src={name:src,at:now()};FM.wxKey='';if(ST.view==='fleet')render()};
FM.loadWx=()=>{if(FM.radar)FM.radar.setUrl(FM.radarUrl());
  (location.protocol==='file:'?Promise.reject():fetch('/api/weather',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(j=>Array.isArray(j.alerts)?j.alerts:Promise.reject()))
    .then(a=>FM.apply(a,'Indji')).catch(()=>FM.nws().then(a=>FM.apply(a,'NWS')).catch(()=>{}))};
/* NEXRAD radar mosaic (NWS data, tiles from Iowa Environmental Mesonet); the time stamp makes the browser fetch fresh tiles */
FM.radarUrl=()=>'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png?t='+Math.floor(Date.now()/300000);
FM.loadWx();setInterval(FM.loadWx,5*60*1000);
