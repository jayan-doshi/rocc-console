/* ROCC Console · shell: navigation, routing, banners, dialogs, horn, events. Loaded last. */
'use strict';

/* ---------- navigation ---------- */
const ICO={
fleet:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
alarms:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
voltage:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
site:'<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
outages:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
switching:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M8.3 11 16 6.5"/>',
turnover:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
log:'<path d="M4 6h16M4 12h16M4 18h10"/>',
rules:'<path d="M4 6h10M4 12h6M4 18h10"/><circle cx="17" cy="6" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
compliance:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
prc:'<path d="M3 7h5l3 10 3-6h7"/><circle cx="21" cy="11" r="0.5"/>',
access:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
docs:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
training:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
tags:'<path d="M3 12h3l3-8 4 16 3-8h5"/>',
export:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
wall:'<rect x="2" y="4" width="9" height="7" rx="1"/><rect x="13" y="4" width="9" height="7" rx="1"/><rect x="2" y="13" width="9" height="7" rx="1"/><rect x="13" y="13" width="9" height="7" rx="1"/>'};
const PAGES={fleet:'Fleet overview',alarms:'Alarms',voltage:'AVR & voltage',site:'Site details',outages:'Outages',switching:'Switching orders',turnover:'Shift turnover',log:'Event log',export:'Reports & export',tags:'Data & tags',rules:'Alarm rules',compliance:'Compliance',prc:'PRC-030',access:'Site access',docs:'Documents',training:'Training',wall:'ROCC wall'};
function nav(){
  const ua=activeA().filter(a=>!a.acked&&!quiet(a)).length,nc=sites.filter(s=>avrBad(s)||(s.comms&&oob(s))).length,pend=outages.filter(o=>o.status==='Pending').length,open=items.filter(i=>!i.done).length;
  const cs=compStatus(),risk=STDS.filter(s=>cs[s.code].k==='risk').length,acw=PEOPLE.filter(p=>p.status!=='Active').length;
  const G=[['Monitor',[['fleet',''],['alarms',ua],['voltage',nc],['site','']]],
    ['Operate',[['outages',pend,'n'],['switching',''],['turnover',open+(sweepLate()?1:0),sweepLate()?'o':'n'],['log',''],['export','']]],
    ['Manage',[['rules',''],['tags',tagProblems(),'n'],['compliance',risk],['prc',prcOpen().length,'n'],['access',acw,'n'],['docs',''],['training',ST.training?'On':'',ST.training?'o':'']]]];
  const sideH=G.map(([g,L])=>`<div class="grp">${g}</div>`+L.map(([k,c,cl])=>`<a href="#${k==='site'?'site-'+ST.sid:k}" class="${ST.view===k?'on':''}" ${ST.view===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg><span>${PAGES[k]}</span>${c?`<span class="cnt ${cl||''}">${c}</span>`:''}</a>`).join('')).join('')+
    `<div class="grp">Display</div><a href="#wall"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO.wall}</svg><span>ROCC wall mode</span></a>`+
    `<div class="foot">Plants and ratings from the site cheatsheet. Live values, alarms, weather, access and compliance dates are simulated. Clock starts at 13:40.</div>`;
  const side=$('#side');if(side._h!==sideH){side.innerHTML=sideH;side._h=sideH}
  const tot=sites.filter(s=>s.comms).reduce((a,s)=>a+Math.max(0,s.mw),0);
  $('#tstat').innerHTML=`<span>Fleet <b>${tot.toFixed(0)} MW</b></span><span>Active alarms <b>${activeA().length}</b></span><span>Unacked <b class="${ua?'red':''}">${ua}</b></span>`;
  $('#who').innerHTML=ST.user?`<b>${esc(ST.user)}</b>${ST.user!==ROLE_L[ST.role]?' · '+ROLE_L[ST.role]:''} <button class="btn sm ghost" data-act="gate">Change</button>`:'';
  document.title=(ua?`(${ua}) `:'')+'ROCC Console';
  hornUI()}

/* ---------- banners ---------- */
function banners(){const u=unackCrit(),out=[];
  if(ST.training){const sc=SCEN.find(x=>x.k===ST.training.k);out.push(`<div class="banner train"><span><b>Training session:</b> ${esc(sc.name)} at ${esc(S(ST.training.sid).name)}. Training events are tagged in yellow.</span><a class="btn" href="#training">Training</a></div>`)}
  const late=nercClocks().filter(c=>c.t<=now());
  if(late.length)out.push(`<div class="banner"><span><b>NERC 30-minute limit passed:</b> ${late.map(c=>`${esc(c.s.name)} (${esc(c.txt)}) at ${hm(c.t)}`).join(', ')}. Call the TO and log it.</span><a class="btn" href="#voltage">AVR & voltage</a></div>`);
  if(u.length){const old=Math.min(...u.map(a=>a.t));out.push(`<div class="banner"><span><b>${plural(u.length,'critical alarm')} unacknowledged</b>, oldest ${since(old)}. The horn keeps sounding until each one is acknowledged with a note.</span><a class="btn" href="#alarms">Review alarms</a></div>`)}
  if(sweepLate())out.push(`<div class="banner orange"><span><b>Hourly substation sweep overdue</b> by ${since(sweepDue())}. Last logged ${hm(lastSweep)}.</span><a class="btn" href="#turnover">Do the sweep</a></div>`);
  const b=$('#banners'),h=out.join('');if(b._h!==h){b.innerHTML=h;b._h=h;tickSpans(b)}}

/* ---------- render / route ---------- */
let ro=null;
function render(keepScroll=true){if(ro){ro.disconnect();ro=null}
  const y=window.scrollY;
  document.body.classList.toggle('wall',ST.view==='wall');
  $('#main').innerHTML=V[ST.view]();if(typeof FM!=='undefined')FM.mount();const iv=$('#invtrend');if(iv)drawInv(iv,S(ST.sid));nav();banners();
  if(ST.view==='site'){const s=S(ST.sid),ol=$('#oneline'),tr=$('#trend');
    if(ol||tr){const el=ol||tr,f=()=>ol?drawOneLine(ol,s):drawTrend(tr,s);ro=new ResizeObserver(f);ro.observe(el)}}
  if(keepScroll)window.scrollTo(0,y);
  tick()}
