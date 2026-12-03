/* ROCC Console · app state and derived status (no DOM). */
'use strict';

/* ---------- UI state ---------- */
const ST={
  user:'',role:'operator',           // set at shift start
  view:'fleet',sid:DEF,siteTab:'overview',
  fleetMode:'panel',trH:24,ap:{sid:null,sys:null,f:null},wOpen:new Set(),tagBad:false,
  ex:{sc:'All',per:'24h',sig:['mw','kv']},
  ff:{type:'All',iso:'All',cust:'All'},
  af:{view:'active',sev:'All',tags:false,q:'',type:'All',iso:'All',cust:'All'},
  lf:{cat:'All',sid:'All',q:''},
  df:{cat:'All',sid:'All',q:''},
  wk:0,                               // outage calendar week offset
  soSel:1,acPerson:'S. Patel',
  wallScreen:0,                       // 0 = all four, 1..4 = one screen per TV
  training:null};                     // {k, sid, undo, started}
const USER=()=>ST.user||'Operator';
const ROLE_L={operator:'Operator',manager:'Regional manager',pm:'Plant manager'};
const log=(cat,sid,msg)=>logs.push({t:now(),user:USER(),cat,sid,msg,train:!!ST.training});
/* MBS-120: a switching order writes exactly ONE event-log entry, once, when its last step is done, however many breakers it covers.
   Progress step by step lives on the order itself (who and when per step), so the event log never has to be edited. */
const soHist=(o,what)=>(o.hist=o.hist||[]).push({t:now(),user:USER(),what});
function soLog(o){if(o.logged||o.steps.some(x=>!x.done))return;o.logged=true;
  const ts=o.steps.map(x=>x.t).filter(Boolean),who=[...new Set(o.steps.map(x=>x.by).filter(Boolean))];
  const ops=o.steps.filter(x=>/^(open|close)\b/i.test(x.txt)&&/^52-/.test(x.dev||'')).map(x=>`${x.dev} ${/^open/i.test(x.txt)?'opened':'closed'}${x.t?' '+hm(x.t):''}`);
  log('Switching',o.sid,`${o.no} complete · written by ${o.by}${o.appr?', approved by '+o.appr:''} · ${o.steps.length} steps${ts.length?(hm(Math.min(...ts))===hm(Math.max(...ts))?` at ${hm(Math.min(...ts))}`:`, ${hm(Math.min(...ts))}–${hm(Math.max(...ts))}`):''}${who.length?' by '+who.join(', '):''} · ${ops.length?'breakers: '+ops.join(', '):'no breaker operations'}`)}

/* ---------- live simulation ---------- */
const oob=s=>s.poi<s.lo||s.poi>s.hi;
const bpdev=s=>s.udsp==null?0:Math.abs(s.udsp-s.mw)/Math.max(1,Math.abs(s.udsp))*100;
function jitter(first){
  const t=now();
  sites.forEach(s=>{if(!s.comms&&!first)return;
    s.mw=s.mwT+(R()-.5)*s.cap*.012;s.mvar=s.cap*.06+(R()-.5)*s.cap*.02;s.poi=s.poiT+(R()-.5)*s.dev*.12;
    /* noise that pulls back toward each site's normal level, so values never wander off */
    if(s.irr!=null)s.irr=Math.max(0,Math.round(s.irr+(s.irr0-s.irr)*.15+(R()-.5)*14));
    s.mpt.oil=+(s.mpt.oil+(s.mpt.oil0-s.mpt.oil)*.15+(R()-.5)*1.2).toFixed(1);
    s.bus=+(34.5*s.poi/s.kv*(1+(R()-.5)*.004)).toFixed(2);
    s.breakers.forEach(b=>{b.kv=b.closed&&b.f!=null?+(s.bus*(1-.003*(b.f+1))).toFixed(2):null});
    if(s.comms)s.upd=t-s.lag});
  syncBreakers();nercCheck();evalRules();outageClock()}
