/* ROCC Console · PRC-030-1 Unexpected Inverter-Based Resource Event Mitigation (MBS-104, MBS-105).
   Detection follows the "PPC power event detection" flowchart exactly. The event workflow follows PRC-030-1:
   R1 detect (and the listed exclusions), R2 analyse within 90 calendar days, R3 CAP or technical justification
   within 60 days of the analysis, R4 implement, update and notify the RC. */
'use strict';

/* ---------- detection (MBS-105) ---------- */
/* POM real power every 50 ms with a 10-sample filter, rolling 4 s window (~80 samples).
   ΔP = max(window max − present, present − window min).
   ΔP ≥ max(10% Pnom, 20 MW)                                 → PRC030-ΔP
   else P ≤ 0.5 MW and window max ≥ 10% of the ΔP limit       → PRC030 Complete Loss
   either one is skipped while the plant is tracking the PPC ramp setpoint.
   An event increments the event counter and raises PRC030 Triggered. */
const PRC={dt:50,filt:10,win:4000,lossMW:.5};
const prcLim=pnom=>Math.max(.1*pnom,20);
function prcDetect(raw,pnom){const lim=prcLim(pnom),n=PRC.win/PRC.dt,f=[],out=[];let hit=null;
  for(let i=0;i<raw.length;i++){const a=raw.slice(Math.max(0,i-PRC.filt+1),i+1);f.push(a.reduce((x,y)=>x+y.p,0)/a.length);
    const w=f.slice(Math.max(0,i-n+1),i+1),p=f[i],mx=Math.max(...w),mn=Math.min(...w),dp=Math.max(mx-p,p-mn);
    let k=null;if(!hit){if(dp>=lim)k='dp';else if(p<=PRC.lossMW&&mx>=.1*lim)k='loss';if(k&&raw[i].trk)k=null}
    const o={t:raw[i].t,p,mx,mn,dp,k};out.push(o);if(k)hit=o}
  return{lim,out,hit}}

/* 50 ms samples for a test, or to replay a recorded event: base power, a change of `step` MW starting at 4 s over `len` samples */
function prcGen(seed,base,step,len,trk){let sd=seed;const rr=()=>(sd=sd*16807%2147483647)/2147483647,N=200,at=80,t0=now()-N*PRC.dt;
  return Array.from({length:N},(_,i)=>{const f=Math.min(1,Math.max(0,(i-at)/len));return{t:t0+i*PRC.dt,p:Math.max(0,base-step*f+(rr()-.5)*Math.max(.05,base*.004)),trk:!!trk&&i>=at-5}})}
const PRCT={
 drop:{l:'Sudden drop above the limit',want:'dp',exp:'PRC030-ΔP'},
 loss:{l:'Complete loss at low output',want:'loss',exp:'PRC030 Complete Loss'},
 ramp:{l:'Same drop while tracking the PPC ramp setpoint',want:null,exp:'No alarm: the plant is following its setpoint'},
 small:{l:'Drop smaller than the limit',want:null,exp:'No alarm: below the limit'}};
function prcTestRaw(s,kind){const lim=prcLim(s.cap),seed=s.id*131+kind.length*7+Math.floor(now()/1000)%97;
  if(kind==='loss'){const b=Math.min(lim*.8,s.cap*.5);return prcGen(seed,b,b-.2,6,false)}
  const b=Math.min(s.cap*.95,Math.max(lim*2.2,Math.abs(s.mw)));
  return kind==='small'?prcGen(seed,b,lim*.6,10,false):kind==='ramp'?prcGen(seed,b,lim*1.3,40,true):prcGen(seed,b,lim*1.3,10,false)}

/* ---------- data resolution per site (MBS-104) ---------- */
/* Nothing here is confirmed yet: values are samples taken from each site's data path until someone records the real resolution. */
const PRES=['50 ms','100 ms','1 s','4 s','1 min','5 min','15 min','Unknown'];
const PSRC=['PPC / plant controller historian','Ignition historian','Site SCADA (Fractal)','Bazefield','Other'];
sites.forEach(s=>{s.res=s.src==='Bazefield'?{v:'1 min',src:'Bazefield',st:'Sample'}:{v:'1 s',src:s.hmi==='Fractal'?'Site SCADA (Fractal)':'Ignition historian',st:'Sample'};s.prcN=0;s.prcT=0});
const prcHasData=s=>['50 ms','100 ms','1 s'].includes(s.res.v);

