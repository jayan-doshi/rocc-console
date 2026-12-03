/* ROCC Console · monitoring views: fleet, alarms, AVR & voltage, site detail. */
'use strict';
const V={};
/* one header block per page: title, live status items, buttons, filters */
const pageHead=(title,status,actions='',filters='',o={})=>`<section class="phead"><div class="ph1"><div><h1>${title}</h1>${status&&status.length?`<p class="ps">${status.filter(Boolean).map(x=>`<span>${x}</span>`).join('')}</p>`:''}${o.sub?`<p class="ps2">${o.sub}</p>`:''}</div>${actions?`<div class="ctrls">${actions}</div>`:''}</div>${filters?`<div class="pf ${o.pfc||''}">${filters}</div>`:''}</section>`;
const NT='<span class="chip dim" title="No tag mapped for this site. Check the HMI.">No tag</span>';
const bad=(n,txt,c='red')=>n?`<b class="${c}">${txt}</b>`:txt;
const selOpts=(arr,cur,all)=>`<option value="All">${all}</option>`+arr.map(v=>`<option ${cur===v?'selected':''}>${esc(v)}</option>`).join('');
function siteFilterBar(f,p,extra=''){
  return`<div class="seg" role="group" aria-label="Site type">${['All','PV','BESS'].map(t=>`<button data-act="${p}-type" data-v="${t}" class="${f.type===t?'on':''}" aria-pressed="${f.type===t}">${t}</button>`).join('')}</div>
   <select data-chg="${p}-cust" aria-label="Customer">${selOpts(CUSTS,f.cust,'All customers')}</select>
   <select data-chg="${p}-iso" aria-label="Region">${selOpts(ISOS,f.iso,'All regions')}</select>${extra}`}

/* ================= FLEET ================= */
V.fleet=()=>{
  const ff=ST.ff,on=ff.type!=='All'||ff.cust!=='All'||ff.iso!=='All';
  const base=sites.filter(s=>siteMatch(ff,s)),ids=new Set(base.map(s=>s.id));
  const live=base.filter(s=>s.comms),tot=live.reduce((a,s)=>a+Math.max(0,s.mw),0),cap=Math.round(base.reduce((a,s)=>a+s.cap,0));
  const act=activeA().filter(a=>ids.has(a.sid)),crit=act.filter(a=>a.sev==='Critical').length,un=act.filter(a=>!a.acked&&!quiet(a)).length;
  const avrOk=base.filter(s=>!avrBad(s)).length,band=live.filter(s=>!oob(s)).length;
  const inc=base.flatMap(s=>issues(s).filter(i=>!i.planned).map(i=>({...i,s}))).sort((a,b)=>SEVR[a.sev]-SEVR[b.sev]||a.since-b.since);
  const incIds=new Set(inc.map(i=>i.s.id)),okN=base.length-incIds.size;
  const bo=outages.filter(o=>ids.has(o.sid)),oa=bo.filter(o=>o.status==='Active').length,op=bo.filter(o=>o.status==='Pending').length;
  const sorted=base.slice().sort((a,b)=>STR[status(a)]-STR[status(b)]||a.name.localeCompare(b.name));
  const scope=on?' in this view':'';
  let body='';
  if(ST.fleetMode==='grid'){const rest=sorted.filter(s=>!incIds.has(s.id));
    body=rest.length?`<div class="sechd"><h2 class="sec">${incIds.size?'Other sites':'All sites'} <span class="n gray">${rest.length}</span></h2></div><div class="tiles">${rest.map(tile).join('')}</div>`:''}
  if(ST.fleetMode==='panel')body=apView(sorted);
  if(ST.fleetMode==='table')body=`<div class="sechd"><h2 class="sec">All sites <span class="n gray">${sorted.length}</span></h2></div>${fleetTable(sorted)}`;
  if(ST.fleetMode==='map')body=`<div class="sechd"><h2 class="sec">Fleet map <span class="n gray">${sorted.length}</span></h2></div>${fleetMap(sorted)}`;
  return`${pageHead('Fleet overview',[!base.length?'<b>No sites match these filters</b>':bad(incIds.size,`${plural(incIds.size,'site')} need${incIds.size>1?'':'s'} attention`),`${okN} of ${base.length} running normally`,on?`showing ${base.length} of ${sites.length} sites`:'','updated <span data-clock></span>'],
   `<a class="btn" href="#wall">ROCC wall</a>`,
   `${siteFilterBar(ff,'ff',on?`<button class="btn sm" data-act="ff-clear">Clear filters</button>`:'')}
   <div class="right"><div class="seg" role="group" aria-label="Layout">${[['panel','Overview'],['grid','Grid'],['table','Table'],['map','Map']].map(([k,t])=>`<button data-act="fmode" data-v="${k}" class="${ST.fleetMode===k?'on':''}" aria-pressed="${ST.fleetMode===k}">${t}</button>`).join('')}</div></div>`)}
  <section class="stats">
   <div class="stat"><div class="l">Output${scope}</div><div class="v">${tot.toLocaleString(undefined,{maximumFractionDigits:0})} <small>MW</small></div><div class="d">of ${cap.toLocaleString()} MW capacity · ${cap?Math.round(tot/cap*100):0}%</div><div class="pbar"><i style="width:${cap?Math.min(100,tot/cap*100):0}%"></i></div></div>
   <a class="stat" href="#alarms"><div class="l">Unacknowledged alarms</div><div class="v ${un?'red':''}">${un}</div><div class="d">${act.length} active · ${crit} critical</div></a>
   <a class="stat" href="#voltage"><div class="l">Voltage compliance</div><div class="v ${avrOk<base.length?'red':''}">${avrOk}<small> / ${base.length}</small></div><div class="d">AVR in auto + remote · ${band} of ${live.length} POI in band</div></a>
   <a class="stat" href="#outages"><div class="l">Outages</div><div class="v">${oa} <small>active</small></div><div class="d">${op} waiting for approval</div></a>
  </section>
  ${inc.length&&ST.fleetMode==='grid'?`<h2 class="sec">Needs attention <span class="n">${inc.length}</span></h2><div class="incs">${inc.map(incCard).join('')}</div>`:''}
  ${body}`};

function incCard(i){const a=activeA().find(x=>x.sid===i.s.id&&x.k===i.k);
  return`<article class="inc ${i.sev}"><div class="inc-top"><span class="sev ${i.sev}">${i.sev}</span><span>for ${since(i.since)}</span></div>
   <h3>${esc(i.s.name)}</h3><p class="what">${esc(i.txt)}</p>${i.why?`<p class="mut" style="margin:-4px 0 8px;font-size:13px">${esc(i.why)}</p>`:''}
   <div class="t4"><span>${esc(i.s.cust)} · ${esc(i.s.loc)}</span>${freshTag(i.s,true)}</div>
   ${i.k?`<p class="todo"><b>Next step</b><br>${esc(STD[i.k].resp)}</p>`:''}
   <div class="inc-act"><a class="btn" href="#site-${i.s.id}">Open site</a>${a&&!a.acked?`<button class="btn ${i.sev==='Critical'?'redb':'pri'}" data-act="ack" data-v="${a.id}">Acknowledge</button>`:a?`<span class="ackd">Acknowledged by ${esc(a.ackBy)}</span>`:''}</div></article>`}