function route(){const h=decodeURIComponent(location.hash.slice(1))||'fleet';let open=null;
  if(h.startsWith('site-')){const id=+h.slice(5);const nid=S(id)?id:DEF;if(nid!==ST.sid)ST.siteTab='overview';ST.view='site';ST.sid=nid}
  else if(h==='outage-form'){ST.view='outages';open='oform';history.replaceState(null,'','#outages')}
  else if(V[h])ST.view=h;else ST.view='fleet';
  render(false);window.scrollTo(0,0);
  if(open)ACT[open]()}
function tick(){tickSpans(document);banners()}
function tickSpans(root){const n=now(),q=s=>[...root.querySelectorAll(s)];
  q('[data-clock]').forEach(e=>e.textContent=hms(n));
  q('[data-since]').forEach(e=>e.textContent=dur(n-+e.dataset.since));
  q('[data-until]').forEach(e=>{const r=+e.dataset.until-n;e.textContent=r>0?dur(r):'0m 00s'});
  q('[data-due]').forEach(e=>e.textContent=dueTxt(+e.dataset.due,e.dataset.fut,e.dataset.past))}

/* ---------- confirm-with-note dialog ---------- */
const dlg=$('#dlg');let dlgOk=null,dlgReq=false;
function ask(title,body,req,ok,ph){$('#dlgT').textContent=title;$('#dlgB').textContent=body;$('#dlgN').value='';$('#dlgN').placeholder=ph||'Note (what you checked, who you called, next step)';$('#dlgE').textContent='';$('#dlgL').textContent=req?'Note (required)':'Note (optional)';dlgReq=req;dlgOk=ok;dlg.showModal();$('#dlgN').focus()}
$('#dlgC').onclick=()=>dlg.close();
$('#dlgO').onclick=()=>{const v=$('#dlgN').value.trim();if(dlgReq&&!v){$('#dlgE').textContent='A note is required so the log shows what was done.';$('#dlgN').focus();return}dlg.close();dlgOk&&dlgOk(v);render()};

/* ---------- side drawer for forms ---------- */
const drawer=$('#drawer');let drOk=null;
/* a file picked in the browser becomes an outage document; it stays until the page reloads */
const fileDoc=f=>({name:f.name,ty:(f.name.includes('.')?f.name.split('.').pop():'file').toUpperCase(),mime:f.type,size:f.size>1e6?(f.size/1e6).toFixed(1)+' MB':Math.max(1,Math.round(f.size/1e3))+' KB',by:USER(),t:now(),url:URL.createObjectURL(f)});
function openDrawer(title,body,okLabel,ok){$('#drT').textContent=title;$('#drB').innerHTML=body;$('#drOk').textContent=okLabel;drOk=ok;drawer.showModal();const f=$('#drB input:not([type=checkbox]),#drB select');f&&f.focus()}
$('#drX').onclick=$('#drC').onclick=()=>drawer.close();
drawer.addEventListener('close',()=>drawer.classList.remove('viewer'));
$('#drOk').onclick=()=>{if(drOk&&drOk()!==false){drawer.close();render()}};

/* ---------- quick search (Ctrl+K) ---------- */
const pal=$('#pal');let palSel=0;
const palItems=()=>[...Object.entries(PAGES).filter(([k])=>k!=='site').map(([k,t])=>({t,h:'#'+k,d:'Page'})),
  ...sites.map(s=>({t:s.name,h:'#site-'+s.id,d:`${s.type} · ${s.cust} · ${s.loc} · ${STL[status(s)]}`})),
  {t:'Request an outage',h:'#outage-form',d:'Action'},{t:'New alarm rule',h:'#rules',d:'Action',a:'rnew'},{t:'Log the hourly sweep',h:'#turnover',d:'Action'}];
function palRender(){const q=$('#palQ').value.toLowerCase().trim(),L=palItems().filter(x=>!q||(x.t+' '+x.d).toLowerCase().includes(q)).slice(0,12);palSel=Math.min(palSel,Math.max(0,L.length-1));
  $('#palL').innerHTML=L.map((x,i)=>`<li><a href="${x.h}" class="${i===palSel?'on':''}" ${x.a?`data-pa="${x.a}"`:''}><span>${esc(x.t)}</span><span>${esc(x.d)}</span></a></li>`).join('')||'<li class="mut" style="padding:10px 12px">No matches</li>'}
function openPal(){$('#palQ').value='';palSel=0;palRender();pal.showModal();$('#palQ').focus()}
$('#palQ').addEventListener('input',()=>{palSel=0;palRender()});
$('#palQ').addEventListener('keydown',e=>{const L=$$('#palL a');if(e.key==='ArrowDown'){palSel=Math.min(L.length-1,palSel+1);palRender();e.preventDefault()}if(e.key==='ArrowUp'){palSel=Math.max(0,palSel-1);palRender();e.preventDefault()}if(e.key==='Enter'&&L[palSel]){e.preventDefault();L[palSel].click()}});
$('#palL').addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;pal.close();if(a.dataset.pa){e.preventDefault();location.hash='rules';setTimeout(()=>ACT[a.dataset.pa](),0)}});
document.addEventListener('keydown',e=>{const typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
  if((e.key==='k'&&(e.ctrlKey||e.metaKey))||(e.key==='/'&&!typing&&!document.querySelector('dialog[open]'))){e.preventDefault();openPal()}});