/* ---------- events and the R1–R4 workflow ---------- */
const EXCL=['To review','Not excluded: reportable',
 'Excluded: change in irradiance or wind (intermittent energy source)',
 'Excluded: dispatch, ramping, planned outage or planned testing',
 'Excluded: transmission or collection system loss that disconnects the plant by configuration',
 'Excluded: Protection System Misoperation being analysed under PRC-004'];
let PEID=1;const prcEvents=[];
/* the event is detected the moment ΔP first crosses the limit; its size is the largest ΔP in the 4 s window that follows */
function prcRecord(s,res,o={}){const h=res.hit,j=res.out.indexOf(h),pk=res.out.slice(j,j+PRC.win/PRC.dt).reduce((a,x)=>x.dp>a.dp?x:a,h);
  const e={id:PEID++,sid:s.id,t:o.t||now(),kind:h.k,dp:pk.dp,lim:res.lim,pnom:s.cap,before:pk.mx-pk.p>=pk.p-pk.mn?pk.mx:pk.mn,after:pk.p,
   test:!!o.test,excl:'To review',hint:o.hint||'',an:{},cap:{},trace:res.out.map(x=>[x.t,x.p]),hitT:h.t};
  prcEvents.unshift(e);if(e.test)s.prcT++;else s.prcN++;
  const nm=e.kind==='dp'?'PRC030-ΔP':'PRC030 Complete Loss',ag=(now()-e.t)/MIN;
  addA(s.id,e.kind==='dp'?'PRC030_DP':'PRC030_LOSS',`ΔP ${e.dp.toFixed(1)} MW`,ag,{prc:e.id,test:e.test,loss:e.kind==='loss'?e.before:0});
  addA(s.id,'PRC030_TRIG',`Event ${e.id}`,ag,{prc:e.id,test:e.test});
  if(!o.quiet)log('PRC-030',s.id,`${e.test?'Test event':'Event'} ${e.id} detected: ${nm}, ΔP ${e.dp.toFixed(1)} MW against a ${e.lim.toFixed(1)} MW limit${e.test?'. Test only, no deadlines':'. Exclusion review and the 90-day analysis clock started'}`);
  return e}
const dleft=t=>{const d=Math.ceil((t-now())/DAY);return d>=0?`${plural(d,'day')} left`:`${plural(-d,'day')} late`};
function prcState(e){if(e.test)return{k:'test',txt:'Test event · no deadlines'};
  if(e.excl==='To review')return{k:'due',txt:'Review exclusions (R1)',due:e.t+90*DAY};
  if(e.excl!==EXCL[1])return{k:'ok',txt:'Closed · excluded'};
  const an=e.an;if(!an.done)return{k:e.t+90*DAY<now()?'risk':'due',txt:'Analysis due (R2)',due:e.t+90*DAY};
  if(an.need!=='Yes')return{k:'ok',txt:'Closed · no corrective action needed'};
  const c=e.cap,d2=an.done+60*DAY;if(!c.sent)return{k:d2<now()?'risk':'due',txt:'CAP or technical justification due (R3)',due:d2};
  if(c.type!=='Corrective Action Plan (CAP)')return{k:'ok',txt:'Closed · technical justification sent'};
  if(c.st!=='Complete')return{k:'due',txt:`CAP ${(c.st||'in progress').toLowerCase()} (R4)`};
  return{k:c.rcDone?'ok':'due',txt:c.rcDone?'Closed · CAP complete, RC notified':'CAP complete · notify the RC (R4.3)'}}
const prcOpen=()=>prcEvents.filter(e=>!e.test&&['due','risk'].includes(prcState(e).k));

/* the Jones City 1 feeder trip at 13:33 was a real-size change, so it is on the list for review */
{const s=N('Jones City 1'),b=s.breakers.find(x=>x.trip);if(b){const p1=s.mwT,p0=p1/.7,r=prcDetect(prcGen(s.id*17,p0,p0-p1,8,false),s.cap);
  if(r.hit)prcRecord(s,r,{t:b.since,quiet:true,hint:`${b.id} tripped at the same moment. A collection system loss that disconnects inverters by configuration is excluded under R1, but confirm the cause from the relay record before excluding.`})}}

