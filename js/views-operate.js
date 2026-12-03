/* ROCC Console · operations views: outages, switching orders, shift turnover, event log. */
'use strict';

/* ================= OUTAGES ================= */
let oListF='open';
V.outages=()=>{
  const ws=weekStart(now())+ST.wk*7*DAY,we=ws+7*DAY,pm=ST.role==='pm',mgr=ST.role==='manager';
  const vis=outages.filter(o=>!['Rejected'].includes(o.status)&&o.end>ws&&o.start<we).sort((a,b)=>a.start-b.start);
  const days=Array.from({length:7},(_,k)=>ws+k*DAY),tdy=Math.floor((now()-ws)/DAY);
  const pos=t=>Math.max(0,Math.min(100,(t-ws)/(7*DAY)*100));
  const pend=outages.filter(o=>o.status==='Pending');
  const list=outages.filter(o=>oListF==='all'||(oListF==='pending'?o.status==='Pending':['Pending','Approved','Active'].includes(o.status)))
    .sort((a,b)=>(b.status==='Pending')-(a.status==='Pending')||a.start-b.start);
  const wkLabel=ST.wk===0?'This week':ST.wk===1?'Next week':ST.wk===-1?'Last week':`Week of ${dshort(ws)}`;
  return`${pageHead('Outages',[`${plural(vis.length,'outage')} ${ST.wk===0?'this week':'in '+wkLabel.toLowerCase()}`,bad(pend.length,`${pend.length} awaiting approval`,'org'),`${outages.filter(o=>o.status==='Active').length} active now`],
   `<button class="btn pri" data-act="oform">Request an outage</button>`,'',{sub:pm?'Fill in one short form. The ROCC, your regional manager and the outages list are notified automatically.':'Plant managers request, regional managers approve, and the calendar, ROCC wall and weekly email update from here.'})}
  ${mgr&&pend.length?`<div class="panel" style="margin-bottom:16px;border-color:var(--orangebd)"><h2>Waiting for your approval <span class="pill Pending">${pend.length}</span></h2><div style="display:grid;gap:8px">${pend.map(oreq).join('')}</div></div>`:''}
  <div class="panel" style="margin-bottom:16px"><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 style="margin:0">${wkLabel} · ${dshort(ws)} – ${dshort(we-DAY)}</h2>
   <div class="ctrls"><button class="btn sm" data-act="wk" data-v="-1" aria-label="Previous week">◀ Previous</button><button class="btn sm" data-act="wk" data-v="0" ${ST.wk===0?'disabled':''}>This week</button><button class="btn sm" data-act="wk" data-v="1" aria-label="Next week">Next ▶</button></div></div>
   <div class="scroll"><div class="gantt" style="min-width:620px"><div></div><div class="gh">${days.map((d,k)=>`<div class="${k===tdy?'td':''}">${dshort(d)}</div>`).join('')}</div>
   ${vis.map(o=>{const s=S(o.sid),cls=o.type!=='Planned'&&o.status==='Active'?'Forced':o.status;return`<div class="gl"><b>${esc(s.name)}</b><small>${esc(o.eq)}</small></div><div class="gt">${tdy>=0&&tdy<7?`<span class="gnow" style="left:${pos(now())}%"></span>`:''}<span class="gbar ${cls}" style="left:${pos(o.start)}%;width:${Math.max(2,pos(o.end)-pos(o.start))}%" title="${esc(o.type)} · ${o.status} · ${dt(o.start)} to ${dt(o.end)} · ${o.mw} MW">${o.mw} MW · ${o.status}</span></div>`}).join('')||'<div class="gempty">No outages scheduled this week.</div>'}</div></div>
   <div class="legend" style="margin:12px 0 0"><span><i style="background:var(--green)"></i>Approved</span><span><i style="background:var(--blue)"></i>Active (planned)</span><span><i style="background:var(--red)"></i>Forced / emergency</span><span><i style="background:repeating-linear-gradient(135deg,var(--orangebg) 0 3px,#fff 3px 6px);border-color:var(--orangebd)"></i>Pending approval</span><span><i style="background:var(--red);width:2px"></i>Now</span></div></div>
  <div class="two"><div class="panel"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px"><h2 style="margin:0">Requests</h2>
   <div class="seg" role="group" aria-label="Requests filter">${[['open','Open'],['pending','Pending'],['all','All']].map(([k,t])=>`<button data-act="olf" data-v="${k}" class="${oListF===k?'on':''}">${t}</button>`).join('')}</div></div>
   <div style="display:grid;gap:8px">${list.map(oreq).join('')||'<p class="mut">No requests.</p>'}</div></div>
   <div class="panel"><h2>Weekly outage email</h2><pre class="digest">${esc(digest(ws,we))}</pre>
    <div class="ctrls" style="margin-top:12px"><button class="btn sm" data-act="osend">Send to outages list now</button><a class="btn sm" href="#wall">Show on ROCC wall</a></div>
    <p class="note">Sends automatically every Monday at 07:00 and whenever an outage is approved or changed.</p></div></div>`};