/* ---------- start of shift: who is on, and arm the horn (browsers need a click before sound) ---------- */
const gate=$('#gate');
/* remember recent console users on this computer so starting a shift is one click */
const store={get:k=>{try{return JSON.parse(localStorage.getItem('rocc.'+k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem('rocc.'+k,JSON.stringify(v))}catch(e){}}};
function openGate(){const recent=(store.get('recent')||[]).filter(r=>r&&r.name&&ROLE_L[r.role]);
  if(!ST.user&&recent[0]){ST.role=recent[0].role}
  $('#gRecent').innerHTML=recent.length?`<span class="mut" style="font-size:13px">Recent:</span>`+recent.map(r=>`<button type="button" class="btn sm" data-gname="${esc(r.name)}" data-grole="${r.role}">${esc(r.name)} · ${ROLE_L[r.role]}</button>`).join(''):'';
  $('#gName').value=ST.user||(recent[0]?.name||'');const r=$(`#gate input[name=grole][value=${ST.role}]`);if(r)r.checked=true;$('#gErr').textContent='';gate.showModal();$('#gName').focus()}
gate.addEventListener('cancel',e=>{if(!ST.user)e.preventDefault()});
/* clicking a recent name fills it in and starts the shift straight away */
$('#gRecent').addEventListener('click',e=>{const b=e.target.closest('[data-gname]');if(!b)return;$('#gName').value=b.dataset.gname;const r=$(`#gate input[name=grole][value=${b.dataset.grole}]`);if(r)r.checked=true;$('#gForm').requestSubmit()});
$('#gForm').addEventListener('submit',e=>{e.preventDefault();const nm=$('#gName').value.trim();if(!nm){$('#gErr').textContent='Enter your name so every action is logged against you.';return}
  const prev=ST.user;ST.user=nm;ST.role=$('#gate input[name=grole]:checked').value;gate.close();
  store.set('recent',[{name:nm,role:ST.role},...(store.get('recent')||[]).filter(r=>r.name!==nm)].slice(0,4));
  log('Turnover',null,prev?`Console user changed from ${prev} to ${nm} (${ROLE_L[ST.role]})`:`${nm} started a shift on the console as ${ROLE_L[ST.role]}`);
  if(ST.role!=='pm')armHorn();else disarmHorn(true);
  if(ST.role==='pm'&&!prev)location.hash='outages';render()});

/* ---------- horn: cannot be muted while a critical alarm is unacknowledged ---------- */
let ac=null;
function armHorn(){try{if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume&&ac.resume();log('Note',null,'Audible horn armed');beep()}catch(e){toast('Audio is not available in this browser.')}hornUI()}
function disarmHorn(silent){if(ac){ac.close();ac=null;if(!silent)log('Note',null,'Audible horn disarmed')}hornUI()}
function beep(){if(!ac||!unackCrit().length)return;try{[0,.45].forEach(d=>{const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=880;g.gain.value=.05;o.connect(g).connect(ac.destination);o.start(ac.currentTime+d);o.stop(ac.currentTime+d+.3)})}catch(e){}}
function hornUI(){const b=$('#horn'),u=unackCrit().length;b.classList.toggle('armed',!!ac&&!u);b.classList.toggle('sounding',!!ac&&!!u);
  b.textContent=!ac?'Horn off · arm':u?`Horn sounding · ${u} critical`:'Horn armed'}

/* ---------- forms in the drawer ---------- */
function woForm(sid,a){const s=S(sid);
  return`<form id="woform"><p class="mut" style="margin:0 0 12px">Creates the work order in Salesforce without leaving the console. Simulated.</p><div class="fgrid">
   <label class="f">Site<select id="wo-site" data-chg="wo-site">${sites.map(x=>`<option value="${x.id}" ${x.id===sid?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
   <label class="f">Equipment<input id="wo-eq" value="${esc(a?a.eq:'')}" required placeholder="e.g. INV-04"></label>
   <label class="f">Priority<select id="wo-pri">${['High','Medium','Low'].map(p=>`<option ${a&&a.sev==='Critical'&&p==='High'||a&&a.sev===p||(!a&&p==='Medium')?'selected':''}>${p}</option>`).join('')}</select></label>
   <label class="f">Salesforce site ID<input id="wo-sfid" value="${s.sfid}" readonly></label>
   <label class="f w">Description<textarea id="wo-desc" required>${a?esc(`${aname(a)} on ${a.eq} at ${s.name}, started ${hm(a.t)}. Site tag ${a.raw}.`):''}</textarea></label></div><div class="msg" id="wo-msg" role="alert"></div></form>`}

/* ---------- actions ---------- */
const setF=(o,k,v)=>{o[k]=v;render()};
const ACT={
 gate:()=>openGate(),
 palette:()=>openPal(),
 'ff-type':v=>setF(ST.ff,'type',v),'af-type':v=>setF(ST.af,'type',v),
 'ff-clear':()=>{Object.assign(ST.ff,{type:'All',iso:'All',cust:'All'});render()},
 'af-clear':()=>{Object.assign(ST.af,{type:'All',iso:'All',cust:'All',sev:'All',q:''});render()},
 fmode:v=>{ST.fleetMode=v;render()},
 mapfit:()=>{FM.fitKey='';FM.draw()},
 tagap:v=>{const[k,st]=v.split('|'),a=TAGAP[k];a.st=st;a.by=USER();a.t=now();log('Data',null,`Tag list: ${KEYPTS.find(x=>x[0]===k)[1]} ${st.toLowerCase()} by ${USER()}`);render()},
 trh:v=>{ST.trH=+v;render()},
 prctest:()=>openDrawer('Run a PRC-030 test event',prcTestForm(),'Run test',prcRunTest),
 prcev:v=>{const e=prcEvents.find(x=>x.id===+v);openDrawer(`PRC-030 event ${e.id} · ${S(e.sid).name}`,prcEvForm(e),e.test?'Close':'Save',()=>prcSave(e));prcToggle()},
 prcres:v=>{const s=S(+v);openDrawer(`Power data resolution · ${s.name}`,prcResForm(s),'Save as confirmed',()=>{const who=$('#pr-who').value.trim();if(!who){$('#pr-msg').textContent='Say who confirmed it.';return false}
   Object.assign(s.res,{v:$('#pr-v').value,src:$('#pr-src').value,with:who,note:$('#pr-note').value.trim(),st:'Confirmed',by:USER(),t:now()});log('PRC-030',s.id,`Power data resolution confirmed: ${s.res.v} from ${s.res.src}, with ${who}`);toast(`${s.name}: ${s.res.v} recorded. The rule ${prcHasData(s)?'runs':'cannot run'} here.`)})},
 'prc-csv':()=>{download('prc-030-data-check.csv',toCSV([['Site','Customer','Type','Pnom (MWac)','Pnom is estimate','Delta-P limit (MW)','Power data resolution','Source','Status','Confirmed with','Confirmed by','Date','Rule runs','Events','Notes'],...sites.map(s=>{const r=s.res;return[s.name,s.cust,s.type,Math.round(s.cap),s.capEst?'yes':'no',prcLim(s.cap).toFixed(1),r.v,r.src,r.st==='Confirmed'?'Confirmed':'Sample, to confirm',r.with||'',r.by||'',r.t?dt(r.t):'',prcHasData(s)?'yes':'no',s.prcN,r.note||'']})]));toast('PRC-030 data check exported.')},
 invsel:v=>{ST.inv=ST.inv===v?null:v;render()},
 docrm:v=>{const[oid,i]=v.slice(1).split(':').map(Number),o=outages.find(x=>x.id===oid),d=o.docs[i];
   ask(`Remove ${d.name}?`,`It comes off the ${S(o.sid).name} · ${o.eq} outage. The removal and your reason go in the event log.`,true,n=>{o.docs.splice(i,1);log('Outage',o.sid,`Document removed from ${o.eq} outage: ${d.name} (${n})`);render()},'Reason, e.g. wrong outage or newer version attached')},
 /* MBS-131: documents open inside the tool, in a side panel, never a separate page */
 docv:v=>{let d,where;if(v[0]==='o'){const[oid,i]=v.slice(1).split(':').map(Number),o=outages.find(x=>x.id===oid);d=o.docs[i];where=`${S(o.sid).name} · ${o.eq}`}
   else{const x=DOCS[+v.slice(1)];d={name:x.t,ty:x.ty,t:x.up,by:'ROCC'};where=x.sid?S(x.sid).name:'Fleet-wide'}
   const img=d.url&&/^image\//.test(d.mime),frame=d.url&&!img&&/pdf|text|html/.test(d.mime||'');
   const body=`<div class="vmeta"><span>${esc(where)}</span><span>${esc(d.ty)}${d.size?' · '+esc(d.size):''}</span><span>Added by ${esc(d.by)} · ${dshort(d.t)}</span>${d.url?`<a href="${d.url}" download="${esc(d.name)}">Download</a>`:''}</div>
    <div class="vwrap">${img?`<img src="${d.url}" alt="${esc(d.name)}">`:frame?`<iframe src="${d.url}" title="${esc(d.name)}"></iframe>`:d.url?`<div class="vsample"><h3>${esc(d.name)}</h3><p class="mut">This file type can't be shown in the browser. Use Download.</p></div>`:`<div class="vsample"><h3>${esc(d.name)}</h3><p class="mut">Sample document for the demo. A real file attached to an outage opens right here.</p><div class="ln"></div><div class="ln" style="width:80%"></div><div class="ln" style="width:90%"></div><div class="ln" style="width:60%"></div></div>`}</div>`;
   drawer.classList.add('viewer');openDrawer(d.name,body,'Close',()=>true)},
 apsite:v=>{v=+v;const ap=ST.ap;ap.sys=null;ap.sid=ap.sid===v?null:v;render()},
 apsys:v=>{ST.ap.sys=ST.ap.sys===v?null:v;render()},
 apf:v=>{ST.ap.f=ST.ap.f===v?null:v;render()},
 /* master warning/caution: jump straight to the site and system whose alarm has waited longest */
 apmaster:v=>{const hit=sites.filter(s=>siteMatch(ST.ff,s)).map(apSite).flatMap(o=>o.sy.filter(y=>y.un&&y.lv===v).map(y=>({o,y,t:Math.min(...y.al.filter(a=>!a.acked).map(a=>a.t))}))).sort((a,b)=>a.t-b.t)[0];
  if(!hit)return;Object.assign(ST.ap,{sid:hit.o.s.id,sys:hit.y.k,f:null});render();const el=$('#ap-open');if(el)el.scrollIntoView({block:'center',behavior:'smooth'})},
 mapwx:()=>{ST.mapWx=ST.mapWx===false;render()},
 'af-view':v=>setF(ST.af,'view',v),'af-sev':v=>setF(ST.af,'sev',ST.af.sev===v?'All':v),
 'alarm-csv':()=>{const L=alarmPool().L;download('rocc-alarms.csv',toCSV([['Severity','Alarm','Equipment','Site','Customer','State','Started','Acknowledged by','Note','MW loss','Site tag'],...L.map(a=>[a.sev,aname(a),a.eq,S(a.sid).name,S(a.sid).cust,a.state,dt(a.t),a.ackBy||'',a.note||'',a.loss||'',a.raw])]));toast(`${plural(L.length,'alarm')} exported (current filters).`)},
 ack:v=>{const a=alarms.find(x=>x.id===+v),s=S(a.sid);ask(`Acknowledge: ${aname(a)}`,`${s.name} · ${a.eq} · site tag ${a.raw}. ${aresp(a)}`,a.sev==='Critical'||a.sev==='High',n=>{a.acked=true;a.ackBy=USER();a.ackAt=now();a.note=n;log('Alarm',a.sid,`Acknowledged ${aname(a)} (${a.eq})${n?': '+n:''}`)})},
 shelve:v=>{const a=alarms.find(x=>x.id===+v);
   openDrawer(`Shelve: ${aname(a)}`,`<form id="shelfform"><p class="mut" style="margin:0 0 12px">${esc(S(a.sid).name)} · ${esc(a.eq)}. Shelved alarms leave the main list and the wall, then come back by themselves. Critical alarms cannot be shelved.</p><div class="fgrid">
     <label class="f">Shelve for<select id="sh-for"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="240">4 hours</option><option value="720">12 hours</option></select></label>
     <label class="f w">Reason (required)<textarea id="sh-why" placeholder="e.g. known nuisance alarm, WO-48190 open"></textarea></label></div><div class="msg" id="sh-msg" role="alert"></div></form>`,'Shelve',()=>{
     const why=$('#sh-why').value.trim(),m=+$('#sh-for').value;if(!why)return $('#sh-msg').innerHTML='<span class="red">Give a reason so the log shows why.</span>',false;
     a.shelf={until:now()+m*MIN,by:USER(),reason:why};log('Alarm',a.sid,`Shelved ${aname(a)} (${a.eq}) for ${m} min: ${why}`);toast('Alarm shelved.')})},
 unshelve:v=>{const a=alarms.find(x=>x.id===+v);a.shelf=null;log('Alarm',a.sid,`Unshelved ${aname(a)} (${a.eq})`);render()},
 wo:v=>{const a=v[0]==='a'?alarms.find(x=>x.id===+v.slice(1)):null,sid=a?a.sid:+v.slice(1);
   openDrawer('Create work order',woForm(sid,a),'Create in Salesforce',()=>{const eq=$('#wo-eq').value.trim(),desc=$('#wo-desc').value.trim();if(!eq||!desc){$('#wo-msg').innerHTML='<span class="red">Add the equipment and a description.</span>';return false}
     const w={no:'WO-'+(WON++),sid:+$('#wo-site').value,eq,pri:$('#wo-pri').value,status:'Open',desc,by:USER(),t:now()};workorders.unshift(w);if(a)a.wo=w.no;
     log('Work order',w.sid,`Created ${w.no} (${w.pri}) for ${eq}: ${desc}`);toast(`${w.no} created in Salesforce.`)})},
 tab:v=>{ST.siteTab=v;render()},
 hmi:v=>{const s=S(+v),r=s.rdp;
   const open=()=>{log('Note',s.id,`Opened site HMI (${s.hmi})`);toast(`In production this opens the ${s.hmi} HMI at ${s.ip} in a new window.`)};
   if(!r||r.users.some(x=>x.u===USER()))return open();
   if(r.users.length<r.max){r.users.push({u:USER(),t:now()});log('Access',s.id,`Started RDP session (${r.users.length} of ${r.max} in use)`);render();return open()}
   /* sessions full: say who gets bumped, and leave our name and reason with them */
   const old=r.users.slice().sort((a,b)=>a.t-b.t)[0];
   ask(`RDP sessions full at ${s.name}`,`Both sessions are in use: ${r.users.map(x=>`${x.u} (${dur(now()-x.t)})`).join(', ')}. Connecting ends ${old.u}'s session. They will see your name and reason.`,true,
     n=>{r.users.splice(r.users.indexOf(old),1);r.users.push({u:USER(),t:now()});log('Access',s.id,`Took the RDP session from ${old.u}: ${n}`);open()},'Why you need it, e.g. responding to a breaker trip')},
 rdpend:v=>{const s=S(+v);s.rdp.users=s.rdp.users.filter(x=>x.u!==USER());log('Access',s.id,'Ended RDP session');render()},
 'trend-csv':v=>{const s=S(+v),tr=trendData(s,ST.trH);download(`${s.name.replace(/\W+/g,'-')}-${TRH[ST.trH]}.csv`,toCSV([['Time','Active power (MW)','POI voltage (kV)','Schedule low (kV)','Schedule high (kV)'],...tr.map(p=>[new Date(p[0]).toISOString(),p[1].toFixed(2),p[2].toFixed(2),s.lo,s.hi])]));toast('Trend exported.')},
 tocall:v=>{const s=S(+v);
   openDrawer(`Log TO call · ${s.name}`,`<form id="toform"><p class="mut" style="margin:0 0 12px">POI ${s.poi.toFixed(1)} kV against schedule ${s.lo}–${s.hi} kV. An approval to stay outside the band only lasts as long as the TO says. When it runs out, the site is flagged again.</p><div class="fgrid">
     <label class="f">Who you spoke to<input id="to-who" required placeholder="Name at the ${esc(s.iso)} TO desk"></label>
     <label class="f">Outcome<select id="to-ok"><option value="1">Approved to stay outside the band</option><option value="0">Not approved, correct now</option></select></label>
     <label class="f">Approval good for<select id="to-for"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="120">2 hours</option><option value="240">4 hours</option></select></label>
     <label class="f w">Notes<textarea id="to-note" placeholder="What they said, any conditions"></textarea></label></div><div class="msg" id="to-msg" role="alert"></div></form>`,'Save call',()=>{
     const who=$('#to-who').value.trim(),ok=$('#to-ok').value==='1',mins=+$('#to-for').value,note=$('#to-note').value.trim();
     if(!who)return $('#to-msg').innerHTML='<span class="red">Add who you spoke to.</span>',false;
     s.to={who,ok,until:now()+(ok?mins:0)*MIN,t:now(),by:USER(),note};
     log('Voltage',s.id,`TO call with ${who}: ${ok?`approved to stay outside band for ${mins} min`:'not approved, correcting now'}${note?'. '+note:''}`);toast('TO call logged.')})},
 docsite:v=>{ST.df.sid=v;ST.df.cat='All';location.hash='docs'},
 oform:v=>{openDrawer('Request an outage',outageForm(+v||(ST.view==='site'?ST.sid:null)),'Submit request',()=>{
   const st=new Date($('#of-start').value).getTime(),en=new Date($('#of-end').value).getTime(),desc=$('#of-desc').value.trim(),by=$('#of-by').value.trim(),m=$('#of-msg');
   if(!by)return m.innerHTML='<span class="red">Add who is requesting the outage.</span>',false;
   if(!st||!en||!(en>st))return m.innerHTML='<span class="red">End must be after start.</span>',false;
   if(!desc)return m.innerHTML='<span class="red">Describe the scope of work.</span>',false;
   const o=addO({sid:+$('#of-site').value,eq:$('#of-eq').value,type:$('#of-type').value,start:st,end:en,mw:+$('#of-mw').value||0,status:'Pending',by,so:$('#of-so').value==='1',desc,chg:now()});
   const fd=$('#of-docs');if(fd&&fd.files.length){[...fd.files].forEach(f=>o.docs.push(fileDoc(f)));log('Outage',o.sid,`${plural(fd.files.length,'document')} attached with the request: ${[...fd.files].map(f=>f.name).join(', ')}`)}
   log('Outage',o.sid,`Outage requested by ${by}: ${o.eq}, ${dt(st)} to ${dt(en)}`);ST.wk=Math.round((weekStart(st)-weekStart(now()))/(7*DAY));
   toast($('#of-notify').checked?'Request sent. The regional manager and outages@mbs.com were notified.':'Request added as Pending.')});suggestMW()},
 wk:v=>{ST.wk=v==='0'?0:ST.wk+(+v);render()},
 olf:v=>{oListF=v;render()},
 osend:()=>{log('Outage',null,'Weekly outage email sent to outages@mbs.com');toast('Weekly outage email sent to outages@mbs.com.')},
 oapp:v=>{const o=outages.find(x=>x.id===+v);if(o.by===USER())return toast('You requested this outage. A different regional manager has to approve it.');o.status=o.start<=now()?'Active':'Approved';o.chg=now();log('Outage',o.sid,`Approved outage ${o.eq}, ${dt(o.start)} to ${dt(o.end)}`);render();toast('Approved. Calendar, wall and email updated.')},
 orej:v=>{const o=outages.find(x=>x.id===+v);ask('Reject outage request',`${S(o.sid).name} · ${o.eq}. The requester sees this reason.`,true,n=>{o.status='Rejected';o.chg=now();log('Outage',o.sid,`Rejected outage ${o.eq}: ${n}`)},'Reason for rejecting')},
 soform:()=>openDrawer('New switching order',soForm(),'Submit for approval',()=>{const eq=$('#sf-eq').value.trim(),pu=$('#sf-purpose').value.trim();if(!eq||!pu){$('#sf-msg').innerHTML='<span class="red">Add the equipment and purpose.</span>';return false}
   if(!$('#sf-gc').checked){$('#sf-msg').innerHTML='<span class="red">Complete the GoCanvas pre-switching checklist first.</span>';return false}
   const id=Math.max(...sorders.map(o=>o.id))+1,no='SO-'+(1197+id-3),t=SOTPL[$('#sf-tpl').value];
   sorders.unshift({id,no,sid:+$('#sf-site').value,eq,purpose:pu,status:'Pending approval',by:$('#sf-by').value,gc:true,appr:'',oid:+$('#sf-out').value||null,steps:t.steps.map(([a,b])=>stp(a,b))});
   ST.soSel=id;soHist(sorders[0],`Written from the ${t.l} template and sent for approval`);toast(`${no} sent to the regional manager.`)}),
 sosel:v=>{ST.soSel=+v;render()},
 sostart:v=>{const o=sorders.find(x=>x.id===+v);o.status='In progress';soHist(o,'Switching started');render()},
 sostep:v=>{const o=sorders.find(x=>x.id===+v),k=o.steps.findIndex(x=>!x.done),st=o.steps[k];st.done=true;st.by=USER();st.t=now();soLog(o);
   /* opening or closing a breaker in the order changes it in the plant (simulated), with the order as the reason */
   const s=S(o.sid),b=s.breakers.find(x=>x.id===st.dev);
   if(b&&/^(open|close)/i.test(st.txt)){b.closed=/^close/i.test(st.txt);b.since=now();s.units.forEach(u=>{if(b.f!=null&&u.f===b.f&&u.st!=='fault')u.st=b.closed?'run':'off'})}if(o.steps.every(x=>x.done)){o.status='Complete';soLog(o)}syncBreakers();render()},
 soapp:v=>{const o=sorders.find(x=>x.id===+v);if(o.by===USER())return toast('You wrote this order. A different regional manager has to approve it.');o.status='Approved';o.appr=USER();soHist(o,'Approved');render();toast(`${o.no} approved.`)},
 tdone:v=>{const i=items.find(x=>x.id===+v);ask('Resolve item',i.txt,true,n=>{i.done=true;log('Turnover',i.sid,`Resolved: ${i.txt} · ${n}`)},'How it was resolved')},
 signoff:()=>{const miss=items.filter(i=>!i.done&&i.pri==='High'&&!i.rev);if(miss.length){$('#so-msg').innerHTML=`<span class="red">${plural(miss.length,'High item')} not reviewed yet. Tick ${miss.length>1?'them':'it'} first.</span>`;return}log('Turnover',null,`Handoff accepted by ${USER()}. ${items.filter(i=>!i.done).length} open items carried over.`);
   /* the next incoming operator has to review everything again */
   items.forEach(i=>i.rev=false);lastHandoff={by:USER(),t:now()};render();toast('Handoff accepted and logged. Review ticks reset for the next handoff.')},
 sweepall:()=>{sites.forEach(s=>{if(s.breakers.every(b=>b.closed)&&!needHMI(s))sweepChk.add(s.id)});render()},
 sweep:()=>{if(sweepChk.size<sites.length)return;lastSweep=now();const hn=sites.filter(s=>needHMI(s)).length,ex=sites.flatMap(s=>s.breakers.filter(b=>!b.closed).map(b=>`${s.name} ${b.id}${b.trip?' tripped':' planned'}`));sweepChk.clear();
   log('Sweep',null,`Hourly substation sweep complete, ${sites.length} sites checked. ${plural(ex.length,'exception')}${ex.length?' ('+ex.join(', ')+')':''}. ${hn} checked directly in the HMI (no live data or no breaker tags).`);render();toast('Sweep logged.')},
 'log-csv':()=>{download('rocc-event-log.csv',toCSV([['Time','Who','Type','Site','Entry','Training'],...logRows().map(l=>[dt(l.t),l.user,l.cat,l.sid?S(l.sid).name:'Fleet',l.msg,l.train?'Yes':''])]));toast('Event log exported.')},
 rnew:()=>{RB={name:'',scope:'All',sev:'Medium',notify:'console',resp:'',conds:[{sig:'pct',op:'<',val:''}]};openDrawer('New alarm rule',rbBody(),'Save rule',saveRule)},
 redit:v=>{const r=rules.find(x=>x.id===+v);RB={...r,conds:r.conds.map(c=>({...c}))};openDrawer('Edit alarm rule',rbBody(),'Save rule',saveRule)},
 rdel:v=>{const r=rules.find(x=>x.id===+v);ask(`Delete rule "${r.name}"?`,'Its active alarms are cleared. This is logged.',false,n=>{rules.splice(rules.indexOf(r),1);activeA().filter(a=>a.rid===r.id).forEach(a=>{a.state='Cleared';a.clearedAt=now()});log('Rule',null,`Deleted alarm rule "${r.name}"${n?': '+n:''}`)})},
 rcadd:()=>{RB.conds.push({sig:'irr',op:'>',val:''});$('#drB').innerHTML=rbBody()},
 rcdel:v=>{RB.conds.splice(+v,1);$('#drB').innerHTML=rbBody()},
 'comp-csv':()=>{download('rocc-compliance-evidence.csv',toCSV([['Time','Who','Type','Site','Entry'],...logs.filter(l=>!l.train&&['Voltage','Alarm','Switching','Access','PRC-030'].includes(l.cat)).sort((a,b)=>a.t-b.t).map(l=>[dt(l.t),l.user,l.cat,l.sid?S(l.sid).name:'Fleet',l.msg])]));toast('Evidence exported from the event log.')},
 acp:v=>{ST.acPerson=v;render()},
 acset:v=>{const [sid,st]=v.split('|'),p=ST.acPerson,a=access[p][sid],s=S(+sid);
   if(st==='Active'){const miss=needs(s).filter(x=>!a.got.includes(x));if(miss.length)return toast(`Still missing from ${provider(s)}: ${miss.join(', ')}. Tick each part as it arrives.`)}
   if(st==='Waiting on provider'){a.ref='ACC-'+(REF++);a.got=[]}
   a.st=st;a.t=now();log('Access',+sid,`${p}: access ${st.toLowerCase()}${st==='Waiting on provider'?` (ref ${a.ref})`:''}`);render()},
 acgot:v=>{const [sid,x]=v.split('|'),a=access[ST.acPerson][sid];if(!a.got.includes(x))a.got.push(x);log('Access',+sid,`${ST.acPerson}: ${x} received from ${provider(S(+sid))}${a.ref?` (ref ${a.ref})`:''}`);render()},
 acchase:v=>{const s=S(+v);const a=access[ST.acPerson][s.id];a.chased=now();log('Access',s.id,`Chased ${provider(s)} for ${ST.acPerson}'s credentials (ref ${a.ref})`);toast(`Reminder sent to ${provider(s)} quoting ${a.ref}.`)},
 acreqall:()=>{const p=ST.acPerson;let n=0;sites.forEach(s=>{const a=access[p][s.id];if(a.st==='Not requested'){a.st='Waiting on provider';a.t=now();a.ref='ACC-'+(REF++);a.got=[];n++}});log('Access',null,`Requested access for ${p} at ${n} sites`);render();toast(`${n} requests sent to SCADA providers.`)},
 acrevoke:()=>{const p=ST.acPerson;ask(`Remove all access for ${p}?`,'Each provider is asked to remove the credentials. Confirm each one as they reply.',true,n=>{let k=0;sites.forEach(s=>{const a=access[p][s.id];if(a.st==='Active'){a.st='Revoke requested';a.t=now();k++}});log('Access',null,`Offboarding ${p}: removal requested at ${k} sites. ${n}`)},'Reason, e.g. last day Friday')},
 dcat:v=>setF(ST.df,'cat',v),
 tstart:v=>{startScenario(v);render();toast('Scenario started. Respond as you would on shift.')},
 tend:()=>{endScenario();render();toast('Training ended and reset.')},
 lab:v=>{LAB[v]=!LAB[v];if(v==='avrEn'&&!LAB.avrEn)LAB.mistakes.push('Disabled the AVR. That starts a new VAR-002 clock.');labLog(`${v} set to ${LAB[v]}`);render()},
 labsp:()=>{const v=+$('#lab-sp').value;if(!(v>=0&&v<=100))return toast('Setpoint must be between 0 and 100 MW.');LAB.sp=v;labLog(`setpoint sent: ${v} MW`);render()},
 labbk:v=>{const close=!LAB.bk[v];
   if(close&&v==='52-F2')return ask('Close 52-F2?','Only close after the crew lead has returned the clearance.',true,n=>{LAB.bk[v]=true;labLog(`closed ${v}: ${n}`)},'Who released the clearance');
   LAB.bk[v]=close;if(!close)LAB.mistakes.push(`Opened ${v} with no switching order${v==='52-M1'?'. The whole plant dropped offline':''}.`);labLog(`${close?'closed':'opened'} ${v}`);render()},
 labreset:()=>{LAB=LAB0();labLog('reset');render()},
 wscr:v=>{ST.wallScreen=+v;render()},
 wexp:v=>{v=+v;ST.wOpen.has(v)?ST.wOpen.delete(v):ST.wOpen.add(v);render()},
 fullscreen:()=>{const d=document.documentElement;document.fullscreenElement?document.exitFullscreen():d.requestFullscreen&&d.requestFullscreen().catch(()=>toast('Full screen is not allowed here.'))},
 horn:()=>{if(!ac){armHorn();return}
   if(unackCrit().length){toast('The horn stops by itself once every critical alarm is acknowledged.');return}
   if(ST.role!=='manager'){toast('Only a regional manager can switch the horn off.');return}
   ask('Switch the horn off?','The horn will not sound for new critical alarms until it is armed again.',true,n=>{disarmHorn();log('Note',null,'Horn switched off: '+n)},'Reason')},
 tagcell:v=>{const [sid,k]=v.split('|'),s=S(+sid),t=s.tags[k],l=KEYPTS.find(x=>x[0]===k)[1];
   if(t.st==='unverified')return ask(`Check ${l} at ${s.name}`,`${t.note||''} Compare the console value with the one-line diagram and the site HMI.`,true,n=>{s.tags[k]={st:'ok',at:now(),by:USER()};log('Data',s.id,`${l} tag checked against the one-line: ${n}`)},'What you compared, e.g. HMI shows 52-F2 closed, matches');
   if(t.rep)return toast(`Already reported to ${tagProv(s)} ${ago(now()-t.rep.t)}.`);
   ask(`Report ${l} tag at ${s.name}`,`${t.note||''} This goes to ${tagProv(s)} with the site and tag so they can fix the mapping.`,false,n=>{t.rep={t:now(),by:USER()};log('Data',s.id,`Reported ${t.st} ${l} tag to ${tagProv(s)}${n?': '+n:''}`);toast('Reported.')})},
 xmap:()=>openDrawer('Map a site tag to a standard alarm',`<form id="xmapform"><p class="mut" style="margin:0 0 12px">The ROCC keeps this map itself instead of paying the vendor to. Once mapped, the site's own tag raises the standard alarm with the standard response.</p><div class="fgrid">
   <label class="f w">Standard alarm<select id="xm-k">${Object.entries(STD).map(([k,d])=>`<option value="${k}">${esc(d.name)} (${d.sev})</option>`).join('')}</select></label>
   <label class="f">Site<select id="xm-s"><option value="">Any site</option>${sites.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
   <label class="f">Site's tag name<input id="xm-t" placeholder="e.g. FDR3 BRKR OPN"></label></div><div class="msg" id="xm-msg" role="alert"></div></form>`,'Add to map',()=>{
   const k=$('#xm-k').value,tag=$('#xm-t').value.trim(),sid=+$('#xm-s').value||null;if(!tag)return $('#xm-msg').innerHTML='<span class="red">Type the tag name as the site sends it.</span>',false;
   (XMAP[k]=XMAP[k]||[]).push({tag,sid,by:USER(),t:now()});log('Data',sid,`Mapped site tag "${tag}" to ${STD[k].name}`);toast('Added to the alarm map.')}),
 'ex-per':v=>setF(ST.ex,'per',v),
 'ex-csv':()=>{const L=exRows(),h=['Time','Site',...ST.ex.sig.map(k=>EXSIG.find(x=>x[0]===k)[1])];download(`rocc-export-${ST.ex.per}.csv`,toCSV([h,...L.map(r=>[new Date(r[0]).toISOString(),...r.slice(1)])]));log('Note',null,`Exported ${L.length} rows (${ST.ex.per})`);toast(`${L.length.toLocaleString()} rows exported.`)},
 'ex-daily':()=>{download(`rocc-daily-report-${new Date(now()).toISOString().slice(0,10)}.txt`,dailyReport(),'text/plain');toast('Daily report downloaded.')},
 proto:v=>toast(v)};
function saveRule(){const r=RB,m=$('#rb-msg');
  if(!r.name.trim())return m.innerHTML='<span class="red">Give the rule a name.</span>',false;
  if(r.conds.some(c=>c.val===''||Number.isNaN(+c.val)))return m.innerHTML='<span class="red">Every condition needs a number.</span>',false;
  r.conds.forEach(c=>c.val=+c.val);
  if(r.id){const o=rules.find(x=>x.id===r.id);Object.assign(o,r);activeA().filter(a=>a.rid===o.id).forEach(a=>a.sev=o.sev);log('Rule',null,`Edited alarm rule "${o.name}"`)}
  else{const n=addR({...r,by:USER(),created:now()});log('Rule',null,`Created alarm rule "${n.name}"`)}
  evalRules();toast('Rule saved. It runs on every update.')}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;const f=ACT[t.dataset.act];if(typeof f==='function'){e.preventDefault();f(t.dataset.v,t)}});