function tile(s){
  const st=status(s),pct=Math.min(100,Math.abs(s.mw)/s.cap*100),label=headline(s);
  return`<a class="tile ${st}" href="#site-${s.id}"><div class="t1"><b>${esc(s.name)}</b><span class="tag">${s.type}</span></div>
   <div class="t2"><span class="big">${s.comms?s.mw.toFixed(1):'--'}</span><span>MW of ${Math.round(s.cap)}${s.capEst?' est.':''}${s.bess&&s.mw<0?' · charging':''}</span></div>
   <div class="pbar"><i class="${s.mw<0?'chg':''}" style="width:${s.comms?pct:0}%"></i></div>
   <div class="t3 ${['trip','crit'].includes(st)?'bad':st==='warn'?'warn':''}" title="${esc(label)}"><span class="dot ${st}"></span>${esc(label)}</div>
   <div class="t4"><span>${esc(s.cust)} · ${esc(s.loc)}${s.bess?` · SOC ${s.soc}%`:''}</span>${freshTag(s,true)}</div></a>`}

function fleetTable(list){
  return`<div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Status</th><th>Site</th><th>Type</th><th>Customer</th><th>Region</th><th>Output</th><th>POI kV</th><th style="min-width:130px">Schedule band</th><th>AVR</th><th>Data</th></tr></thead><tbody>
  ${list.map(s=>{const st=status(s);return`<tr class="${['trip','crit'].includes(st)?'hl':st==='warn'?'hlo':''}"><td><span class="chips"><span class="dot ${st}"></span>${esc(st==='ok'?'Normal':headline(s))}</span></td>
   <td><a href="#site-${s.id}">${esc(s.name)}</a></td><td>${s.type}</td><td>${esc(s.cust)}</td><td>${s.iso}</td>
   <td class="num">${s.comms?s.mw.toFixed(1):'--'} <span class="mut">/ ${Math.round(s.cap)} MW</span></td><td class="num ${s.comms&&oob(s)?'red':''}">${s.comms?s.poi.toFixed(1):'--'}</td><td>${s.comms?vband(s):''}</td>
   <td>${noTag(s,'avrAuto')?NT:avrBad(s)?`<span class="chip bad">${!s.remote?'Local':'Manual'}</span>`:'<span class="chip ok">Auto · Remote</span>'}</td><td>${freshTag(s)}</td></tr>`}).join('')}</tbody></table></div>`}

/* simplified lower-48 outline [lon, lat] */
const US=[[-124.7,48.4],[-123,49],[-95.2,49],[-94.8,49.4],[-89.6,48],[-84.8,46.6],[-83.4,46],[-82.4,43],[-82.5,41.7],[-79,42.9],[-76.5,43.6],[-75,45],[-71.5,45],[-69.2,47.4],[-67.8,47.1],[-67,44.8],[-70.2,43.6],[-70.6,42.6],[-70,41.7],[-71.9,41.3],[-74,40.6],[-74.9,38.9],[-76.2,37],[-75.5,35.2],[-77.9,33.9],[-79.2,33.2],[-81,32],[-81.4,30.7],[-80.5,28.5],[-80,26.7],[-80.4,25.2],[-81.1,25.2],[-81.8,26.7],[-82.7,28],[-82.8,29.2],[-84,30.1],[-85.4,29.7],[-86.5,30.4],[-88,30.4],[-89.6,30.2],[-89.4,29.1],[-90.2,29.1],[-91.3,29.3],[-92.6,29.6],[-93.8,29.7],[-94.8,29.3],[-96.6,28.3],[-97.4,27.4],[-97.2,25.95],[-99.1,26.4],[-99.5,27.5],[-100.3,28.3],[-101.4,29.8],[-102.4,29.8],[-103.1,29],[-104.5,29.6],[-106.5,31.8],[-108.2,31.8],[-108.2,31.3],[-111,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34],[-120.6,34.6],[-121.9,36.6],[-122.5,37.8],[-123.8,39.8],[-124.2,41.9],[-124.5,43],[-124,46.3]];
const PX=lon=>10+(lon+125)*15.76,PY=lat=>10+(50-lat)*20;
const STC={trip:'var(--red)',crit:'var(--red)',warn:'var(--orangebd)',med:'var(--yellowbd)',outage:'var(--bluebd)',comms:'#9a9a9a',ok:'var(--greenbd)'};
/* sites inside an alert: Indji polygons when given, otherwise the sample circles */
const inRing=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c};
const inGeo=(s,g)=>(g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]).some(p=>inRing(s.lon,s.lat,p[0]));
const wxSites=w=>sites.filter(s=>w.sids?w.sids.includes(s.id):w.geo?inGeo(s,w.geo):w.lat!=null&&Math.hypot(s.lat-w.lat,(s.lon-w.lon)*.8)<=w.r);
/* live map when the map library loaded, drawn outline when offline */
function fleetMap(list){if(typeof FM==='undefined'||!FM.ok())return fleetMapSvg(list);FM.list=list;const wxOn=ST.mapWx!==false;
  return`<div class="mapwrap"><div class="panel lwrap"><div id="fmap" class="lmap"></div>
   <div class="mtool"><button class="btn sm" data-act="mapfit">Fit to sites</button><button class="btn sm ${wxOn?'pri':''}" data-act="mapwx" aria-pressed="${wxOn}">Weather ${wxOn?'on':'off'}</button></div>
   <div class="mleg">${['trip','warn','med','outage','comms','ok'].map(k=>`<span><i style="background:${STC[k]};border-radius:50%"></i>${STL[k]}</span>`).join('')}<span><i style="background:rgba(44,100,181,.15);border:1px dashed var(--bluebd);border-radius:50%"></i>Weather alert</span><span><i class="ring"></i>Alarm waiting</span></div></div>${mapSide(list)}</div>`}
function fleetMapSvg(list){
  const land=`<path class="land" d="${US.map((p,i)=>`${i?'L':'M'}${PX(p[0]).toFixed(1)},${PY(p[1]).toFixed(1)}`).join('')}Z"/>`;
  const isos=[['ERCOT',30.6,-98.6],['PJM',40.6,-79.6],['MISO',43.5,-91.5],['SPP',38.2,-99.5],['WECC',40.5,-116]].map(([t,la,lo])=>`<text class="iso" x="${PX(lo)}" y="${PY(la)}" text-anchor="middle">${t}</text>`).join('');
  const wx=WX.filter(w=>w.lat!=null).map(w=>`<circle class="wx" cx="${PX(w.lon)}" cy="${PY(w.lat)}" r="${w.r*20}"><title>${esc(w.name)} · ${esc(w.area)}</title></circle>`).join('');
  const dots=list.slice().sort((a,b)=>STR[status(b)]-STR[status(a)]).map(s=>{const st=status(s),r=6+Math.min(10,s.cap/60),x=PX(s.lon),y=PY(s.lat);
    return`<a href="#site-${s.id}" aria-label="${esc(s.name)}: ${esc(STL[st])}"><title>${esc(s.name)} · ${esc(STL[st])} · ${s.comms?s.mw.toFixed(0)+' MW':'no data'}</title><circle cx="${x}" cy="${y}" r="${r}" fill="${STC[st]}" ${st==='comms'?'stroke-dasharray="3 2"':''}/>${st!=='ok'?`<text class="lbl" x="${x+r+4}" y="${y+4}">${esc(s.name)}</text>`:''}</a>`}).join('');
  return`<div class="mapwrap"><div class="panel map"><svg viewBox="0 0 950 540" role="img" aria-label="Map of fleet sites by status">${land}${isos}${wx}${dots}</svg>
   <div class="legend" style="margin:6px 8px 0">${['trip','warn','med','outage','comms','ok'].map(k=>`<span><i style="background:${STC[k]};border-radius:50%"></i>${STL[k]}</span>`).join('')}<span><i style="background:rgba(44,100,181,.15);border:1px dashed var(--bluebd);border-radius:50%"></i>Weather alert</span></div></div>${mapSide(list)}</div>`}