function oreq(o){const mgr=ST.role==='manager';
  return`<div class="req"><div class="rh"><b>${esc(S(o.sid).name)} · ${esc(o.eq)}</b><span class="pill ${o.status}">${o.status}</span></div>
   <div class="mut" style="font-size:13px">${esc(o.type)} · ${dt(o.start)} to ${dt(o.end)} · ${o.mw} MW · ${o.so?'Switching order required':'No switching'} · by ${esc(o.by)}</div><div>${esc(o.desc)}</div>
   <div class="odocs"><span class="mut" style="font-size:13px">Documents (${o.docs.length})</span>${o.docs.map((d,i)=>`<span class="odocw"><button class="odoc" data-act="docv" data-v="o${o.id}:${i}" title="Open · added by ${esc(d.by)} ${dshort(d.t)}"><i>${esc(d.ty)}</i>${esc(d.name)}</button><button class="odx" data-act="docrm" data-v="o${o.id}:${i}" aria-label="Remove ${esc(d.name)}" title="Remove">×</button></span>`).join('')||'<span class="mut" style="font-size:13px">none yet</span>'}<label class="btn sm attach">Attach<input type="file" multiple data-chg="odoc" data-v="${o.id}"></label></div>
   ${o.status==='Pending'?(mgr?`<div class="acts"><button class="btn pri sm" data-act="oapp" data-v="${o.id}">Approve</button><button class="btn sm" data-act="orej" data-v="${o.id}">Reject</button></div>`:'<div class="mut" style="font-size:13px">Waiting on the regional manager.</div>'):''}</div>`}
function digest(ws,we){const L=outages.filter(o=>!['Rejected'].includes(o.status)&&o.end>ws&&o.start<we).sort((a,b)=>a.start-b.start);
  return`To: outages@mbs.com\nSubject: MBS outages, week of ${dshort(ws)}\n\nHi all, here are the outages for the week:\n\n`+(L.map(o=>`• ${S(o.sid).name} · ${o.eq}\n  ${dt(o.start)} → ${dt(o.end)} · ${o.mw} MW · ${o.type}, ${o.status}`).join('\n')||'• None scheduled')+`\n\nPending items need regional manager approval before work starts.`}