document.addEventListener('change',e=>{const t=e.target,k=t.dataset.chg;
  if(t.dataset.rb){RB[t.dataset.rb]=t.value;const p=$('#rb-prev');if(p)p.innerHTML=rbPreview();return}
  if(t.dataset.rc){RB.conds[+t.dataset.i][t.dataset.rc]=t.value;const p=$('#rb-prev');if(p)p.innerHTML=rbPreview();return}
  if(!k)return;
  const m=k.match(/^(ff|af)-(cust|iso)$/);if(m){ST[m[1]][m[2]]=t.value;render();return}
  if(k==='af-tags')return setF(ST.af,'tags',t.checked);
  if(k==='lf-cat')return setF(ST.lf,'cat',t.value);
  if(k==='lf-sid')return setF(ST.lf,'sid',t.value);
  if(k==='doc-site')return setF(ST.df,'sid',t.value);
  if(k==='site'){location.hash='site-'+t.value;return}
  if(k==='trev'){const i=items.find(x=>x.id===+t.dataset.v);i.rev=t.checked;log('Turnover',i.sid,`${t.checked?'Reviewed':'Un-reviewed'}: ${i.txt}`);render();return}
  if(k==='swchk'){t.checked?sweepChk.add(+t.dataset.v):sweepChk.delete(+t.dataset.v);render();return}
  if(k==='rtoggle'){const r=rules.find(x=>x.id===+t.dataset.v);r.on=t.checked;evalRules();log('Rule',null,`Alarm rule "${r.name}" switched ${r.on?'on':'off'}`);render();return}
  if(k==='of-site'){$('#of-eq').innerHTML=eqList(S(+t.value)).map(x=>`<option>${x}</option>`).join('');suggestMW();return}
  if(k==='of-eq'){suggestMW();return}
  if(k==='tag-bad')return setF(ST,'tagBad',t.checked);
  if(['pe-excl','pe-need','pe-ctype'].includes(t.id))return prcToggle();
  /* MBS-117: files attached to one outage stay with that outage only */
  if(k==='odoc'){const o=outages.find(x=>x.id===+t.dataset.v);[...t.files].forEach(f=>o.docs.push(fileDoc(f)));toast(`${plural(t.files.length,'document')} attached to ${S(o.sid).name} · ${o.eq}`);
    log('Outage',o.sid,`${plural(t.files.length,'document')} attached to ${o.eq} outage: ${[...t.files].map(f=>f.name).join(', ')}`);render();return}
  if(k==='ex-sc')return setF(ST.ex,'sc',t.value);
  if(k==='ex-sig'){const v=t.dataset.v;ST.ex.sig=t.checked?EXSIG.map(x=>x[0]).filter(x=>x===v||ST.ex.sig.includes(x)):ST.ex.sig.filter(x=>x!==v);render();return}
  if(k==='wo-site'){$('#wo-sfid').value=S(+t.value).sfid;return}});