/* ---------- small chart of the 10 s around the event, with the 4 s window shaded ---------- */
function prcChart(e,W=640,H=170){const tr=e.trace,T0=tr[0][0],T1=tr[tr.length-1][0],l=44,r=20,t=10,b=22,mx=Math.max(...tr.map(p=>p[1]))*1.12||1;
  const X=tt=>l+(tt-T0)/(T1-T0)*(W-l-r),Y=v=>t+(H-t-b)-v/mx*(H-t-b);let g='';
  g+=`<rect x="${X(e.hitT-PRC.win)}" y="${t}" width="${X(e.hitT)-X(e.hitT-PRC.win)}" height="${H-t-b}" fill="var(--orangebg)"/><text x="${X(e.hitT-PRC.win)+4}" y="${t+12}">4 s window</text>`;
  for(let s=0;s<=10;s+=2){const x=X(T0+s*1000);g+=`<line x1="${x}" y1="${t}" x2="${x}" y2="${H-b}" stroke="var(--line)"/><text x="${x}" y="${H-6}" text-anchor="middle">${s} s</text>`}
  [0,mx/2,mx/1.12].forEach(v=>{g+=`<text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${v.toFixed(0)}</text>`});
  g+=`<path d="${tr.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')}" fill="none" stroke="var(--blue)" stroke-width="2"/>`;
  const hv=(tr.find(p=>p[0]>=e.hitT)||tr[tr.length-1])[1];
  g+=`<circle cx="${X(e.hitT)}" cy="${Y(hv)}" r="5" fill="var(--red)"/><text x="${Math.min(X(e.hitT)+8,W-120)}" y="${Y(hv)-8}" style="fill:var(--red);font-weight:700">${e.kind==='dp'?'PRC030-ΔP':'Complete loss'}</text>`;
  return`<svg class="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Real power in the 10 seconds around the event">${g}<text x="${l+4}" y="${H-b-6}">MW</text></svg>`}