function mapSide(list){return`<div class="stack3"><div class="panel"><h2>Weather alerts</h2><div class="wxlist">${WX.map(w=>{const ws=wxSites(w);return`<div class="wxi"><b>${esc(w.name)}</b><br>${esc(w.area)}${w.until?' · until '+hm(w.until):''}<div style="margin-top:6px">${ws.length?`Sites inside: ${ws.map(s=>`<a href="#site-${s.id}">${esc(s.name)}</a>`).join(', ')}`:'No sites inside'}</div><div class="mut" style="margin-top:6px;font-size:13px">${esc(w.act)}</div></div>`}).join('')||'<p class="mut" style="margin:0">No active weather alerts at any site.</p>'}</div>
    <div class="ctrls" style="margin-top:12px"><button class="btn sm" data-act="proto" data-v="In production this opens Indji with the fleet layer.">Open full forecast in Indji ↗</button></div><p class="note">${FM.src.name==='Indji'?`Live from Indji · updated ${hm(FM.src.at)}`:FM.src.name==='NWS'?`Live from the National Weather Service at each site · radar from NWS NEXRAD · updated ${hm(FM.src.at)}. Indji replaces this once its key is set.`:'Sample alerts. Live weather loads when the page is online.'}</p></div>
   <div class="panel"><h2>Sites by region</h2><dl class="dl">${ISOS.map(i=>{const L=list.filter(s=>s.iso===i);return L.length?`<dt>${i}</dt><dd>${plural(L.length,"site")} · ${L.filter(s=>SGRP(s)==='issue'||!s.comms).length} need attention</dd>`:''}).join('')}</dl></div></div>`}

/* ================= ALARMS ================= */
function alarmPool(){const af=ST.af,sm=s=>siteMatch(af,s);
  let pool=(af.view==='all'?alarms.slice():activeA()).filter(a=>sm(S(a.sid)));
  if(af.view==='unack')pool=pool.filter(a=>!a.acked);
  if(af.q){const q=af.q.toLowerCase();pool=pool.filter(a=>{const s=S(a.sid);return(s.name+' '+s.cust+' '+aname(a)+' '+a.raw+' '+a.eq).toLowerCase().includes(q)})}
  return{pool,L:(af.sev==='All'?pool:pool.filter(a=>a.sev===af.sev)).sort((a,b)=>SEVR[a.sev]-SEVR[b.sev]||a.t-b.t)}}
V.alarms=()=>{
  const af=ST.af,sm=s=>siteMatch(af,s),on=af.type!=='All'||af.iso!=='All'||af.cust!=='All',{pool,L}=alarmPool();
  const scope=activeA().filter(a=>sm(S(a.sid))),wait=scope.filter(a=>!a.acked&&!quiet(a)),loss=scope.reduce((x,a)=>x+(a.loss||0),0);
  const oldest=wait.length?Math.min(...wait.map(a=>a.t)):null,nq=scope.filter(quiet).length;
  const groups=[['Waiting for acknowledgement',L.filter(a=>a.state==='Active'&&!a.acked&&!quiet(a))],['Acknowledged, still active',L.filter(a=>a.state==='Active'&&a.acked&&!quiet(a))],['Shelved or suppressed',L.filter(a=>a.state==='Active'&&quiet(a))],['Cleared in the last 24 hours',L.filter(a=>a.state==='Cleared')]].filter(g=>g[1].length);
  const sc=v=>pool.filter(a=>a.sev===v);
  return`${pageHead('Alarms',[wait.length?bad(1,`${wait.length} waiting`):'<b>Every alarm acknowledged</b>',`${scope.length} active${on?' in this view':''}`,oldest?`oldest waiting ${since(oldest)}`:'',nq?`${nq} shelved or suppressed`:'',`${loss.toFixed(1)} MW at risk`],
   `<a class="btn" href="#rules">Alarm rules</a><button class="btn" data-act="alarm-csv">Export CSV</button>`,
   `${siteFilterBar(af,'af',on||af.q||af.sev!=='All'?`<button class="btn sm" data-act="af-clear">Clear filters</button>`:'')}
   <div class="fb-break"></div>
   <div class="seg" role="group" aria-label="Which alarms">${[['active','Active'],['unack','Waiting'],['all','All · 24h']].map(([k,t])=>`<button data-act="af-view" data-v="${k}" class="${af.view===k?'on':''}" aria-pressed="${af.view===k}">${t}</button>`).join('')}</div>
   <input id="af-q" data-inp="af-q" class="fb-search" type="search" placeholder="Search site, customer, alarm or tag" value="${esc(af.q)}">
   <label class="chk"><input type="checkbox" data-chg="af-tags" ${af.tags?'checked':''}>Show site tags</label>`)}
  <section class="sevtiles">${SEVS.map(v=>{const x=sc(v),w=x.filter(a=>a.state==='Active'&&!a.acked&&!quiet(a)).length;return`<button class="sevt ${af.sev===v?'on':''}" data-act="af-sev" data-v="${v}" aria-pressed="${af.sev===v}"><span class="sev ${v}">${v}</span><b class="${v==='Critical'&&x.length?'red':''}">${x.length}</b><span class="mut">${w} waiting</span></button>`}).join('')}</section>
  ${groups.map(([t,g])=>`<h2 class="sec">${t} <span class="n ${t.startsWith('Waiting')?'':'gray'}">${g.length}</span></h2><div class="alist">${g.map(alarmRow).join('')}</div>`).join('')||`<div class="panel empty"><b>No alarms match.</b><span class="mut">Try clearing a filter.</span></div>`}
  <div class="sechd" style="margin-top:36px"><h2 class="sec">Impact levels</h2><span class="chip warn">Draft · to be agreed by the team</span></div><p class="sub" style="margin:-8px 0 12px">How the ROCC wall orders unacknowledged alarms. Impact is what the alarm puts at risk, which is not always the same as its severity.</p>
  <div class="panel" style="padding:4px 8px;margin-bottom:8px"><table class="tbl"><thead><tr><th>Impact</th><th>Meaning</th><th>Standard alarms</th><th>Waiting now</th></tr></thead><tbody>${IMPACT.map(([k,t,d])=>`<tr><td><span class="chip imp ${k}">${t}</span></td><td style="width:38%;min-width:260px">${esc(d)}</td><td><div class="chips">${Object.keys(STD).filter(x=>(IMPK[x]||'Low')===k).map(x=>`<span class="chip">${esc(STD[x].name)}</span>`).join('')}</div></td><td class="num">${activeA().filter(a=>!a.acked&&!quiet(a)&&impact(a)===k).length}</td></tr>`).join('')}</tbody></table></div>
  <div class="sechd" style="margin-top:28px"><h2 class="sec">Alarm standardization map</h2><button class="btn sm" data-act="xmap">Map a site tag</button></div><p class="sub" style="margin:-8px 0 12px">One standard alarm per event, whatever the site's SCADA calls it. Maintained by the ROCC, not the vendor.</p>
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Standard alarm</th><th>Severity</th><th>Impact</th><th>Operator response</th><th>Native tags seen across sites</th></tr></thead><tbody>
  ${Object.entries(STD).map(([k,d])=>`<tr><td><b>${d.name}</b></td><td><span class="sev ${d.sev}">${d.sev}</span></td><td><span class="chip imp ${IMPK[k]||'Low'}">${IMPK[k]||'Low'}</span></td><td style="max-width:380px">${d.resp}</td><td><div class="chips">${RAW[k](k==='INV_FLT'?'INV-07':'52-F2').map(r=>`<span class="chip">${esc(r)}</span>`).join('')}${(XMAP[k]||[]).map(x=>`<span class="chip info" title="Added by ${esc(x.by)}${x.sid?' for '+esc(S(x.sid).name):''}">${esc(x.tag)}</span>`).join('')}</div></td></tr>`).join('')}
  </tbody></table></div>`};