document.addEventListener('input',e=>{const t=e.target;
  if(t.dataset.rb){RB[t.dataset.rb]=t.value;return}
  if(t.dataset.rc){RB.conds[+t.dataset.i][t.dataset.rc]=t.value;const p=$('#rb-prev');if(p)p.innerHTML=rbPreview();return}
  const k=t.dataset.inp;if(!k)return;
  if(k==='af-q')ST.af.q=t.value;if(k==='doc-q')ST.df.q=t.value;if(k==='lf-q')ST.lf.q=t.value;
  const pos=t.selectionStart;render();const n=$('#'+t.id);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='gForm')return;e.preventDefault();
  if(f.id==='addti'){const txt=$('#ti-txt').value.trim();if(!txt)return;addT({pri:$('#ti-pri').value,sid:+$('#ti-site').value||null,txt,due:now()+(+$('#ti-due').value)*HR});log('Turnover',+$('#ti-site').value||null,'Added item: '+txt);render()}
  if(f.id==='sitenote'){const txt=$('#sn-txt').value.trim();if(!txt)return;S(ST.sid).notes.unshift({txt,by:USER(),t:now()});log('Note',ST.sid,'Site guide note: '+txt);render();toast('Note added to the site guide.')}
  if(f.id==='addnote'){const txt=$('#note-txt').value.trim();if(!txt)return;log('Note',null,txt);render();toast('Logged.')}
  if(['oform','woform','soform','rform','toform','shelfform','xmapform','prcform','prctform','prcrform'].includes(f.id))$('#drOk').click()});
window.addEventListener('hashchange',route);

/* ---------- timers ---------- */
const LIVE=['fleet','alarms','voltage','wall','compliance','rules'];
setInterval(tick,1000);
setInterval(()=>{jitter();const a=document.activeElement,busy=a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.closest('main');
  if(!busy&&!document.querySelector('dialog[open]')&&(LIVE.includes(ST.view)||(ST.view==='site'&&ST.siteTab!=='trends')))render();else nav()},5000);
setInterval(beep,10000);

/* ---------- start ---------- */
jitter(true);
/* no start-up window: use the last person on this computer (change it with "Change" in the top bar) */
{const last=(store.get('recent')||[])[0];ST.user=last?.name||'Operator';ST.role=ROLE_L[last?.role]?last.role:'operator';
  log('Turnover',null,`${ST.user} opened the console as ${ROLE_L[ST.role]}`)}
/* browsers only allow sound after a click, so the horn arms on the first click anywhere */
document.addEventListener('pointerdown',()=>{if(!ac&&ST.role!=='pm')armHorn()},{once:true,capture:true});
route();