/* approved outages go active when they start, active ones complete when they end */
function outageClock(){const n=now();outages.forEach(o=>{
  if(o.status==='Approved'&&o.start<=n){o.status='Active';o.chg=n;logs.push({t:n,user:'System',cat:'Outage',sid:o.sid,msg:`Outage started: ${o.eq}`})}
  if(o.status==='Active'&&o.end<=n){o.status='Complete';o.chg=n;logs.push({t:n,user:'System',cat:'Outage',sid:o.sid,msg:`Outage ended: ${o.eq}`})}})}

/* why is a breaker open? Planned only if an in-progress switching order opened it or an active outage covers it.
   Anything else is treated as an unplanned trip, whatever the SCADA trip flag says. */
function brkCause(s,b){
  /* latest signed-off open/close step on this breaker across the site's switching orders */
  let last=null;sorders.filter(o=>o.sid===s.id&&['In progress','Complete'].includes(o.status)).forEach(o=>o.steps.forEach((x,k)=>{
    if(x.done&&x.dev===b.id&&/^(open|close)/i.test(x.txt)&&(!last||x.t>last.x.t))last={o,x,k}}));
  if(last&&/^open/i.test(last.x.txt))return`Opened by ${last.x.by} at ${hm(last.x.t)}, ${last.o.no} step ${last.k+1}`;
  const o=outages.find(x=>x.sid===s.id&&x.status==='Active'&&x.eq.startsWith(b.id));
  return o?`Covered by ${o.type.toLowerCase()} outage requested by ${o.by}`:null}
function syncBreakers(){sites.forEach(s=>s.breakers.forEach(b=>{
  if(b.closed){b.trip=false;b.planned=false;b.why='';
    activeA().filter(a=>a.sid===s.id&&a.k==='BKR_OPEN'&&a.eq===b.id).forEach(a=>{a.state='Cleared';a.clearedAt=now()});return}
  const c=brkCause(s,b);b.planned=!!c;b.trip=!c;b.why=c||'No switching order or outage covers it. Find out who opened it.';
  if(b.trip&&!activeA().some(a=>a.sid===s.id&&a.k==='BKR_OPEN'&&a.eq===b.id))addA(s.id,'BKR_OPEN',b.id,0,{t:b.since||now(),train:!!ST.training})}))}

/* when a 30-minute VAR-002 clock runs out, raise a critical alarm (which sounds the horn) until AVR is restored */
function nercCheck(){const n=now(),late=nercClocks().filter(c=>c.t<=n);
  late.forEach(c=>{if(!activeA().some(a=>a.k==='NERC_LATE'&&a.sid===c.s.id&&a.eq===c.txt))
    addA(c.s.id,'NERC_LATE',c.txt,0,{t:c.t,raw:'ROCC 30-minute timer',train:!!(ST.training&&ST.training.sid===c.s.id)})});
  activeA().filter(a=>a.k==='NERC_LATE'&&!late.some(c=>c.s.id===a.sid&&c.txt===a.eq)).forEach(a=>{a.state='Cleared';a.clearedAt=n})}
/* transmission operator approval to run outside the voltage band is only good for the window they gave */
const toOk=s=>!!(s.to&&s.to.ok&&s.to.until>now());
function toTxt(s){const o=s.to;if(!o)return'<span class="red">No TO call logged</span>';
  if(!o.ok)return`<span class="red">TO said correct now</span> <span class="mut">(${esc(o.who)}, ${hm(o.t)})</span>`;
  return o.until>now()?`<span class="grn">TO approved</span> <span class="mut">by ${esc(o.who)}, ${due(o.until,'expires in {d}','expired {d} ago')}</span>`:`<span class="red">TO approval expired ${hm(o.until)}, call again</span>`}

/* data freshness: how old is the newest value we have for this site */
function fresh(s){const age=now()-s.upd;
  if(!s.comms)return{k:'stale',txt:`No data · last ${ago(age)}`,age};
  if(age>2*MIN)return{k:'delayed',txt:`Delayed ${Math.round(age/MIN)}m · via ${s.src}`,age};
  return{k:'live',txt:'Live',age}}