function alarmRow(a){const s=S(a.sid),act=a.state==='Active',q=act&&quiet(a),un=act&&!a.acked&&!q,sup=act?suppressed(a):'',ch=chatter(a);
  return`<article class="arow ${a.sev} ${un?'un':''} ${a.state==='Cleared'||q?'clr':''}">
   <div class="ar-sev"><span class="sev ${a.sev}">${a.sev}</span></div>
   <div class="ar-main"><div class="ar-t">${esc(aname(a))} <span class="mut">· ${esc(a.eq)}</span>${act?` <span class="chip imp ${impact(a)}" title="${esc(IMPACT.find(x=>x[0]===impact(a))[2])}">${impact(a)} impact</span>`:''}${a.k==='RULE'?' <span class="chip info">ROCC rule</span>':''}${a.train?' <span class="chip warn">Training</span>':''}${a.test?' <span class="chip info">Test</span>':''}${a.prc?` <a class="chip info" href="#prc">PRC-030 event ${a.prc}</a>`:''}${a.sent?` <span class="chip dim">${esc(a.sent)}</span>`:''}${ch>=3?` <span class="chip bad" title="Raised ${ch} times in the last hour. Fix the cause or the rule.">Chattering · ${ch}× in 1 h</span>`:''}</div>
    ${act&&shelved(a)?`<div class="ar-note"><span class="chip dim">Shelved until ${hm(a.shelf.until)}</span> ${esc(a.shelf.reason)} <span class="mut">· ${esc(a.shelf.by)}</span></div>`:''}
    ${sup?`<div class="ar-note"><span class="chip dim">Suppressed</span> ${esc(sup)}</div>`:''}
    <div class="ar-site"><a href="#site-${s.id}">${esc(s.name)}</a> <span class="mut">· ${esc(s.cust)} · ${esc(s.loc)}</span></div>
    ${act?`<div class="ar-esc">${escHtml(s)}</div>`:''}
    ${un?`<div class="ar-next"><b>Next step</b>${esc(aresp(a))}</div>`:''}
    ${ST.af.tags?`<div class="ar-tag">Site tag <span>${esc(a.raw)}</span></div>`:''}
    ${a.note?`<div class="ar-note">“${esc(a.note)}” <span class="mut">· ${esc(a.ackBy)}, ${hm(a.ackAt)}</span></div>`:''}</div>
   <div class="ar-k"><span>Started</span><b class="num">${hm(a.t)}</b></div>
   <div class="ar-k"><span>${un?'Waiting':a.state==='Active'?'Active for':'Lasted'}</span><b class="num ${un?'red':''}">${a.state==='Active'?since(a.t):dur(a.clearedAt-a.t)}</b></div>
   <div class="ar-k"><span>MW loss</span><b class="num">${a.loss?a.loss.toFixed(1):'–'}</b></div>
   <div class="ar-act">${un?`<button class="btn ${a.sev==='Critical'?'redb':'pri'}" data-act="ack" data-v="${a.id}">Acknowledge</button>`:act&&!a.acked&&q?'<span class="ackd">Not acknowledged</span>':act?'<span class="ackd">Acknowledged</span>':'<span class="ackd">Cleared</span>'}
    ${act&&shelved(a)?`<button class="btn sm" data-act="unshelve" data-v="${a.id}">Unshelve</button>`:act&&a.acked&&a.sev!=='Critical'&&!sup?`<button class="btn sm ghost" data-act="shelve" data-v="${a.id}">Shelve</button>`:''}
    ${a.state==='Active'?(a.wo?`<span class="chip info">${esc(a.wo)}</span>`:`<button class="btn sm" data-act="wo" data-v="a${a.id}">Create work order</button>`):''}</div></article>`}

/* ================= AVR & VOLTAGE ================= */
V.voltage=()=>{
  const clk=nercClocks();
  const rows=sites.map(s=>{let rank=3,txt='<span class="grn">In compliance</span>';
    const ck=clk.find(c=>c.s===s);
    if(ck){rank=0;txt=`<span class="red">${esc(ck.txt)} · ${nercDue(ck.t)}</span><div style="font-size:13px;margin-top:4px">Log the TO call to stop the clock</div>`}
    else if(avrBad(s)&&s.to){rank=0;txt=`<span class="red">${esc(!s.avrEn?'AVR disabled':!s.remote?'AVR in local':'AVR not in automatic')}</span><div style="font-size:13px;margin-top:4px">TO told at ${hm(s.to.t)} by ${esc(s.to.by)}</div>`}
    else if(!s.comms){rank=1;txt='<span class="mut">No data · comms lost</span>'}
    else if(oob(s)){rank=1;txt=`<span class="chip warn">Outside band ${since(s.oobSince||now())}</span><div style="font-size:13px;margin-top:4px">${toTxt(s)}</div>`}
    else if(noTag(s,'avrAuto')){rank=2;txt='<span style="color:var(--orange)">Can’t verify: no AVR tag. Check the HMI</span>'}
    return{s,rank,txt}}).sort((a,b)=>a.rank-b.rank||a.s.name.localeCompare(b.s.name));
  const nc=rows.filter(r=>r.rank===0),ob=rows.filter(r=>r.rank===1&&r.s.comms);
  return`${pageHead('AVR & voltage',[bad(nc.length,`${nc.length} AVR non-compliant`),bad(ob.length,`${ob.length} outside voltage band`,'org'),clk[0]?`${esc(clk[0].s.name)}: ${nercDue(clk[0].t)}`:'no NERC clocks running'],'','',{sub:'AVR enabled, automatic and remote, plus POI voltage against each site’s schedule.'})}
  <div class="kpis"><div class="kpi ${nc.length?'bad':''}"><div class="l">AVR auto + remote${sites.some(s=>noTag(s,'avrAuto'))?` · ${sites.filter(s=>noTag(s,'avrAuto')).length} with no tag`:''}</div><div class="v">${sites.length-nc.length} <small>/ ${sites.length}</small></div></div>
  <div class="kpi ${ob.length?'warn':''}"><div class="l">POI in band</div><div class="v">${sites.filter(s=>s.comms&&!oob(s)).length} <small>/ ${sites.filter(s=>s.comms).length}</small></div></div>
  <div class="kpi ${clk.length?'bad':''}"><div class="l">Nearest NERC limit${clk[0]?' · '+esc(clk[0].s.name):''}</div><div class="v">${clk[0]?nercDue(clk[0].t,false):'None'}</div></div></div>
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Site</th><th>AVR</th><th>Mode</th><th>Control</th><th>POI kV</th><th>Bus kV</th><th>Schedule</th><th style="min-width:150px">Band</th><th>Status</th><th></th></tr></thead><tbody>
  ${rows.map(({s,txt,rank})=>`<tr class="${rank===0?'hl':rank===1&&s.comms?'hlo':''}"><td><a href="#site-${s.id}">${esc(s.name)}</a></td>
  <td>${noTag(s,'avrEn')?NT:s.avrEn?'<span class="chip ok">Enabled</span>':'<span class="chip bad">Disabled</span>'}</td><td>${noTag(s,'avrAuto')?NT:s.avrAuto?'<span class="chip ok">Auto</span>':'<span class="chip bad">Manual</span>'}</td><td>${noTag(s,'lr')?NT:s.remote?'<span class="chip ok">Remote</span>':'<span class="chip bad">Local</span>'}</td>
  <td class="num ${oob(s)&&s.comms?'red':''}">${s.comms?s.poi.toFixed(1):'--'}${s.vAt==='bus'?' <span class="chip warn" title="Read from the 34.5 kV bus and scaled to the POI">bus</span>':''}</td><td class="num">${s.comms?s.bus.toFixed(2):'--'}</td><td class="num">${s.lo}–${s.hi}</td><td style="min-width:150px">${s.comms?vband(s):freshTag(s)}</td><td>${txt}</td>
  <td>${rank<2&&s.comms?`<button class="btn sm" data-act="tocall" data-v="${s.id}">Log TO call</button>`:''}</td></tr>`).join('')}</tbody></table></div>
  <p class="note">POI kV is the high-side value checked against the schedule. Sites tagged “bus” only send the 34.5 kV low-side bus, so their POI value is scaled up and should be checked against the meter.</p>
  <p class="note">VAR-002: AVR must run in automatic, and the transmission operator must be told about any AVR status change within 30 minutes. Each "Log TO call" is saved to the event log.</p>`};