/* ---------- page ---------- */
const PCH={ok:'ok',due:'warn',risk:'bad',test:'info'};
V.prc=()=>{const open=prcOpen(),late=open.filter(e=>prcState(e).k==='risk'),has=sites.filter(prcHasData),conf=sites.filter(s=>s.res.st==='Confirmed');
  const flow=[['POM real power every 50 ms','10-sample filter'],['Rolling 4 s window','about 80 samples'],['ΔP = max(window max − present, present − window min)',''],
    ['ΔP ≥ max(10% Pnom, 20 MW)?','yes → PRC030-ΔP','red'],['Otherwise: complete loss?','P ≤ 0.5 MW and window max ≥ 10% of the ΔP limit → PRC030 Complete Loss','red'],['Tracking the PPC ramp setpoint?','yes → no alarm'],['Event counter +1','alarm PRC030 Triggered','red']];
  return`${pageHead('PRC-030 power change events',[open.length?bad(1,`${plural(open.length,'event')} need${open.length===1?'s':''} action`):'<b>No events need action</b>',late.length?bad(1,`${late.length} past a deadline`):'',`rule runs at ${has.length} of ${sites.length} sites`,`data resolution confirmed at ${conf.length} of ${sites.length}`],
   `<button class="btn pri" data-act="prctest">Run a test event</button><button class="btn" data-act="prc-csv">Export data check (CSV)</button>`,'',
   {sub:'PRC-030-1 R1: find any complete loss of output, or any change in real power of at least 20 MW and at least 10% of the plant’s gross nameplate rating within 4 seconds. R2: analyse within 90 calendar days. R3: a corrective action plan or technical justification within 60 days after that.'})}
  <div class="panel" style="margin-bottom:20px"><h2>How the rule works</h2><div class="pflow">${flow.map(([a,b,c],i)=>`${i?'<span class="par" aria-hidden="true">→</span>':''}<div class="pf ${c||''}"><b>${esc(a)}</b>${b?`<span>${esc(b)}</span>`:''}</div>`).join('')}</div>
   <p class="note">From the PPC power event detection flowchart (Pnom = nominal power; red items are provisioned in the HMI). The console runs the same logic on each site’s power data and raises the same three alarms.</p></div>
  <h2 class="sec">Events <span class="n ${open.length?'':'gray'}">${prcEvents.filter(e=>!e.test).length}</span>${prcEvents.some(e=>e.test)?` <span class="chip info">${plural(prcEvents.filter(e=>e.test).length,'test')}</span>`:''}</h2>
  <div class="panel scroll" style="padding:4px 8px;margin-bottom:24px"><table class="tbl"><thead><tr><th>#</th><th>Site</th><th>Detected</th><th>Alarm</th><th>ΔP / limit</th><th>Status</th><th>Next deadline</th><th></th></tr></thead><tbody>
  ${prcEvents.map(e=>{const s=S(e.sid),st=prcState(e);return`<tr class="${st.k==='risk'?'hl':''}"><td class="num">${e.id}</td><td><a href="#site-${s.id}">${esc(s.name)}</a></td><td class="num">${dt(e.t)}</td>
   <td>${e.kind==='dp'?'PRC030-ΔP':'PRC030 Complete Loss'}${e.test?' <span class="chip info">Test</span>':''}</td><td class="num">${e.dp.toFixed(1)} / ${e.lim.toFixed(1)} MW</td>
   <td><span class="chip ${PCH[st.k]}">${esc(st.txt)}</span></td><td class="num ${st.k==='risk'?'red':''}">${st.due?`${dleft(st.due)} <span class="mut">· ${dshort(st.due)}</span>`:'–'}</td>
   <td><button class="btn sm ${st.k==='due'||st.k==='risk'?'pri':''}" data-act="prcev" data-v="${e.id}">${st.k==='due'||st.k==='risk'?'Work on it':'Open'}</button></td></tr>`}).join('')||'<tr><td colspan="8" class="mut">No events yet. Run a test event to see the rule work.</td></tr>'}</tbody></table></div>
  <div class="sechd"><h2 class="sec">Power data resolution by site</h2><span class="chip ${conf.length===sites.length?'ok':'warn'}">${conf.length} of ${sites.length} confirmed</span></div>
  <p class="sub" style="margin:-8px 0 12px">The rule needs second-by-second data or faster (the flowchart samples every 50 ms). Values marked “Sample” come from each site’s data path and still have to be confirmed with the site or its SCADA provider.</p>
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Site</th><th>Type</th><th>Pnom (MWac)</th><th>ΔP limit</th><th>Applies</th><th>Power data</th><th>Source</th><th>Status</th><th>Rule runs</th><th>Events</th><th></th></tr></thead><tbody>
  ${sites.map(s=>{const r=s.res,ok=prcHasData(s);return`<tr><td><a href="#site-${s.id}">${esc(s.name)}</a></td><td>${s.type}</td><td class="num">${Math.round(s.cap)}${s.capEst?' <span class="chip warn" title="Gross nameplate rating not on the cheatsheet. M1 needs the real rating.">estimate</span>':''}</td>
   <td class="num">${prcLim(s.cap).toFixed(1)} MW</td><td title="${s.kv} kV interconnection, ${Math.round(s.cap)} MW: an IBR of 20 MVA or more at 60 kV or above (4.2)">Yes</td>
   <td class="num"><b>${esc(r.v)}</b></td><td class="mut">${esc(r.src)}</td>
   <td>${r.st==='Confirmed'?`<span class="chip ok" title="${esc(r.note||'')}">Confirmed</span> <span class="mut" style="font-size:12px">${esc(r.by)} · ${dshort(r.t)}</span>`:'<span class="chip warn">Sample · to confirm</span>'}</td>
   <td>${ok?'<span class="chip ok">Yes</span>':'<span class="chip bad" title="Too slow for a 4-second window">No, too slow</span>'}</td><td class="num">${s.prcN}${s.prcT?` <span class="mut">+${s.prcT} test</span>`:''}</td>
   <td><button class="btn sm" data-act="prcres" data-v="${s.id}">${r.st==='Confirmed'?'Edit':'Confirm'}</button></td></tr>`}).join('')}</tbody></table></div>
  <p class="note">Sites that are too slow need faster data before the rule can run there. Until then the developer still has to be asked about events at those sites.</p>`};