const freshTag=(s,short)=>{const f=fresh(s),t=short?f.txt.split(' · ')[0]:f.txt;return`<span class="fresh ${f.k}" title="${esc(f.txt)}. Data path: ${esc(s.src)}${s.lag?' (polled, up to 15 min behind)':' (streaming)'}">${esc(t)}</span>`};

/* ---------- alarms ---------- */
const activeA=()=>alarms.filter(a=>a.state==='Active');
/* noise control: an operator can shelve an acknowledged, non-critical alarm for a set time,
   and follow-on alarms are suppressed automatically while the site has no comms or the equipment is on an outage */
const shelved=a=>!!(a.shelf&&a.shelf.until>now());
function suppressed(a){if(a.sev==='Critical'||a.k==='COMMS')return'';const s=S(a.sid);
  if(!s.comms)return'Site comms lost, so this alarm may be stale';
  const o=outages.find(o=>o.sid===a.sid&&o.status==='Active'&&(o.eq==='Whole site'||o.eq.split(' ')[0]===a.eq));
  return o?`Equipment is on a ${o.type.toLowerCase()} outage`:''}
const quiet=a=>shelved(a)||!!suppressed(a);
/* the same alarm raised 3+ times in an hour is chattering and needs a fix, not more acknowledgements */
const chatter=a=>alarms.filter(x=>x.sid===a.sid&&x.k===a.k&&x.eq===a.eq&&x.t>now()-HR).length;
const unackCrit=()=>activeA().filter(a=>!a.acked&&a.sev==='Critical'&&!quiet(a));
const ruleOf=a=>a.k==='RULE'?rules.find(r=>r.id===a.rid):null;
const aname=a=>a.k==='RULE'?(ruleOf(a)?.name||'Custom rule'):STD[a.k].name;
const aresp=a=>a.k==='RULE'?(ruleOf(a)?.resp||''):STD[a.k].resp;

/* operator-built rules create and clear their own alarms */
const inScope=(r,s)=>r.scope==='All'||(r.scope==='PV'&&!s.bess)||(r.scope==='BESS'&&s.bess)||String(r.scope)===String(s.id);
function ruleHits(r){return sites.filter(s=>s.comms&&inScope(r,s)&&r.conds.length&&r.conds.every(c=>{const v=SIG[c.sig].get(s);return v!=null&&!Number.isNaN(v)&&OPS[c.op](v,+c.val)}))}
function evalRules(){
  rules.forEach(r=>{
    const hit=r.on?new Set(ruleHits(r).map(s=>s.id)):new Set();
    activeA().filter(a=>a.k==='RULE'&&a.rid===r.id).forEach(a=>{if(!hit.has(a.sid)){a.state='Cleared';a.clearedAt=now()}});
    hit.forEach(sid=>{if(!activeA().some(a=>a.k==='RULE'&&a.rid===r.id&&a.sid===sid))
      ruleNotify(r,addA(sid,'RULE','Rule R-'+String(r.id).padStart(2,'0'),0,{rid:r.id,sev:r.sev,raw:'ROCC rule R-'+String(r.id).padStart(2,'0')}))})})}
const ruleNotify=(r,a)=>{if(r.notify&&r.notify!=='console'){a.sent=NOTL[r.notify];logs.push({t:now(),user:'System',cat:'Rule',sid:a.sid,msg:`${NOTL[r.notify]}: ${r.name}`,train:!!ST.training})}};
const condTxt=c=>`${SIG[c.sig].l} ${c.op} ${c.val}${SIG[c.sig].u&&SIG[c.sig].u!=='units'?' '+SIG[c.sig].u:''}`;