/* ================= SITE ================= */
V.site=()=>{
  const s=S(ST.sid)||S(DEF),st=status(s),is=issues(s),sa=activeA().filter(a=>a.sid===s.id),tab=ST.siteTab;
  const tabs=[['overview',s.bess?'Overview & PCS':'Overview & inverters'],['substation','Substation & MPT'],['control','Plant control'],['trends','Trends'],['guide','Operating guide & contacts']];
  let body='';
  if(tab==='overview'){
    const cnt=k=>s.units.filter(u=>u.st===k).length,run=cnt('run')+cnt('curt'),per=run?Math.max(0,s.mw)/run:0,wos=workorders.filter(w=>w.sid===s.id&&w.status==='Open');
    body=`<div class="kpis"><div class="kpi"><div class="l">Active power</div><div class="v">${s.comms?s.mw.toFixed(1):'--'} <small>MW</small></div></div><div class="kpi"><div class="l">Reactive power</div><div class="v">${s.comms?s.mvar.toFixed(1):'--'} <small>MVAr</small></div></div>
     <div class="kpi ${oob(s)?'bad':''}"><div class="l">POI voltage</div><div class="v">${s.comms?s.poi.toFixed(1):'--'} <small>kV</small></div></div>
     <div class="kpi"><div class="l">${s.bess?'State of charge':'Irradiance (POA)'}</div><div class="v">${s.bess?s.soc+' <small>%</small>':s.irr+' <small>W/m²</small>'}</div></div>
     <div class="kpi"><div class="l">${s.bess?'PCS':'Inverters'} available</div><div class="v">${run} <small>/ ${s.units.length}</small></div></div></div>
     <div class="two"><div class="panel"><h2>${s.bess?'PCS / battery blocks':'Inverters'}</h2>
     <div class="legend"><span><i style="background:var(--greenbg);border-color:var(--greenbd)"></i>Running ${cnt('run')}</span><span><i style="background:var(--bluebg);border-color:var(--bluebd)"></i>Curtailed ${cnt('curt')}</span><span><i style="background:var(--redbg);border-color:var(--red)"></i>Fault ${cnt('fault')}</span><span><i style="background:var(--lbl)"></i>Offline ${cnt('off')}</span></div>
     <div class="units">${s.units.map(u=>`<button class="u ${u.st}${ST.inv===u.id?' sel':''}" data-act="invsel" data-v="${u.id}" aria-pressed="${ST.inv===u.id}" title="Feeder ${u.f+1} · click for its ${s.bess?'power':'power and irradiance'} chart"><b>${u.id}</b><span>${u.st==='fault'?'Fault':u.st==='off'?'Off · F'+(u.f+1):(per*(u.st==='curt'?.5:1)).toFixed(1)+' MW'}</span></button>`).join('')}</div>
     ${(()=>{const u=s.units.find(x=>x.id===ST.inv);return u?`<div class="invch"><div class="hd"><h3 style="margin:0;font-size:16px">${esc(u.id)} · ${s.bess?'power':'power and irradiance'} · ${TRL[ST.trH].toLowerCase()}</h3>${trSeg()}</div><div class="fig" id="invtrend" data-u="${esc(u.id)}"></div><p class="note">${s.bess?'Power of this unit. Charging is below zero.':'Power should follow irradiance. A gap while the sun is up points to a fault, clipping or soiling.'}</p></div>`:'<p class="note">Click an inverter to see its power against irradiance.</p>'})()}</div>
     <div class="stack3"><div class="panel"><h2>Active alarms here</h2>${sa.length?sa.map(a=>`<div class="ai"><span class="s sev ${a.sev}">${a.sev}</span><b>${esc(aname(a))} · ${esc(a.eq)}</b><span class="d">${a.acked?'Acked by '+esc(a.ackBy):'<span class="red">Unacknowledged</span>'} · ${since(a.t)}</span></div>`).join(''):'<p class="mut" style="margin:0">No active alarms.</p>'}</div>
     <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h2 style="margin:0">Work orders</h2><button class="btn sm" data-act="wo" data-v="s${s.id}">Create work order</button></div>${wos.map(w=>`<div class="req" style="margin-bottom:6px"><div class="rh"><b>${w.no} · ${esc(w.eq)}</b><span class="pill Open">Open</span></div><span class="mut" style="font-size:13px">${esc(w.pri)} · ${esc(w.desc)}</span></div>`).join('')||'<p class="mut" style="margin:0">No open work orders.</p>'}</div>
     <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h2 style="margin:0">Outages</h2><button class="btn sm" data-act="oform" data-v="${s.id}">Request outage</button></div>${outages.filter(o=>o.sid===s.id&&!['Rejected','Complete'].includes(o.status)).map(o=>`<p style="margin:0 0 6px"><span class="pill ${o.status}">${o.status}</span> ${esc(o.eq)} · until ${dt(o.end)}</p>`).join('')||'<p class="mut" style="margin:0">None.</p>'}</div></div></div>`}
  if(tab==='substation'){
    const m=s.mpt,load=Math.max(0,Math.abs(s.mw)/s.cap*100),oilC=m.oil>=90?'b':m.oil>=80?'w':'';
    body=`<div class="two"><div class="panel"><h2>One-line · ${s.kv} kV POI to 34.5 kV collection</h2><div class="fig ol" id="oneline"></div><p class="note">Solid = closed, hollow = open, flashing red = tripped, dashed ? = no status tag.</p></div>
    <div class="stack3"><div class="panel"><h2>Breakers</h2><div class="scroll"><table class="tbl"><thead><tr><th>Breaker</th><th>State</th><th>Feeder kV</th><th>Since</th></tr></thead><tbody>${s.breakers.map(b=>`<tr><td><b>${b.id}</b> <span class="mut">${b.f!=null?'Feeder '+(b.f+1):'Main'}</span></td><td>${b.unk?'<span class="chip dim">Unknown · no status tag</span>':b.closed?'<span class="chip ok">Closed</span>':b.trip?'<span class="chip bad">Open · not planned</span>':'<span class="chip info">Open · planned</span>'}${b.why?`<div class="mut" style="font-size:12px;margin-top:3px;white-space:normal">${esc(b.why)}</div>`:''}</td><td class="num">${b.kv!=null&&s.comms?b.kv.toFixed(2):'–'}</td><td class="num">${b.since?dt(b.since):'–'}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Hourly sweep last logged ${hm(lastSweep)}. <a href="#turnover">Log the sweep</a></p></div>
    <div class="panel"><h2>Main power transformer (GSU)</h2><dl class="dl"><dt>Rating</dt><dd>${s.kv}/34.5 kV · ${Math.round(s.cap*1.1)} MVA</dd><dt>Cooling</dt><dd>${esc(m.fans)}</dd><dt>Last DGA sample</dt><dd>${dshort(m.dga)}</dd></dl>
     <div class="gauge"><div class="gl"><span>Top oil temperature</span><b class="${oilC==='b'?'red':''}">${m.oil} °C</b></div><div class="bar"><i class="${oilC}" style="width:${Math.min(100,m.oil/110*100)}%"></i></div><div class="gl"><span>Alarm 90 °C</span><span>Trip 105 °C</span></div></div>
     <div class="gauge"><div class="gl"><span>Loading</span><b>${load.toFixed(0)}%</b></div><div class="bar"><i style="width:${Math.min(100,load)}%"></i></div></div>
     <p class="note">Months to years of lead time to replace, so temperature and DGA trends get watched closely.</p></div></div></div>`}
  if(tab==='control'){const dv=bpdev(s);
    body=`<div class="pcgrid">
    <div class="panel"><h2>Automatic voltage regulator</h2>${noTag(s,'avrAuto')?'<p class="note red" style="margin:0 0 10px">No AVR tags are mapped for this site (Bazefield). The values below are not live, so check the HMI.</p>':''}<dl class="dl"><dt>AVR</dt><dd>${s.avrEn?'<span class="grn">Enabled</span>':'<span class="red">Disabled</span>'}</dd><dt>Mode</dt><dd>${s.avrAuto?'<span class="grn">Automatic</span>':'<span class="red">Manual</span>'}</dd><dt>Control</dt><dd>${s.remote?'<span class="grn">Remote</span>':'<span class="red">Local</span>'}</dd>
    ${nercClocks().filter(c=>c.s===s).map(c=>`<dt>NERC limit</dt><dd class="red">${esc(c.txt)} · ${nercDue(c.t,false)}</dd>`).join('')}</dl></div>
    <div class="panel"><h2>Voltage schedule</h2><dl class="dl"><dt>POI voltage</dt><dd class="${oob(s)?'red':''}">${s.poi.toFixed(1)} kV</dd><dt>Schedule</dt><dd>${s.target} kV (${s.lo}–${s.hi})</dd><dt>34.5 kV bus (low side)</dt><dd>${s.comms?s.bus.toFixed(2)+' kV':'--'}</dd>
    <dt>Schedule checked at</dt><dd>${s.vAt==='poi'?'POI, high side (metered)':'<span class="chip warn">34.5 kV bus, scaled to POI</span>'}</dd></dl>
    ${s.vAt==='bus'?'<p class="note">This site’s voltage tag reads the low-side bus, not the POI meter. Confirm the tag mapping before relying on it for the schedule.</p>':''}<div style="margin-top:14px">${vband(s)}</div></div>
    <div class="panel"><h2>Active power</h2><dl class="dl"><dt>Output at POI</dt><dd>${s.mw.toFixed(1)} MW</dd><dt>Active power setpoint</dt><dd>${s.curt?`<b>${s.curtSp.toFixed(1)} MW</b> <span class="chip warn">Curtailment setpoint</span>`:`${s.cap} MW`}</dd>
    ${s.curt?`<dt>Normal setpoint</dt><dd class="mut">${s.cap} MW, replaced while curtailed</dd><dt>Following it?</dt><dd>${s.mw<=s.curtSp*1.03?'<span class="grn">Yes, output at or below setpoint</span>':`<span class="red">No, ${(s.mw-s.curtSp).toFixed(1)} MW above</span>`}</dd>`:''}
    ${s.udsp!=null?`<dt>UDSP (ERCOT)</dt><dd>${s.udsp.toFixed(1)} MW</dd><dt>Basepoint deviation</dt><dd class="${dv>5?'red':''}">${dv.toFixed(1)}%</dd>`:`<dt>UDSP</dt><dd class="mut">Not an ERCOT site</dd>`}
    <dt>Curtailment flag</dt><dd>${s.curt?`<span class="chip warn">Active</span> since ${hm(s.curtSince)}`:'Inactive'}</dd></dl></div></div>
    <p class="note">Read-only. Control actions are taken in the site HMI (${esc(s.hmi)}, ${s.ip}).</p>`}
  if(tab==='trends')body=`<div class="panel"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px"><h2 style="margin:0">${TRL[ST.trH]} · active power and POI voltage against schedule</h2><div class="ctrls">${trSeg()}<button class="btn sm" data-act="trend-csv" data-v="${s.id}">Export CSV</button></div></div><div class="fig" id="trend" style="min-height:380px"></div><p class="note">Red dots mark POI voltage outside the schedule band.</p></div>`;
  if(tab==='guide'){const conn=s.hmi.startsWith('RDP')?'VPN (GlobalProtect) then RDP':'Browser, direct URL';
    const r=s.rdp,mine=r&&r.users.some(x=>x.u===USER());
    body=`<div class="two"><div class="panel"><h2>First response · ${esc(s.name)}</h2>
    <ol style="margin:0;padding-left:20px;display:grid;gap:8px">${guideSteps(s).map(([t,d])=>`<li><b>${t}:</b> ${esc(d)}</li>`).join('')}</ol>
    <p class="note">Built from this site’s breakers, region, SCADA and equipment. Last reviewed ${dshort(s.guideAt)}.</p>
    <h2 style="margin-top:18px">Site notes from operators</h2>${s.notes.map(n=>`<div class="ar-note">“${esc(n.txt)}” <span class="mut">· ${esc(n.by)}, ${dshort(n.t)}</span></div>`).join('')||'<p class="mut" style="margin:0">No notes yet.</p>'}
    <form id="sitenote" style="display:flex;gap:8px;margin-top:10px"><input id="sn-txt" style="flex:1" placeholder="Add a note for whoever covers this site next" required aria-label="Site note"><button class="btn pri" type="submit">Add</button></form>
    <div class="ctrls" style="margin-top:14px"><a class="btn sm" href="#docs" data-act="docsite" data-v="${s.id}">All documents for this site</a></div></div>
    <div class="panel"><h2>Contacts & access</h2><dl class="dl"><dt>Site tech on call</dt><dd>(555) 014-2${String(s.id).padStart(3,'0')}</dd><dt>Site contact</dt><dd>${esc(s.contact||'Not listed')}</dd>${s.name==='Tierra Seca'?'<dt>Also contact</dt><dd>Rodridgo Cruz</dd>':''}${s.owner?`<dt>${esc(s.cust)} account</dt><dd>${esc(s.owner)}</dd>`:''}<dt>Salesforce ID</dt><dd>${s.sfid}</dd><dt>Transmission operator</dt><dd>(555) 012-0${String(s.id).padStart(3,'0')}</dd>${s.iso==='ERCOT'?'<dt>QSE desk</dt><dd>(555) 013-7700</dd>':''}
    <dt>SCADA / HMI</dt><dd>${esc(s.hmi)}</dd><dt>How to connect</dt><dd>${conn}</dd><dt>Credentials from</dt><dd>${esc(provider(s))}</dd>
    ${r?`<dt>RDP sessions</dt><dd><span class="${r.users.length>=r.max?'red':''}">${r.users.length} of ${r.max} in use</span>${r.users.length?': '+r.users.map(x=>`${esc(x.u)} (${dur(now()-x.t)})`).join(', '):''}${mine?` <button class="btn sm" data-act="rdpend" data-v="${s.id}">End my session</button>`:''}</dd>`:''}</dl><p class="note">Phone numbers are samples; names are from the site cheatsheet. <a href="#access">Manage access</a></p></div></div>`}
  return`${pageHead(`${esc(s.name)}<select data-chg="site" aria-label="Switch site"><option disabled>Switch site…</option>${sites.map(x=>`<option value="${x.id}" ${x.id===s.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`,
   [`<span class="dot ${st}"></span> ${bad(['trip','crit'].includes(st),esc(headline(s)))}`,plural(sa.length,'active alarm'),freshTag(s),s.rdp?bad(s.rdp.users.length>=s.rdp.max,`RDP ${s.rdp.users.length}/${s.rdp.max} in use`,'org'):''],
   `<button class="btn" data-act="wo" data-v="s${s.id}">Create work order</button><button class="btn pri" data-act="hmi" data-v="${s.id}">Open site HMI ↗</button>`,
   `<div class="tabs" role="tablist">${tabs.map(([k,t])=>`<button role="tab" aria-selected="${tab===k}" data-act="tab" data-v="${k}" class="${tab===k?'on':''}">${t}</button>`).join('')}</div>`,
   {pfc:'tabsrow',sub:`${s.type} · ${s.cap} MWac${s.capEst?' (estimated)':''}${s.dc?` · ${s.dc} MWdc`:''}${s.mwh?` · ${s.mwh.toLocaleString()} MWh`:''} · ${esc(s.loc)} · ${s.iso} · ${esc(s.inv||'Inverter not listed')} · ${esc(s.cust)}${s.owner?` (${esc(s.owner)})`:''}`})}${body}`};

/* first-response steps written from this site's own equipment, region and SCADA */
function guideSteps(s){const fdr=s.breakers.slice(1).map(b=>b.id).join(', '),r=[];
  r.push(['Breaker trip',`Feeders ${fdr}, main ${s.breakers[0].id}. Confirm the trip in the ${s.hmi.replace('RDP · ','')} HMI and check relay targets. Check Switching orders and Outages for planned work first. Do not reclose without the site tech on site.`]);
  r.push(['AVR disabled, manual or local',`Call ${s.contact||'the site'} and the ${s.iso} transmission operator. Restore within 30 minutes (VAR-002) and log the TO call.`]);
  r.push(['POI voltage out of band',`Schedule ${s.lo}–${s.hi} kV, target ${s.target} kV, ${s.vAt==='bus'?'read from the 34.5 kV bus here, so check the POI meter first':'read at the POI meter'}. Call the TO and log how long they approve.`]);
  if(s.iso==='ERCOT')r.push(['Basepoint deviation','Compare the UDSP with output at the POI. Call the QSE desk if the gap is over 5% for 5 minutes.']);
  if(s.bess)r.push(['State of charge',`SOC is ${s.soc}% now. If it is under 35% before the 17:00 peak, confirm the charging plan with the QSE.`]);
  else r.push(['Hail or high wind',`Stow the trackers when the fleet map shows hail within 30 minutes. Inverters: ${s.inv||'not listed'}.`]);
  r.push(['MPT temperature',`Alarm at 90 °C, trip at 105 °C. Check the cooling fans (now ${s.mpt.fans}). The MPT has months of lead time, so escalate early.`]);
  r.push(['Comms loss',s.rdp?`Connect through GlobalProtect VPN, then RDP (only ${s.rdp.max} sessions). Call ${provider(s)} if the tunnel is down.`:`Try the backup tunnel, then open the HMI at ${s.ip} in the browser. Call site to confirm plant state.`]);
  return r}

/* ---------- drawings ---------- */
function drawOneLine(el,s){const W=el.clientWidth,H=el.clientHeight,cx=W/2,nf=s.breakers.length-1,narrow=W<520;
  const brk=(x,y,b)=>{if(b.unk)return`<rect x="${x-11}" y="${y-11}" width="22" height="22" rx="2" fill="var(--panel)" stroke="var(--mute)" stroke-width="2" stroke-dasharray="3 2"/><text x="${x}" y="${y+5}" text-anchor="middle">?</text>`;const c=b.trip?'var(--red)':b.closed?'var(--green)':'var(--mute)';return`<rect x="${x-11}" y="${y-11}" width="22" height="22" rx="2" fill="${b.closed?c:'var(--panel)'}" stroke="${c}" stroke-width="2.5">${b.trip?'<animate attributeName="fill" values="#ffffff;#C44827" dur="1s" calcMode="discrete" repeatCount="indefinite"/>':''}</rect>`};
  const m=s.breakers[0];let g=`<line x1="${cx}" y1="34" x2="${cx}" y2="196" stroke="var(--ink)" stroke-width="2.5"/>`;
  g+=`<text x="${cx+16}" y="26">POI · ${s.comms?s.poi.toFixed(1):'--'} kV</text>${brk(cx,72,m)}<text x="${cx+20}" y="77">${m.id}</text>`;
  g+=`<circle cx="${cx}" cy="120" r="17" fill="var(--panel)" stroke="var(--ink)" stroke-width="2.5"/><circle cx="${cx}" cy="142" r="17" fill="none" stroke="var(--ink)" stroke-width="2.5"/><text x="${cx+26}" y="136">MPT ${s.kv}/34.5 kV · ${s.mpt.oil} °C</text>`;
  g+=`<line x1="30" y1="200" x2="${W-30}" y2="200" stroke="var(--ink)" stroke-width="5"/><text x="30" y="190">34.5 kV bus${s.comms&&s.bus?` · ${s.bus.toFixed(2)} kV`:''}</text>`;
  const per=Math.max(0,s.mw)/Math.max(1,s.breakers.filter((b,k)=>k&&b.closed).length);
  s.breakers.slice(1).forEach((b,k)=>{const x=30+(W-60)*(k+.5)/nf,c=b.closed?'var(--ink)':'var(--mute)';
    g+=`<line x1="${x}" y1="200" x2="${x}" y2="${b.closed?330:240}" stroke="${c}" stroke-width="2.5"/>${b.closed?'':`<line x1="${x}" y1="262" x2="${x}" y2="330" stroke="var(--mute)" stroke-width="2.5" stroke-dasharray="4 4"/>`}${brk(x,251,b)}`;
    g+=`<rect x="${x-16}" y="330" width="32" height="20" fill="${b.closed?'var(--steel)':'none'}" stroke="${c}" stroke-width="1.5"/><text x="${x}" y="370" text-anchor="middle">${narrow?'F'+(k+1):b.id}</text><text x="${x}" y="388" text-anchor="middle" style="fill:${b.trip?'var(--red)':'var(--mute)'}">${b.trip?'TRIP':b.closed?per.toFixed(0)+' MW':'Open'}</text>`});
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="One-line diagram">${g}</svg>`}
/* MBS-112: every trend has a time range. Points: 1h and 6h every 5 min, 24h every 15 min, 7 days every hour */
const TRH={1:'1h',6:'6h',24:'24h',168:'7d'},TRL={1:'Last hour',6:'Last 6 hours',24:'Last 24 hours',168:'Last 7 days'};
const trSeg=()=>`<div class="seg" role="group" aria-label="Time range">${Object.entries(TRH).map(([h,t])=>`<button data-act="trh" data-v="${h}" class="${ST.trH==h?'on':''}" aria-pressed="${ST.trH==h}">${t}</button>`).join('')}</div>`;
function trendData(s,h=24){s.trc=s.trc||{};
  if(!s.trc[h]){const N=h<=6?h*12:h===24?96:h,T1=now(),T0=T1-h*HR;let sd=s.id*977+h;const rr=()=>(sd=sd*16807%2147483647)/2147483647;const out=s.trc[h]=[];
    for(let k=0;k<=N;k++){const tt=T0+(T1-T0)*k/N,hh=new Date(tt).getHours()+new Date(tt).getMinutes()/60;let mw;
      if(s.bess)mw=hh>=10&&hh<15?-s.cap*.45:hh>=17&&hh<21?s.cap*.8:s.cap*.05;else mw=s.cap*.86*Math.max(0,Math.sin(Math.PI*(hh-6.5)/11))*(.9+rr()*.1);
      let kv=s.target+(rr()-.5)*s.dev*.6;if(s.oobSince&&tt>=s.oobSince)kv=s.hi+1.1+rr()*.4;out.push([tt,mw,kv])}
    const last=out[N];if(!s.bess&&last[1]>1){const f=s.mwT/last[1];out.forEach(p=>{if(T1-p[0]<5*HR)p[1]*=f})}}
  return s.trc[h]}
function drawTrend(el,s){const W=el.clientWidth,H=el.clientHeight,l=50,r=16,t=14,b=26,gap=30,ph=H-t-b-gap,h1=ph*.58,h2=ph-h1;
  const tr=trendData(s,ST.trH),T0=tr[0][0],T1=tr[tr.length-1][0],X=tt=>l+(tt-T0)/(T1-T0)*(W-l-r);
  const mn=Math.min(0,...tr.map(p=>p[1])),mx=s.cap,Y1=v=>t+h1-(v-mn)/(mx-mn)*h1;
  const kl=s.lo-s.dev,kh=s.hi+s.dev,y2t=t+h1+gap,Y2=v=>y2t+h2-(Math.max(kl,Math.min(kh,v))-kl)/(kh-kl)*h2;
  let g='';const step=W<520?6:3;
  const sp=T1-T0,tk=sp<=HR?10*MIN:sp<=6*HR?HR:sp<=DAY?(W<520?6:3)*HR:DAY;
  for(let tt=T0;tt<=T1+1;tt+=tk){const x=X(tt);g+=`<line x1="${x}" y1="${t}" x2="${x}" y2="${H-b}" stroke="var(--line)"/><text x="${x}" y="${H-6}" text-anchor="middle">${sp>DAY?dshort(tt).replace(/,.*/,''):hm(tt)}</text>`}
  [mn,0,mx/2,mx].filter((v,i,a)=>a.indexOf(v)===i).forEach(v=>{g+=`<text x="${l-6}" y="${Y1(v)+4}" text-anchor="end">${Math.round(v)}</text>`});
  g+=`<line x1="${l}" y1="${Y1(0)}" x2="${W-r}" y2="${Y1(0)}" stroke="var(--mute)"/>`;
  const p1=tr.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)},${Y1(p[1]).toFixed(1)}`).join('');
  g+=`<path d="${p1}L${X(T1)},${Y1(0)}L${X(T0)},${Y1(0)}Z" fill="var(--bluebg)"/><path d="${p1}" fill="none" stroke="var(--blue)" stroke-width="2"/><text x="${l+6}" y="${t+14}">MW · capacity ${s.cap}</text>`;
  g+=`<rect x="${l}" y="${Y2(s.hi)}" width="${W-l-r}" height="${Y2(s.lo)-Y2(s.hi)}" fill="var(--greenbg)"/><text x="${l-6}" y="${Y2(s.hi)+4}" text-anchor="end">${s.hi}</text><text x="${l-6}" y="${Y2(s.lo)+4}" text-anchor="end">${s.lo}</text>`;
  g+=`<path d="${tr.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)},${Y2(p[2]).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink)" stroke-width="1.6"/>`;
  tr.filter(p=>p[2]>s.hi||p[2]<s.lo).forEach(p=>{g+=`<circle cx="${X(p[0])}" cy="${Y2(p[2])}" r="3.5" fill="var(--red)"/>`});
  g+=`<text x="${l+6}" y="${y2t+14}">POI kV · schedule band shaded</text>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${TRL[ST.trH]} trend">${g}</svg>`;
  chartHover(el,tr,X,p=>`<b>${hoverTime(p[0],sp>DAY)}</b><br>${p[1].toFixed(1)} MW<br>${p[2].toFixed(1)} kV${p[2]>s.hi||p[2]<s.lo?' <span class="red">outside band</span>':''}`)}