/* ---------- drawers ---------- */
function prcEvForm(e){const s=S(e.sid),an=e.an,c=e.cap,ta=(id,l,v,ph)=>`<label class="f w">${l}<textarea id="${id}" placeholder="${esc(ph||'')}">${esc(v||'')}</textarea></label>`;
  const sel=(id,opts,v)=>`<select id="${id}">${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
  return`<form id="prcform"><dl class="dl" style="margin-bottom:10px"><dt>Site</dt><dd>${esc(s.name)} · ${esc(s.cust)}</dd><dt>Detected</dt><dd>${dt(e.t)}${e.test?' <span class="chip info">Test event</span>':''}</dd>
   <dt>Alarm</dt><dd>${e.kind==='dp'?'PRC030-ΔP':'PRC030 Complete Loss'} · PRC030 Triggered</dd><dt>Change</dt><dd><b>${e.dp.toFixed(1)} MW</b> in 4 s against a limit of ${e.lim.toFixed(1)} MW (max of 10% × ${Math.round(e.pnom)} MW and 20 MW)</dd>
   <dt>Power</dt><dd>${e.before.toFixed(1)} → ${e.after.toFixed(1)} MW</dd></dl>${prcChart(e)}
   ${e.test?'<p class="note">Test event: it proves the rule works and has no compliance deadlines.</p></form>':`
   <h3 class="ph3">R1 · Exclusions</h3>${e.hint?`<p class="note" style="margin:0 0 8px">${esc(e.hint)}</p>`:''}<label class="f w">Decision${sel('pe-excl',EXCL,e.excl)}</label>
   <div id="pe-r2"><h3 class="ph3">R2 · Analysis <span class="mut">· due ${dshort(e.t+90*DAY)} (${dleft(e.t+90*DAY)})</span></h3>
    ${ta('pe-rc','2.1.1 Root cause of the change in real power',an.rc,'What caused it')}${ta('pe-rt','2.1.2 Ride-through performance, including reactive power response',an.rt,'How the plant rode through, MVAr response')}
    <label class="f w">2.1.3 Performance issues found, and are corrective actions needed?${sel('pe-need',['Not decided','No','Yes'],an.need||'Not decided')}</label>${ta('pe-perf','Performance issues',an.perf,'Issues found, or none')}
    ${ta('pe-app','2.1.4 Does the root cause apply to our other IBR facilities?',an.app,'Which sites, or none')}
    <label class="chk"><input type="checkbox" id="pe-done" ${an.done?'checked':''}>Analysis complete${an.done?` · ${dshort(an.done)} by ${esc(an.by)}`:''}</label>
    <p class="mut" style="font-size:13px;margin:6px 0 0">2.2: send the analysis to the RC, BA or TO if they ask for it.</p></div>
   <div id="pe-r3"><h3 class="ph3">R3 · Corrective action plan or technical justification ${an.done?`<span class="mut">· due ${dshort(an.done+60*DAY)} (${dleft(an.done+60*DAY)})</span>`:''}</h3>
    <label class="f w">What will be filed${sel('pe-ctype',['Corrective Action Plan (CAP)','Technical justification'],c.type||'Corrective Action Plan (CAP)')}</label>
    <div class="chks">${['RC','BA','TO'].map(k=>`<label class="chk"><input type="checkbox" id="pe-to-${k}" ${c.to&&c.to[k]?'checked':''}>Sent to the ${{RC:'Reliability Coordinator',BA:'Balancing Authority',TO:'Transmission Operator'}[k]}</label>`).join('')}</div>
    ${c.sent?`<p class="mut" style="font-size:13px;margin:6px 0 0">Sent to all three ${dshort(c.sent)}</p>`:''}</div>
   <div id="pe-r4"><h3 class="ph3">R4 · Carry out the CAP</h3><label class="f w">CAP status${sel('pe-cst',['In progress','Updated','Complete'],c.st||'In progress')}</label>
    <label class="chk"><input type="checkbox" id="pe-rc4" ${c.rcDone?'checked':''}>Reliability Coordinator notified of changes and completion (4.3)</label></div></form>`}`}
function prcToggle(){const ex=$('#pe-excl');if(!ex)return;const rep=ex.value===EXCL[1],need=$('#pe-need').value==='Yes',cap=$('#pe-ctype').value==='Corrective Action Plan (CAP)';
  $('#pe-r2').hidden=!rep;$('#pe-r3').hidden=!rep||!need;$('#pe-r4').hidden=!rep||!need||!cap}
function prcSave(e){if(e.test)return true;const s=S(e.sid),v=id=>$('#'+id).value.trim(),was=prcState(e).txt;
  const ex=$('#pe-excl').value;if(ex!==e.excl){e.excl=ex;log('PRC-030',s.id,`Event ${e.id}: ${ex}`)}
  if(ex===EXCL[1]){const an=e.an;Object.assign(an,{rc:v('pe-rc'),rt:v('pe-rt'),need:$('#pe-need').value,perf:v('pe-perf'),app:v('pe-app')});
    if($('#pe-done').checked&&!an.done){if(!an.rc||!an.rt||an.need==='Not decided'||!an.app){toast('Fill in 2.1.1 to 2.1.4 and decide on corrective action before marking the analysis complete.');return false}
      an.done=now();an.by=USER();log('PRC-030',s.id,`Event ${e.id}: R2 analysis complete. Root cause: ${an.rc}. Corrective action needed: ${an.need}`)}
    if(!$('#pe-done').checked&&an.done){an.done=null;log('PRC-030',s.id,`Event ${e.id}: analysis reopened`)}
    if(an.need==='Yes'&&an.done){const c=e.cap;c.type=$('#pe-ctype').value;c.to={RC:$('#pe-to-RC').checked,BA:$('#pe-to-BA').checked,TO:$('#pe-to-TO').checked};
      if(c.to.RC&&c.to.BA&&c.to.TO&&!c.sent){c.sent=now();log('PRC-030',s.id,`Event ${e.id}: ${c.type} sent to the RC, BA and TO (R3)`)}
      if(c.type==='Corrective Action Plan (CAP)'){const st=$('#pe-cst').value;if(st!==(c.st||'In progress')){c.st=st;log('PRC-030',s.id,`Event ${e.id}: CAP ${st.toLowerCase()} (R4)`)}else c.st=st;
        if($('#pe-rc4').checked&&!c.rcDone){c.rcDone=now();log('PRC-030',s.id,`Event ${e.id}: RC notified (R4.3)`)}}}}
  const now2=prcState(e).txt;if(now2!==was)toast(`Event ${e.id}: ${now2}`);return true}
function prcTestForm(){const L=sites.filter(prcHasData);
  return`<form id="prctform"><p class="mut" style="margin:0 0 12px">Feeds 10 seconds of 50 ms power data through the rule and shows what it decides. A detected test is recorded as a test event with its alarms, and has no compliance deadlines.</p>
   <div class="fgrid"><label class="f">Site<select id="pt-site">${L.map(s=>`<option value="${s.id}">${esc(s.name)} · limit ${prcLim(s.cap).toFixed(1)} MW</option>`).join('')}</select></label>
   <label class="f">Test<select id="pt-kind">${Object.entries(PRCT).map(([k,x])=>`<option value="${k}">${esc(x.l)}</option>`).join('')}</select></label></div>
   <div id="prc-res" class="prcres"></div></form>`}
function prcRunTest(){const s=S(+$('#pt-site').value),k=$('#pt-kind').value,t=PRCT[k],res=prcDetect(prcTestRaw(s,k),s.cap),got=res.hit?res.hit.k:null,pass=got===t.want;
  let e=null;if(res.hit)e=prcRecord(s,res,{test:true});
  const view=e||{trace:res.out.map(x=>[x.t,x.p]),hitT:res.out[res.out.length-1].t,after:res.out[res.out.length-1].p,kind:'none'};
  $('#prc-res').innerHTML=`<div class="pverdict ${pass?'ok':'bad'}"><b>${pass?'Pass':'Check'}</b> · expected: ${esc(t.exp)} · rule decided: ${got==='dp'?'PRC030-ΔP':got==='loss'?'PRC030 Complete Loss':'no alarm'}</div>
   <dl class="dl"><dt>Largest ΔP in any 4 s window</dt><dd>${Math.max(...res.out.map(x=>x.dp)).toFixed(1)} MW (limit ${res.lim.toFixed(1)} MW)</dd><dt>Lowest power</dt><dd>${Math.min(...res.out.map(x=>x.p)).toFixed(2)} MW</dd>
   ${e?`<dt>Recorded</dt><dd>Test event ${e.id} · alarms ${e.kind==='dp'?'PRC030-ΔP':'PRC030 Complete Loss'} and PRC030 Triggered raised</dd>`:''}</dl>${res.hit?prcChart(view):prcChart({...view,kind:'dp'}).replace(/<circle[^>]*\/><text[^>]*>[^<]*<\/text>/,'')}`;
  render();return false}
function prcResForm(s){const r=s.res;
  return`<form id="prcrform"><p class="mut" style="margin:0 0 12px">Record the real resolution of ${esc(s.name)}’s real power data at the POM, after checking with the site or its SCADA provider.</p><div class="fgrid">
   <label class="f">Power data resolution<select id="pr-v">${PRES.map(x=>`<option ${x===r.v?'selected':''}>${x}</option>`).join('')}</select></label>
   <label class="f">Where it comes from<select id="pr-src">${PSRC.map(x=>`<option ${x===r.src?'selected':''}>${x}</option>`).join('')}</select></label>
   <label class="f w">Confirmed with<input id="pr-who" value="${esc(r.with||'')}" placeholder="Person and company, e.g. site SCADA engineer"></label>
   <label class="f w">Notes<textarea id="pr-note" placeholder="Gaps, plans to get faster data">${esc(r.note||'')}</textarea></label></div><div class="msg" id="pr-msg" role="alert"></div></form>`}