/* ---------- site status ---------- */
function issues(s){const a=[];
  if(!s.comms)a.push({sev:'High',k:'COMMS',txt:'Communications lost',since:s.commsSince});
  s.breakers.forEach(b=>{if(!b.closed&&b.trip)a.push({sev:'Critical',k:'BKR_OPEN',eq:b.id,txt:`${b.id} open, not planned`,why:b.why,since:b.since,trip:true});else if(!b.closed)a.push({sev:'Low',txt:`${b.id} open, planned`,why:b.why,since:b.since,planned:true})});
  if(!s.avrEn)a.push({sev:'Critical',k:'AVR_OFF',txt:'AVR disabled',since:s.avrEnSince});
  if(!s.avrAuto)a.push({sev:'Critical',k:'AVR_MANUAL',txt:'AVR not in automatic',since:s.avrSince});
  if(!s.remote)a.push({sev:'Critical',k:'AVR_LOCAL',txt:'AVR in local',since:s.lrSince});
  if(s.comms&&oob(s))a.push({sev:'High',k:'POI_OOB',txt:`POI ${s.poi.toFixed(1)} kV ${s.poi>s.hi?'above':'below'} schedule${toOk(s)?', TO approved':s.to&&s.to.ok?', TO approval expired':''}`,since:s.oobSince||now()});
  if(s.comms&&bpdev(s)>5&&!s.curt)a.push({sev:'High',k:'BP_DEV',txt:`Basepoint deviation ${bpdev(s).toFixed(1)}%`,since:s.bpSince||now()});
  if(s.curt)a.push({sev:'Medium',k:'CURT',txt:`Curtailed to ${s.curtSp.toFixed(0)} MW${s.comms?`, output ${s.mw.toFixed(0)} MW`:''}`,since:s.curtSince});
  return a.sort((x,y)=>SEVR[x.sev]-SEVR[y.sev])}
/* other active alarms at the site (inverter faults, MPT temperature, ROCC rules) also colour the site */
const siteAlarms=s=>activeA().filter(a=>a.sid===s.id&&a.sev!=='Low').sort((x,y)=>SEVR[x.sev]-SEVR[y.sev]);
function status(s){const a=issues(s),al=siteAlarms(s);if(!s.comms)return'comms';if(a.some(x=>x.trip))return'trip';if(a.some(x=>x.sev==='Critical')||al.some(x=>x.sev==='Critical'))return'crit';if(a.some(x=>x.sev==='High')||al.some(x=>x.sev==='High'))return'warn';if(a.some(x=>x.sev==='Medium')||al.length)return'med';if(a.some(x=>x.planned))return'outage';return'ok'}
/* one line describing the site's most important condition */
function headline(s){const st=status(s);if(st==='comms')return'No data · communications lost';const top=issues(s).find(i=>!i.planned),al=siteAlarms(s)[0];
  if(top&&(!al||SEVR[top.sev]<=SEVR[al.sev]))return top.txt;if(al)return`${aname(al)} · ${al.eq}`;if(st==='outage')return'Planned outage in progress';return`Normal · POI ${s.poi.toFixed(1)} kV`}
const STR={trip:0,crit:1,warn:2,comms:2,med:3,outage:4,ok:5};
const STL={trip:'Breaker trip',crit:'Critical',warn:'Warning',comms:'No data',med:'Advisory',outage:'Planned outage',ok:'Normal'};
const SGRP=s=>{if(!s.comms)return'nodata';const is=issues(s);return is.some(i=>!i.planned)?'issue':is.some(i=>i.planned)?'outage':'normal'};
/* a value whose tag is not mapped cannot be trusted; the operator has to look in the HMI */
const noTag=(s,k)=>s.tags[k].st==='missing';
const needHMI=s=>!s.comms?'No data, check breakers in the HMI':s.lag?`Data ${Math.round(s.lag/MIN)} min old, check in the HMI`:s.breakers.some(b=>b.unk)?`${s.breakers.filter(b=>b.unk).length} breakers have no status tag, check in the HMI`:'';
const tagProv=s=>s.src==='Bazefield'?'Bazefield':provider(s);
const avrBad=s=>!s.avrEn||!s.avrAuto||!s.remote;
const siteMatch=(f,s)=>(f.type==='All'||(f.type==='BESS')===s.bess)&&(f.iso==='All'||s.iso===f.iso)&&(f.cust==='All'||s.cust===f.cust);
const CUSTS=[...new Set(sites.map(s=>s.cust))],ISOS=[...new Set(sites.map(s=>s.iso))];