/* MBS-111: one inverter's power and the site's irradiance on one chart (left axis MW, right axis W/m²) */
function invData(s,u){const tr=trendData(s,ST.trH),rate=s.cap/s.units.length;let sd=s.id*31+u.id.length*7+(+u.id.replace(/\D/g,'')||1);const rr=()=>(sd=sd*16807%2147483647)/2147483647;
  const irrAt=tt=>{const d=new Date(tt),hh=d.getHours()+d.getMinutes()/60;return Math.max(0,1050*Math.sin(Math.PI*(hh-6.5)/11))};
  const f=s.irr&&irrAt(now())>50?s.irr/irrAt(now()):1,down=u.st==='fault'?now()-40*MIN:u.st==='off'?(s.breakers.find(b=>b.f===u.f&&!b.closed)||{}).since||now()-HR:Infinity;
  return tr.map(p=>{const irr=s.bess?null:irrAt(p[0])*f*(.95+rr()*.05);let mw=s.bess?p[1]/s.units.length:Math.min(rate,rate*irr/1000*(.96+rr()*.04));if(p[0]>=down)mw=0;return[p[0],mw,irr]})}
function drawInv(el,s){const u=s.units.find(x=>x.id===el.dataset.u);if(!u)return;const W=el.clientWidth,H=el.clientHeight,l=46,r=s.bess?16:52,t=12,b=26;
  const d=invData(s,u),T0=d[0][0],T1=d[d.length-1][0],X=tt=>l+(tt-T0)/(T1-T0)*(W-l-r),rate=s.cap/s.units.length;
  const mn=s.bess?-rate:0,mx=rate,Y=v=>t+(H-t-b)-(v-mn)/(mx-mn)*(H-t-b),YI=v=>t+(H-t-b)-v/1200*(H-t-b);
  const sp=T1-T0,tk=sp<=HR?10*MIN:sp<=6*HR?HR:sp<=DAY?3*HR:DAY;let g='';
  for(let tt=T0;tt<=T1+1;tt+=tk){const x=X(tt);g+=`<line x1="${x}" y1="${t}" x2="${x}" y2="${H-b}" stroke="var(--line)"/><text x="${x}" y="${H-6}" text-anchor="middle">${sp>DAY?dshort(tt).replace(/,.*/,''):hm(tt)}</text>`}
  [mn,0,mx].filter((v,i,a)=>a.indexOf(v)===i).forEach(v=>{g+=`<text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v.toFixed(1)}</text>`});
  if(!s.bess)[0,600,1200].forEach(v=>{g+=`<text x="${W-r+6}" y="${YI(v)+4}">${v}</text>`});
  if(!s.bess)g+=`<path d="${d.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)},${YI(p[2]).toFixed(1)}`).join('')}" fill="none" stroke="var(--orangebd)" stroke-width="2" stroke-dasharray="5 3"/>`;
  g+=`<path d="${d.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')}" fill="none" stroke="var(--blue)" stroke-width="2.2"/>`;
  g+=`<text x="${l+6}" y="${t+12}" style="fill:var(--blue);font-weight:700">Power, MW (left)</text>${s.bess?'':`<text x="${W-r-6}" y="${t+12}" text-anchor="end" style="fill:var(--orange);font-weight:700">Irradiance, W/m² (right)</text>`}`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(u.id)} power${s.bess?'':' and irradiance'}">${g}</svg>`;
  chartHover(el,d,X,p=>`<b>${hoverTime(p[0],sp>DAY)}</b><br><span style="color:var(--blue)">Power ${p[1].toFixed(2)} MW</span>${s.bess?'':`<br><span style="color:var(--orange)">Irradiance ${Math.round(p[2])} W/m²</span>`}`)}

/* hover readout for trend charts: a guide line and the values at the nearest point */
function chartHover(el,pts,X,lab){const svg=el.querySelector('svg');if(!svg)return;const tip=document.createElement('div');tip.className='ctip';el.append(tip);
  const ln=document.createElementNS('http://www.w3.org/2000/svg','line');ln.setAttribute('class','cline');svg.append(ln);
  const hide=()=>{tip.style.display='none';ln.style.display='none'};hide();
  svg.addEventListener('mousemove',e=>{const r=svg.getBoundingClientRect(),x=e.clientX-r.left;let i=0,b=1e9;pts.forEach((p,k)=>{const d=Math.abs(X(p[0])-x);if(d<b){b=d;i=k}});
    const px=X(pts[i][0]);ln.setAttribute('x1',px);ln.setAttribute('x2',px);ln.setAttribute('y1',0);ln.setAttribute('y2',r.height);ln.style.display='';
    tip.innerHTML=lab(pts[i]);tip.style.display='block';tip.style.left=Math.max(0,Math.min(px+12,r.width-tip.offsetWidth))+'px'});
  svg.addEventListener('mouseleave',hide)}
const hoverTime=(t,long)=>`${long?dshort(t)+' · ':''}${hm(t)}`;