const eqList=s=>['Whole site','MPT / GSU'].concat(s.breakers.map(b=>b.id),s.units.map(u=>u.id));
function outageForm(sid){
  const s0=S(sid)||sites[0];
  return`<form id="oform" novalidate><div class="steps"><span class="on">1 · Request</span><span>2 · Regional manager approves</span><span>3 · On calendar, wall and email</span></div><div class="fgrid">
   <label class="f">Requested by<input id="of-by" required value="${esc(ST.user)}"></label>
   <label class="f">Site<select id="of-site" data-chg="of-site">${sites.map(s=>`<option value="${s.id}" ${s===s0?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
   <label class="f">Equipment<select id="of-eq" data-chg="of-eq">${eqList(s0).map(e=>`<option>${e}</option>`).join('')}</select></label>
   <label class="f">Outage type<select id="of-type"><option>Planned</option><option>Forced</option><option>Emergency</option></select></label>
   <label class="f">Start<input id="of-start" type="datetime-local" value="${toLocalInput(at(2,8))}" required></label>
   <label class="f">End<input id="of-end" type="datetime-local" value="${toLocalInput(at(2,16))}" required></label>
   <label class="f">MW impacted <small>(suggested from equipment)</small><input id="of-mw" type="number" min="0" step="0.1" value="${s0.cap}" required></label>
   <label class="f">Switching order<select id="of-so"><option value="1">Required</option><option value="0">Not required</option></select></label>
   <label class="f w">Scope of work<textarea id="of-desc" required placeholder="What work, which crews, isolation points"></textarea></label>
   <label class="f w">Documents (optional)<input id="of-docs" type="file" multiple><span class="mut" style="font-weight:400">Switching order, clearance form, vendor scope. They stay with this outage only.</span></label>
   <label class="chk w"><input type="checkbox" id="of-notify" checked>Notify the ROCC and outages@mbs.com</label></div>
   <div class="msg" id="of-msg" role="alert"></div></form>`}
function suggestMW(){const s=S(+$('#of-site').value),eq=$('#of-eq').value;let mw=s.cap;
  if(eq.startsWith('52-F')){mw=s.cap/(s.breakers.length-1)}else if(/^(INV|PCS|MP)-/.test(eq)){mw=s.cap/s.units.length}
  $('#of-mw').value=(+mw.toFixed(1));$('#of-so').value=eq.startsWith('52')||eq==='Whole site'||eq.startsWith('MPT')?'1':'0'}

/* ================= SWITCHING ================= */
const SOTPL={
 feeder:{l:'Feeder breaker',steps:[['Confirm outage approved and notify ROCC','ROCC'],['Ramp feeder to 0 MW through the plant controller','PPC'],['Open feeder breaker','52-F'],['Verify breaker open at panel and in SCADA','52-F'],['Open disconnect switch','89-F'],['Apply grounds at feeder riser','Riser'],['Issue clearance to crew lead','Crew']]},
 main:{l:'Main breaker and MPT',steps:[['Notify ROCC and transmission operator','ROCC'],['Ramp site to 0 MW','PPC'],['Open all feeder breakers','52-F*'],['Open main breaker','52-M1'],['Open high-side disconnect','89-M1'],['Apply grounds both sides of transformer','MPT'],['Issue clearance to crew','Crew']]},
 bess:{l:'BESS block',steps:[['Notify ROCC and QSE','ROCC'],['Set block to 0 MW and disable dispatch','PCS'],['Open block AC breaker','Block'],['Open DC disconnects','DC'],['Verify zero energy','Crew'],['Issue clearance to crew','Crew']]}};
V.switching=()=>{const o=sorders.find(x=>x.id===ST.soSel)||sorders[0],s=S(o.sid),nxt=o.steps.findIndex(x=>!x.done),done=o.steps.filter(x=>x.done).length;
  const sc=k=>sorders.filter(x=>x.status===k).length;
  return`${pageHead('Switching orders',[`${sc('In progress')} in progress`,bad(sc('Pending approval'),`${sc('Pending approval')} pending approval`,'org'),`${sc('Complete')} complete`],
   `<button class="btn pri" data-act="soform">New switching order</button>`,'',{sub:'One template, one approval, step-by-step sign-off, saved with the outage. Sample data.'})}
  <div class="sogrid"><div class="solist">${sorders.map(x=>`<button class="req so ${x.id===o.id?'on':''}" data-act="sosel" data-v="${x.id}"><span class="rh"><b>${x.no} · ${esc(S(x.sid).name)}</b><span class="pill ${SOCL[x.status]}">${x.status}</span></span><span class="mut">${esc(x.eq)}</span><span class="mut">${x.steps.filter(z=>z.done).length} of ${x.steps.length} steps done</span></button>`).join('')}</div>
  <div class="panel"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center"><h2 style="margin:0">${o.no} · ${esc(s.name)}</h2><span class="pill ${SOCL[o.status]}">${o.status}</span></div>
   <p style="margin:6px 0 12px">${esc(o.purpose)}</p>
   <div class="steps" aria-label="Switching order flow">${[['GoCanvas checklist',o.gc],['Written by qualified person',QUAL.includes(o.by)],['Linked to outage',!!o.oid],['Regional manager approved',!!o.appr],['Switching done',o.status==='Complete'],['Saved to SharePoint and Salesforce',o.status==='Complete']].map(([t,ok])=>`<span class="${ok?'done':''}">${ok?'✓ ':''}${t}</span>`).join('')}</div>
   ${QUAL.includes(o.by)?'':'<p class="note red" style="margin:0 0 12px">Written by someone not on the qualified switching list. Do not approve.</p>'}
   <dl class="dl" style="margin-bottom:14px"><dt>Equipment</dt><dd>${esc(o.eq)}</dd><dt>Written by</dt><dd>${esc(o.by)}</dd><dt>Approved by</dt><dd>${o.appr?esc(o.appr):'<span class="red">Waiting for regional manager</span>'}</dd><dt>Linked outage</dt><dd>${o.oid?`<a href="#outages">${esc(outages.find(x=>x.id===o.oid)?.eq||'Outage')}</a>`:'None'}</dd><dt>Progress</dt><dd>${done} of ${o.steps.length} steps</dd>${(o.hist||[]).length?`<dt>History</dt><dd>${o.hist.map(h=>`${hm(h.t)} · ${esc(h.what)} · ${esc(h.user)}`).join('<br>')}</dd>`:''}<dt>Event log</dt><dd>${o.logged?'<span class="chip ok">One entry written</span>':'One entry, written when the last step is done'}</dd></dl>
   <div class="pbar" style="margin-bottom:14px"><i style="width:${done/o.steps.length*100}%;background:var(--green)"></i></div>
   ${o.status==='Pending approval'?(ST.role==='manager'?`<div class="ctrls" style="margin-bottom:14px"><button class="btn pri" data-act="soapp" data-v="${o.id}">Approve switching order</button></div>`:'<p class="note" style="margin:0 0 14px">Waiting on the regional manager to approve.</p>'):''}
   ${o.status==='Approved'?`<div class="ctrls" style="margin-bottom:14px"><button class="btn pri" data-act="sostart" data-v="${o.id}">Start switching</button></div>`:''}
   <div class="scroll"><table class="tbl"><thead><tr><th>#</th><th>Step</th><th>Device</th><th>Done by</th><th>Time</th><th></th></tr></thead><tbody>
   ${o.steps.map((x,k)=>`<tr class="${x.done?'dim':k===nxt&&o.status==='In progress'?'snext':''}"><td class="num">${k+1}</td><td>${esc(x.txt)}</td><td class="num">${esc(x.dev)}</td><td>${x.done?esc(x.by):'–'}</td><td class="num">${x.t?hm(x.t):'–'}</td>
   <td>${x.done?'<span class="chip ok">Done</span>':k===nxt&&o.status==='In progress'?`<button class="btn pri sm" data-act="sostep" data-v="${o.id}">Mark done</button>`:''}</td></tr>`).join('')}</tbody></table></div>
   <p class="note">Steps must be done in order. Each step is signed and time-stamped on this order, and the whole order goes into the event log as one entry when it is complete.</p></div></div>`};
function soForm(){return`<form id="soform"><div class="fgrid">
  <label class="f">Site<select id="sf-site">${sites.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
  <label class="f">Written by (qualified)<select id="sf-by">${QUAL.map(q=>`<option ${q===ST.user?'selected':''}>${esc(q)}</option>`).join('')}</select></label>
  <label class="f">Template<select id="sf-tpl">${Object.entries(SOTPL).map(([k,t])=>`<option value="${k}">${t.l}</option>`).join('')}</select></label>
  <label class="f w">Equipment<input id="sf-eq" required placeholder="e.g. Feeder 2 (52-F2)"></label>
  <label class="f w">Purpose<input id="sf-purpose" required placeholder="Why the switching is needed"></label>
  <label class="f w">Link to outage<select id="sf-out"><option value="">None</option>${outages.filter(o=>['Pending','Approved'].includes(o.status)).map(o=>`<option value="${o.id}">${esc(S(o.sid).name)} · ${esc(o.eq)} · ${dshort(o.start)}</option>`).join('')}</select></label>
  <label class="chk w"><input type="checkbox" id="sf-gc">GoCanvas pre-switching checklist is complete</label></div>
  <p class="note">The template's steps are added and can be signed off one by one once the regional manager approves.</p><div class="msg" id="sf-msg" role="alert"></div></form>`}

/* ================= SHIFT TURNOVER ================= */
const sweepChk=new Set();
V.turnover=()=>{
  const n=now(),hr=new Date(n).getHours(),day=hr>=6&&hr<18,e=new Date(n);
  /* shift end from the current time, so it stays right after midnight */
  if(day)e.setHours(18,0,0,0);else{if(hr>=18)e.setDate(e.getDate()+1);e.setHours(6,0,0,0)}const end=e.getTime();
  const open=items.filter(i=>!i.done).sort((a,b)=>SEVR[a.pri]-SEVR[b.pri]||a.due-b.due),done=items.filter(i=>i.done);
  const conds=sites.flatMap(s=>issues(s).map(i=>({...i,s}))).sort((a,b)=>SEVR[a.sev]-SEVR[b.sev]);
  const exc=s=>s.breakers.filter(b=>!b.closed),late=sweepLate();
  const recent=logs.slice().sort((a,b)=>b.t-a.t).slice(0,6);
  return`${pageHead('Shift turnover',[`<b>${day?'Day':'Night'} shift hands off in ${until(end)}</b>`,plural(open.length,'open item'),late?bad(1,'sweep overdue','org'):`sweep due ${hm(sweepDue())}`,`last handoff accepted by ${esc(lastHandoff.by)} at ${hm(lastHandoff.t)}`],
   `<a class="btn" href="#log">Event log</a>`,'',{sub:`${day?'Day 06:00–18:00 → night 18:00–06:00':'Night 18:00–06:00 → day 06:00–18:00'}. Every action here is written to the event log.`})}
  <div class="two"><div class="stack3">
   <div class="panel"><h2>Live conditions for the next shift</h2><ul class="summ">${conds.map(i=>`<li><span class="sev ${i.sev}">${i.sev}</span><span><a href="#site-${i.s.id}">${esc(i.s.name)}</a> · ${esc(i.txt)}</span></li>`).join('')}
   <li><span class="sev Info">Info</span><span>${outages.filter(o=>o.status==='Active').length} active outages, ${outages.filter(o=>o.status==='Pending').length} pending approval</span></li></ul><p class="note">Built automatically from alarms and site status so nothing is missed in the handoff.</p></div>
   <div class="panel"><h2>Open items</h2>${open.map(i=>`<div class="ti"><input type="checkbox" data-chg="trev" data-v="${i.id}" ${i.rev?'checked':''} aria-label="Reviewed by incoming operator"><div><span class="sev ${i.pri}">${i.pri}</span> ${i.sid?`<b>${esc(S(i.sid).name)}</b> · `:''}${esc(i.txt)}</div><button class="btn sm" data-act="tdone" data-v="${i.id}">Resolve</button>
    <div class="tm"><span class="${i.due>n?'':'red'}">${due(i.due,'Due in {d}','Overdue by {d}')}</span><span>${i.rev?'<span class="grn">Reviewed by incoming</span>':'Not yet reviewed'}</span></div></div>`).join('')||'<p class="mut">No open items.</p>'}
   ${done.length?`<p class="mut" style="font-size:13px;margin:8px 0 0">${done.length} resolved this shift.</p>`:''}
   <form class="addrow" id="addti"><input id="ti-txt" placeholder="New item, e.g. verify 52-F2 reclosed after crew release" required aria-label="New item"><select id="ti-site" aria-label="Site"><option value="">No site</option>${sites.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><select id="ti-pri" aria-label="Priority"><option>High</option><option selected>Medium</option><option>Low</option></select><select id="ti-due" aria-label="Due in"><option value="1">1 h</option><option value="3" selected>3 h</option><option value="8">8 h</option><option value="24">24 h</option></select><button class="btn pri" type="submit">Add</button></form>
   <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:16px;border-top:1px solid var(--line);padding-top:14px"><button class="btn pri" data-act="signoff">Accept handoff</button><span class="mut" style="font-size:13px">The incoming operator must tick every High item as reviewed first.</span></div><div class="msg" id="so-msg" role="alert"></div></div></div>
  <div class="stack3"><div class="panel" id="sweep" style="${late?'border-color:var(--red)':''}"><h2>Hourly substation sweep</h2>
   <p style="margin:0">Last logged <b>${hm(lastSweep)}</b> · ${late?`<span class="red">Overdue by ${since(sweepDue())}</span>`:due(sweepDue(),'next due in {d}','overdue by {d}')}</p>
   <p class="mut" style="margin:6px 0 0;font-size:14px">Tick each site after checking its breakers. Open breakers are flagged for you. Sites with no live data, delayed data or missing breaker tags are flagged too: check those in the HMI before ticking. You can log the sweep only when every site is ticked.</p>
   <div class="ctrls" style="margin-top:10px"><button class="btn sm" data-act="sweepall">Tick all ${sites.filter(s=>!exc(s).length&&!needHMI(s)).length} sites with live data and every breaker closed</button><span class="mut" style="font-size:13px">${sweepChk.size} of ${sites.length} checked</span></div>
   <div class="sweep">${sites.map(s=>{const e=exc(s);const h=needHMI(s);return`<label class="${e.length||h?'ex':''} ${e.some(b=>b.trip)?'tr':''}" title="${e.length?esc(e.map(b=>b.id+(b.trip?' tripped':' open, planned')).join(', ')):'All breakers closed'}"><input type="checkbox" data-chg="swchk" data-v="${s.id}" ${sweepChk.has(s.id)?'checked':''}><span>${esc(s.name)}${e.length?`<br><b class="${e.some(b=>b.trip)?'red':''}" style="font-size:12px">${e.map(b=>b.id).join(', ')} ${e.some(b=>b.trip)?'tripped':'open'}</b>`:''}${h?`<br><b style="font-size:12px;color:var(--orange)">${esc(h)}</b>`:''}</span></label>`}).join('')}</div>
   <button class="btn ${sweepChk.size===sites.length?'pri':''}" data-act="sweep" ${sweepChk.size===sites.length?'':'disabled'}>Log sweep for this hour</button></div>
  <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><h2 style="margin:0">Recent log</h2><a class="btn sm" href="#log">Full event log</a></div>
   <table class="tbl"><tbody>${recent.map(l=>`<tr><td class="num" style="width:60px">${hm(l.t)}</td><td>${l.sid?`<b>${esc(S(l.sid).name)}</b> · `:''}${esc(l.msg)} <span class="mut">· ${esc(l.user)}</span></td></tr>`).join('')}</tbody></table>
   <form id="addnote" style="display:flex;gap:8px;margin-top:10px"><input id="note-txt" placeholder="Add a log note" required aria-label="Log note"><button class="btn pri" type="submit">Log</button></form></div></div></div>`};

/* ================= EVENT LOG ================= */
const LCATS=['All','Alarm','Voltage','Outage','Switching','PRC-030','Sweep','Turnover','Work order','Access','Rule','Data','Training','Note'];
const logRows=()=>{const lf=ST.lf;let L=logs.slice().sort((a,b)=>b.t-a.t);
  if(lf.cat!=='All')L=L.filter(l=>l.cat===lf.cat);if(lf.sid!=='All')L=L.filter(l=>String(l.sid)===lf.sid);
  if(lf.q){const q=lf.q.toLowerCase();L=L.filter(l=>(l.msg+' '+l.user+' '+(l.sid?S(l.sid).name:'')).toLowerCase().includes(q))}return L};
V.log=()=>{const lf=ST.lf,L=logRows();
  return`${pageHead('Event log',[plural(L.length,'entry','entries'),'entries cannot be edited or deleted'],`<button class="btn" data-act="log-csv">Export CSV</button>`,
  `<select data-chg="lf-cat" aria-label="Type">${LCATS.map(c=>`<option value="${c}" ${lf.cat===c?'selected':''}>${c==='All'?'All types':c}</option>`).join('')}</select>
   <select data-chg="lf-sid" aria-label="Site"><option value="All">All sites</option>${sites.map(s=>`<option value="${s.id}" ${lf.sid===String(s.id)?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
   <input id="lf-q" data-inp="lf-q" class="fb-search" type="search" placeholder="Search entries or people" value="${esc(lf.q)}">
`)}
  <form id="addnote" class="panel" style="display:flex;gap:8px;margin-bottom:16px;padding:12px"><input id="note-txt" placeholder="Add a note to the log" required aria-label="Log note"><button class="btn pri" type="submit">Log note</button></form>
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Time</th><th>Who</th><th>Type</th><th>Site</th><th>Entry</th></tr></thead><tbody>${L.map(l=>`<tr><td class="num">${dt(l.t)}</td><td style="white-space:nowrap">${esc(l.user)}</td><td><span class="chip">${esc(l.cat)}</span>${l.train?' <span class="chip warn">Training</span>':''}</td><td>${l.sid?`<a href="#site-${l.sid}">${esc(S(l.sid).name)}</a>`:'<span class="mut">Fleet</span>'}</td><td>${esc(l.msg)}</td></tr>`).join('')||'<tr><td colspan="5" class="mut">No entries match.</td></tr>'}</tbody></table></div>`};

/* ================= REPORTS & EXPORT ================= */
const EXSIG=[['mw','Active power (MW)'],['kv','POI voltage (kV)'],['bus','34.5 kV bus voltage (kV)'],['curt','Curtailment flag (1 = active)']];
const exSites=()=>{const c=ST.ex.sc;return c==='All'?sites:c==='PV'?sites.filter(s=>!s.bess):c==='BESS'?sites.filter(s=>s.bess):[S(+c)]};
/* 24 h at 15-minute steps from the trend, or 7 days hourly built from the same daily shape */
function exSeries(s){const tr=trendData(s);if(ST.ex.per==='24h')return tr;const out=[];
  for(let d=6;d>=0;d--)for(let h=0;h<24;h++){const p=tr[h*4],f=d?.85+((s.id*31+d*17)%15)/100:1;out.push([p[0]-d*DAY,p[1]*f,p[2]])}return out}
const exVal=(s,p,k)=>k==='mw'?p[1].toFixed(2):k==='kv'?p[2].toFixed(2):k==='bus'?(34.5*p[2]/s.kv).toFixed(3):(s.curt&&p[0]>=s.curtSince?1:0);
const exRows=()=>exSites().flatMap(s=>exSeries(s).map(p=>[p[0],s.name,...ST.ex.sig.map(k=>exVal(s,p,k))]));
function dailyReport(){const n=now(),d0=n-DAY,A=alarms.filter(a=>a.t>=d0&&!a.train),L=logs.filter(l=>l.t>=d0&&!l.train);
  const tot=sites.filter(s=>s.comms).reduce((a,s)=>a+Math.max(0,s.mw),0);
  return[`MBS ROCC daily operations report`,`${dt(d0)} to ${dt(n)}`,``,
  `Fleet output now: ${tot.toFixed(0)} MW across ${sites.length} sites (${sites.filter(s=>!s.comms).length} with no data)`,
  `Alarms raised: ${A.length} (${SEVS.map(v=>`${A.filter(a=>a.sev===v).length} ${v.toLowerCase()}`).join(', ')}). Still unacknowledged: ${activeA().filter(a=>!a.acked&&!quiet(a)).length}`,
  `Unplanned breaker openings: ${A.filter(a=>a.k==='BKR_OPEN').length}`,
  `NERC 30-minute limits passed: ${A.filter(a=>a.k==='NERC_LATE').length}`,
  `TO calls logged: ${L.filter(l=>l.cat==='Voltage').length}`,
  `Outages: ${outages.filter(o=>o.status==='Active').length} active, ${outages.filter(o=>o.status==='Pending').length} waiting for approval`,
  `Hourly sweeps logged: ${L.filter(l=>l.cat==='Sweep').length} of 24`,
  `Work orders created: ${L.filter(l=>l.cat==='Work order').length}`,
  `Handoffs accepted: ${L.filter(l=>/Handoff accepted/.test(l.msg)).length}`,
  `Tags missing or mapped wrong: ${tagProblems()}`,
  ``,`Open handoff items:`,...(items.filter(i=>!i.done).map(i=>`  - [${i.pri}] ${i.sid?S(i.sid).name+': ':''}${i.txt}`)),...(items.some(i=>!i.done)?[]:['  none'])].join('\n')}
V.export=()=>{const ex=ST.ex,rows=exRows(),L=exSites(),lab=k=>EXSIG.find(x=>x[0]===k)[1];
  const pv=L.slice(0,8).map(s=>{const p=exSeries(s).slice(-1)[0];return[p[0],s.name,...ex.sig.map(k=>exVal(s,p,k))]});
  return`${pageHead('Reports & export',[plural(L.length,'site'),`${rows.length.toLocaleString()} rows`,ex.per==='24h'?'last 24 hours, every 15 minutes':'last 7 days, hourly'],`<button class="btn pri" data-act="ex-csv" ${ex.sig.length?'':'disabled'}>Export CSV</button>`,
   `<select data-chg="ex-sc" aria-label="Sites"><option value="All">All sites</option><option value="PV" ${ex.sc==='PV'?'selected':''}>All PV sites</option><option value="BESS" ${ex.sc==='BESS'?'selected':''}>All BESS sites</option>${sites.map(s=>`<option value="${s.id}" ${ex.sc===String(s.id)?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
   <div class="seg" role="group" aria-label="Period">${[['24h','24 hours'],['7d','7 days']].map(([k,t])=>`<button data-act="ex-per" data-v="${k}" class="${ex.per===k?'on':''}" aria-pressed="${ex.per===k}">${t}</button>`).join('')}</div>
   ${EXSIG.map(([k,l])=>`<label class="chk"><input type="checkbox" data-chg="ex-sig" data-v="${k}" ${ex.sig.includes(k)?'checked':''}>${l}</label>`).join('')}`,{sub:'Pick sites, a period and the values you need, then export. AC values only, since DC does not matter for real-time operations. Sample data.'})}
  <div class="two"><div class="panel"><h2>Preview</h2>${ex.sig.length?`<div class="scroll"><table class="tbl"><thead><tr><th>Time</th><th>Site</th>${ex.sig.map(k=>`<th>${lab(k)}</th>`).join('')}</tr></thead><tbody>${pv.map(r=>`<tr><td class="num">${dt(r[0])}</td><td>${esc(r[1])}</td>${r.slice(2).map(c=>`<td class="num">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Latest value for ${pv.length<L.length?`the first ${pv.length} of ${L.length} sites`:plural(pv.length,'site')}. The CSV has all ${rows.length.toLocaleString()} rows.</p>`:'<p class="mut">Tick at least one value to export.</p>'}</div>
  <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h2 style="margin:0">Daily operations report</h2><button class="btn sm" data-act="ex-daily">Download</button></div><pre class="digest">${esc(dailyReport())}</pre></div></div>`};