/* voltage band bar */
const pctPos=(v,lo,hi)=>{const span=hi-lo,mn=lo-span*.7,mx=hi+span*.7;return Math.max(0,Math.min(100,(v-mn)/(mx-mn)*100))};
function vband(s){const a=pctPos(s.lo,s.lo,s.hi),b=pctPos(s.hi,s.lo,s.hi),c=pctPos(s.poi,s.lo,s.hi);
  return`<div class="vb" role="img" aria-label="POI ${s.poi.toFixed(1)} kV, schedule ${s.lo} to ${s.hi} kV"><span class="band" style="left:${a}%;width:${b-a}%"></span><span class="mk${oob(s)?' bad':''}" style="left:${c}%"></span></div>`}

/* ---------- sweep and banners ---------- */
const sweepDue=()=>lastSweep+HR;
const sweepLate=()=>now()>sweepDue()+2*MIN;
/* VAR-002: the TO must be told within 30 minutes of an AVR status change. Logging the TO call after the change stops that clock. */
function nercClocks(){return sites.flatMap(s=>{const r=[],add=(since,txt)=>{if(!(s.to&&s.to.t>=since))r.push({s,t:since+30*MIN,txt})};
  if(!s.avrEn)add(s.avrEnSince,'AVR disabled');if(!s.remote)add(s.lrSince,'AVR in local');if(!s.avrAuto)add(s.avrSince,'AVR not in automatic');return r}).sort((a,b)=>a.t-b.t)}
/* the NERC limit counts down; once passed it shows the fixed time it passed, it never counts up */
const nercDue=(t,lbl=true)=>due(t,lbl?'{d} left on the NERC limit':'{d} left',`${lbl?'NERC limit p':'P'}assed at ${hm(t)}`);

/* impact = what an unacknowledged alarm puts at risk. Orders the wall so the worst consequences are handled first (MBS-100). */
const IMPACT=[
 ['High','High impact','Grid reliability, NERC compliance or dispatch at risk: unplanned breaker open, AVR, NERC limit, POI voltage, lost comms, basepoint deviation, a High or Critical ROCC rule, or 20 MW or more at risk.'],
 ['Medium','Medium impact','Production or equipment at risk: inverter faults, curtailment, transformer temperature, hail, or 1 to 20 MW at risk.'],
 ['Low','Low impact','Nothing lost yet: relay operations, tracker stow, UPS on battery and other information.']];
const IMPS={High:'grid, NERC or dispatch at risk',Medium:'production or equipment at risk',Low:'nothing lost yet'};
const IMPK={PRC030_DP:'High',PRC030_LOSS:'High',PRC030_TRIG:'Medium',BKR_OPEN:'High',AVR_LOCAL:'High',AVR_OFF:'High',AVR_MANUAL:'High',NERC_LATE:'High',POI_OOB:'High',COMMS:'High',BP_DEV:'High',CURT:'Medium',INV_FLT:'Medium',XFMR_TEMP:'Medium',WX_HAIL:'Medium'};
const impact=a=>{const l=a.loss||0,r=a.k==='RULE';
  return l>=20||IMPK[a.k]==='High'||(r&&(a.sev==='Critical'||a.sev==='High'))?'High':l>=1||IMPK[a.k]==='Medium'||(r&&a.sev==='Medium')?'Medium':'Low'};

/* MBS-99 escalation order shown on every alarm: the site's plant manager (site contact from the cheatsheet), then Rob B.
   Display only: nothing is emailed, texted or sent to anyone. Rob B is a placeholder until the team confirms the second contact. */
const ESC2='Rob B';
/* PMR: plant manager per site once confirmed; until then the cheatsheet's site contact is shown and labelled as such */
const PMR={};
const escPath=s=>[PMR[s.name]?{n:PMR[s.name],r:'plant manager'}:s.contact?{n:s.contact,r:'site contact'}:{n:'No site contact on file',r:'go to step 2',none:true},{n:ESC2,r:'second contact'}];
const escHtml=s=>`<span class="esc"><span class="escl">Escalate</span>${escPath(s).map((p,i)=>`<span class="escp${p.none?' none':''}">${i?'<span class="escarr" aria-hidden="true">→</span>':''}<b>${i+1}</b>${esc(p.n)} <span class="mut">· ${p.r}</span></span>`).join('')}</span>`;
