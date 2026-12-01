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
  if(wk!==FM.wxKey){FM.wxKey=wk;FM.wxL.clearLayers();
    if(on)WX.forEach(w=>{const sty={color:'#2C64B5',weight:1.5,dashArray:'6 5',fillColor:'#6C97D6',fillOpacity:.14},
        t=`<b>${esc(w.name)}</b><br>${esc(w.area)} · until ${hm(w.until)}`;
      const lyr=w.geo?L.geoJSON(w.geo,{style:()=>sty}):w.lat!=null?L.circle([w.lat,w.lon],{...sty,radius:(w.r||.5)*111000}):null;
      if(lyr)FM.wxL.addLayer(lyr.bindTooltip(t,{sticky:true,className:'ftip'}))})}
  /* zoom to the filtered sites whenever the filter changes */
  const fk=[...ids].sort().join();
  if(fk!==FM.fitKey&&list.length){FM.fitKey=fk;FM.map.fitBounds(L.latLngBounds(list.map(s=>[s.lat,s.lon])),{padding:[50,50],maxZoom:8})}};

/* Indji alerts through the Vercel function. Opened as a file, or before Indji is set up, this quietly keeps the samples. */
FM.loadWx=()=>{if(location.protocol==='file:')return;
  fetch('/api/weather',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!Array.isArray(j.alerts))return;
    const off=now()-Date.now(),live=j.alerts.map(a=>({name:a.name||'Weather alert',area:a.area||'',until:a.until?a.until+off:now()+HR,
      act:a.act||'Check the forecast and stow trackers if needed.',lat:a.lat,lon:a.lon,r:a.r||.5,geo:a.geo||null,src:'Indji'}));
    WX.splice(0,WX.length,...WX.filter(w=>w.train),...live);FM.src={name:'Indji',at:now()};FM.wxKey='';
    if(ST.view==='fleet')render()}).catch(()=>{})};
FM.loadWx();setInterval(FM.loadWx,5*60*1000);
