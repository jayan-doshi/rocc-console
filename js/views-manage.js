/* ROCC Console · alarm rules, compliance, site access, documents, training, ROCC wall. */
'use strict';
const scopeTxt=sc=>sc==='All'?'All sites':sc==='PV'?'All PV sites':sc==='BESS'?'All BESS sites':esc(S(+sc)?.name||'Site');

/* ================= ALARM RULES ================= */
V.rules=()=>{
  const fir=rules.filter(r=>r.on&&ruleHits(r).length).length;
  return`${pageHead('Alarm rules',[plural(rules.length,'rule'),`${rules.filter(r=>r.on).length} on`,bad(fir,`${fir} firing now`,'org')],`<button class="btn pri" data-act="rnew">New rule</button>`,'',{sub:'If these conditions are met, raise this alarm. Rules run on every update and clear themselves when conditions return to normal.'})}
  <div class="rules">${rules.map(r=>{const hits=r.on?ruleHits(r):[];return`<article class="rule ${r.on?'':'off'}">
   <input type="checkbox" class="switch" data-chg="rtoggle" data-v="${r.id}" ${r.on?'checked':''} aria-label="Rule ${esc(r.name)} on or off">
   <div><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b style="font-size:16px">${esc(r.name)}</b><span class="sev ${r.sev}">${r.sev}</span><span class="chip dim">${scopeTxt(r.scope)}</span>${r.notify&&r.notify!=='console'?`<span class="chip info">${NOTL[r.notify]}</span>`:''}</div>
    <div class="cond">If ${r.conds.map(c=>`<code>${esc(condTxt(c))}</code>`).join(' <b>and</b> ')}</div>
    <div class="fires">${!r.on?'<span class="mut">Off</span>':hits.length?`<span class="red">Firing now at ${hits.length}:</span> ${hits.map(s=>`<a href="#site-${s.id}">${esc(s.name)}</a>`).join(', ')}`:'<span class="grn">Not firing</span>'} <span class="mut">· R-${String(r.id).padStart(2,'0')} by ${esc(r.by)}</span></div></div>
   <div class="ctrls"><button class="btn sm" data-act="redit" data-v="${r.id}">Edit</button><button class="btn sm ghost" data-act="rdel" data-v="${r.id}">Delete</button></div></article>`}).join('')||'<div class="panel empty"><b>No rules yet.</b><span class="mut">Create one with New rule.</span></div>'}</div>
  <p class="note">Rule alarms appear on the Alarms page with a "ROCC rule" tag, and need acknowledging like any other alarm.</p>`};
let RB=null;   // rule being edited in the drawer
function rbBody(){const r=RB;
  return`<form id="rform" novalidate><div class="fgrid">
   <label class="f w">Rule name<input id="rb-name" data-rb="name" required value="${esc(r.name)}" placeholder="e.g. Low output for the sun"></label>
   <label class="f">Applies to<select data-rb="scope"><option value="All" ${r.scope==='All'?'selected':''}>All sites</option><option value="PV" ${r.scope==='PV'?'selected':''}>All PV sites</option><option value="BESS" ${r.scope==='BESS'?'selected':''}>All BESS sites</option>${sites.map(s=>`<option value="${s.id}" ${String(r.scope)===String(s.id)?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
   <label class="f">Severity<select data-rb="sev">${SEVS.map(v=>`<option ${r.sev===v?'selected':''}>${v}</option>`).join('')}</select></label>
   <label class="f w">Also send it to<select data-rb="notify">${Object.entries(NOTL).map(([k,l])=>`<option value="${k}" ${r.notify===k?'selected':''}>${l}</option>`).join('')}</select></label></div>
   <h2 style="margin:18px 0 8px;font-size:16px">When all of these are true</h2>
   ${r.conds.map((c,i)=>`${i?'<div class="andl">AND</div>':''}<div class="crow"><select data-rc="sig" data-i="${i}" aria-label="Signal">${Object.entries(SIG).map(([k,d])=>`<option value="${k}" ${c.sig===k?'selected':''}>${d.l}${d.u&&d.u!=='units'?' ('+d.u+')':''}</option>`).join('')}</select>
    <select data-rc="op" data-i="${i}" aria-label="Comparison">${Object.keys(OPS).map(o=>`<option ${c.op===o?'selected':''}>${o}</option>`).join('')}</select>
    <input type="number" step="any" data-rc="val" data-i="${i}" value="${esc(c.val)}" aria-label="Value"><button type="button" class="btn sm ghost" data-act="rcdel" data-v="${i}" ${r.conds.length<2?'disabled':''} aria-label="Remove condition">✕</button></div>`).join('')}
   <button type="button" class="btn sm" data-act="rcadd">+ Add condition</button>
   <label class="f" style="margin-top:16px">What the operator should do<textarea data-rb="resp" placeholder="Shown as the Next step on the alarm">${esc(r.resp)}</textarea></label>
   <div class="preview" id="rb-prev">${rbPreview()}</div><div class="msg" id="rb-msg" role="alert"></div></form>`}
function rbPreview(){const r=RB,ok=r.conds.every(c=>c.val!==''&&!Number.isNaN(+c.val));if(!ok)return'<span class="mut">Enter a value for every condition to preview.</span>';
  const h=ruleHits({...r,on:true});return h.length?`<b>Would fire right now at ${h.length} site${h.length>1?'s':''}:</b> ${h.map(s=>esc(s.name)).join(', ')}`:'<b>Would not fire right now.</b> <span class="mut">No site meets every condition at the moment.</span>'}

/* ================= COMPLIANCE ================= */
function compStatus(){const n=now(),avr=sites.filter(avrBad),band=sites.filter(s=>s.comms&&oob(s)),noTO=band.filter(s=>!toOk(s)),late=nercClocks().filter(c=>c.t<=n),nt=sites.filter(s=>noTag(s,'avrAuto'));
  const trips=sites.flatMap(s=>s.breakers.filter(b=>b.trip&&!b.closed).map(b=>({s,b})));
  const leaving=PEOPLE.filter(p=>p.status==='Leaving').map(p=>({p,n:sites.filter(s=>access[p.name][s.id].st==='Active').length})).filter(x=>x.n);
  const per=code=>{const L=sites.map(s=>({s,d:CDUE[s.id][code]}));return{over:L.filter(x=>x.d<n),soon:L.filter(x=>x.d>=n&&x.d<n+90*DAY)}};
  const out={};
  out['VAR-002']=avr.length?{k:'risk',txt:`${avr.length} site${avr.length>1?'s':''} not in AVR auto + remote${late.length?`, ${late.length} past the 30-minute limit`:''}`,list:avr.map(s=>`<a href="#site-${s.id}">${esc(s.name)}</a>`)}:nt.length?{k:'due',txt:`${nt.length} sites have no AVR tag, so check them in the HMI`,list:nt.map(s=>esc(s.name))}:{k:'ok',txt:'All sites in AVR auto + remote'};
  out['TOP-001']=noTO.length?{k:'risk',txt:`${noTO.length} outside band with no current TO approval`,list:noTO.map(s=>`<a href="#voltage">${esc(s.name)}</a>${s.to&&s.to.ok?' (expired)':''}`)}:band.length?{k:'ok',txt:'Current TO approval for every excursion'}:{k:'ok',txt:'All POI voltages in band'};
  out['EOP-004']=trips.length?{k:'due',txt:`${trips.length} unplanned trip${trips.length>1?'s':''} to assess for a 24-hour report`,list:trips.map(x=>`${esc(x.s.name)} ${x.b.id} · report by ${dt(x.b.since+DAY)}`)}:{k:'ok',txt:'No reportable events open'};
  ['PRC-024','PRC-019','MOD-025'].forEach(c=>{const p=per(c);out[c]=p.over.length?{k:'risk',txt:`${p.over.length} site${p.over.length>1?'s':''} overdue · ${p.soon.length} due within 90 days`,list:p.over.map(x=>esc(x.s.name))}:p.soon.length?{k:'due',txt:`${p.soon.length} due within 90 days`,list:p.soon.map(x=>`${esc(x.s.name)} · ${dshort(x.d)}`)}:{k:'ok',txt:'Nothing due within 90 days'}});
  {const op=prcOpen(),lt=op.filter(e=>prcState(e).k==='risk');out['PRC-030']=lt.length?{k:'risk',txt:`${plural(lt.length,'event')} past a PRC-030 deadline`,list:lt.map(e=>`<a href="#prc">${esc(S(e.sid).name)} · event ${e.id}</a>`)}:op.length?{k:'due',txt:`${plural(op.length,'event')} need${op.length===1?'s':''} action`,list:op.map(e=>`<a href="#prc">${esc(S(e.sid).name)} · ${esc(prcState(e).txt)}</a>`)}:{k:'ok',txt:'No events need action'}}
  out['CIP-003']=leaving.length?{k:'risk',txt:leaving.map(x=>`${esc(x.p.name)} is leaving and still has access at ${x.n} sites`).join('; '),list:['<a href="#access">Open Site access</a>']}:{k:'ok',txt:'No leavers with active access'};
  return out}
V.compliance=()=>{const c=compStatus(),risk=STDS.filter(s=>c[s.code].k==='risk').length,due=STDS.filter(s=>c[s.code].k==='due').length,n=now();
  const cell=(s,code)=>{if(code==='VAR-002')return noTag(s,'avrAuto')?'<span class="chip warn">No tag</span>':avrBad(s)?'<span class="chip bad">At risk</span>':'<span class="chip ok">OK</span>';
    if(code==='TOP-001')return s.comms&&oob(s)?(toOk(s)?'<span class="chip info">TO approved</span>':'<span class="chip bad">Call TO</span>'):'<span class="chip ok">OK</span>';
    const d=CDUE[s.id][code];return d<n?'<span class="chip bad">Overdue</span>':d<n+90*DAY?`<span class="chip warn">${Math.ceil((d-n)/DAY)} days</span>`:`<span class="chip dim">${new Date(d).toLocaleDateString('en-US',{month:'short',year:'numeric'})}</span>`};
  return`${pageHead('Compliance',[bad(risk,`${risk} at risk`),bad(due,`${due} action due`,'org'),`${STDS.length-risk-due} compliant`],`<button class="btn" data-act="comp-csv">Export evidence (CSV)</button>`,'',{sub:'NERC standards the ROCC touches day to day, checked against live data and the event log. Test due dates are samples.'})}
  <div class="cgrid">${STDS.map(s=>{const x=c[s.code];return`<article class="cstd ${x.k}"><span class="code">${s.code}</span><h3>${s.name}</h3><p>${s.plain}</p>
   <div><span class="chip ${x.k==='risk'?'bad':x.k==='due'?'warn':'ok'}">${x.k==='risk'?'At risk':x.k==='due'?'Action due':'Compliant'}</span> <span style="font-size:14px">${x.txt}</span></div>
   ${x.list&&x.list.length?`<div class="mut" style="font-size:13px">${x.list.slice(0,6).join(' · ')}${x.list.length>6?` · +${x.list.length-6} more`:''}</div>`:''}</article>`}).join('')}</div>
  <h2 class="sec">By site</h2><div class="panel scroll" style="padding:4px 8px"><table class="tbl mx"><thead><tr><th>Site</th><th>VAR-002</th><th>TOP-001</th><th>PRC-024</th><th>PRC-019</th><th>MOD-025</th></tr></thead><tbody>
  ${sites.map(s=>`<tr><td><a href="#site-${s.id}">${esc(s.name)}</a> <span class="mut">${s.iso}</span></td>${['VAR-002','TOP-001','PRC-024','PRC-019','MOD-025'].map(k=>`<td>${cell(s,k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`};

/* ================= SITE ACCESS ================= */
const ACL={'Active':'ok','Link sent':'warn','Waiting on provider':'info','Not requested':'dim','Credentials failed':'bad','Revoke requested':'warn','Revoked':'dim','Not needed':'dim'};
V.access=()=>{const p=PEOPLE.find(x=>x.name===ST.acPerson)||PEOPLE[0],A=access[p.name],n=now(),L=sites.filter(s=>A[s.id].st!=='Not needed'),cnt=k=>L.filter(s=>A[s.id].st===k).length;
  const missing=cnt('Not requested'),active=cnt('Active'),lk=L.filter(s=>A[s.id].st==='Link sent'),expd=lk.filter(s=>A[s.id].t+48*HR<=n).length,expg=lk.length-expd;
  const stale=L.filter(s=>A[s.id].st==='Waiting on provider'&&n-A[s.id].t>3*DAY).length,rdpOnly=L.filter(s=>s.rdp).length;
  return`${pageHead('Site access',[`<b>${esc(p.name)}</b> · ${esc(p.role)}`,`${active} of ${L.length} sites active`,bad(expg,`${expg} links waiting to be used`,'org'),bad(expd,`${expd} links expired`),bad(stale,`${stale} with no reply in 3+ days`,'org'),bad(cnt('Credentials failed'),`${cnt('Credentials failed')} failed`)],'',
  `<div class="seg" role="group" aria-label="Person">${PEOPLE.map(x=>`<button data-act="acp" data-v="${esc(x.name)}" class="${x.name===p.name?'on':''}" title="${esc(x.role)}">${esc(x.name)}${x.status!=='Active'?` · ${x.status}`:''}</button>`).join('')}</div>
   <div class="right">${p.status==='Leaving'?`<button class="btn redb" data-act="acrevoke" ${active?'':'disabled'}>Remove all access (${active})</button>`:`<button class="btn pri" data-act="acreqall" ${missing?'':'disabled'}>Request all missing (${missing})</button>`}</div>`,{sub:'Who can get into each site HMI, what each SCADA provider still owes, and what to remove when someone leaves. Sample data.'})}
  <div class="kpis"><div class="kpi"><div class="l">Active</div><div class="v">${active} <small>/ ${L.length}</small></div></div><div class="kpi ${lk.length?'warn':''}"><div class="l">Link sent · 48 h to use</div><div class="v">${lk.length}</div></div><div class="kpi ${stale?'warn':''}"><div class="l">Waiting on provider</div><div class="v">${cnt('Waiting on provider')}</div></div><div class="kpi ${cnt('Credentials failed')?'bad':''}"><div class="l">Credentials failed</div><div class="v">${cnt('Credentials failed')}</div></div><div class="kpi"><div class="l">Not requested</div><div class="v">${missing}</div></div></div>
  ${p.status==='Leaving'?`<div class="panel" style="border-color:var(--red);margin-bottom:16px"><b class="red">${esc(p.name)} is leaving.</b> Old credentials must not be reused (CIP-003). Remove access at every site and confirm each one with the provider.</div>`:''}
  ${p.field?`<div class="panel" style="border-color:var(--bluebd);margin-bottom:16px"><b>${esc(p.role)} works from the field.</b> Field staff can’t use the ROCC VPN or its VLAN addresses. ${rdpOnly?`${rdpOnly} of their ${plural(L.length,'site')} ${rdpOnly>1?'are':'is'} RDP-only and need${rdpOnly>1?'':'s'} another way in, such as the Ignition gateway.`:'Their sites have browser HMIs, which can be reached from anywhere once the gateway is in place.'}${p.role.startsWith('Regional')?' Regional managers keep access at every site so the ROCC is not locked out when plant staff leave.':''}</div>`:''}
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Site</th><th>HMI</th><th>How to connect</th><th>Credentials from</th><th>Status</th><th>Received from provider</th><th>Detail</th><th></th></tr></thead><tbody>
  ${L.map(s=>{const a=A[s.id],exp=a.t+48*HR,ref=a.ref?`Ref ${a.ref}`:'';let det='',act='';
    if(a.st==='Link sent'){det=exp>n?due(exp,'Expires in {d}','Expired {d} ago, request again'):'<span class="red">Link expired, request again</span>';act=`<button class="btn sm pri" data-act="acset" data-v="${s.id}|Active">Mark received</button>`}
    if(a.st==='Waiting on provider'){const d=Math.floor((n-a.t)/DAY);det=`Requested ${d>=1?plural(d,'day')+' ago':ago(n-a.t)}${d>=3?' · <span class="red">no reply yet</span>':''}`;act=`<button class="btn sm ${d>=3?'pri':''}" data-act="acchase" data-v="${s.id}">Chase</button>`}
    if(a.st==='Not requested')act=`<button class="btn sm" data-act="acset" data-v="${s.id}|Waiting on provider">Request</button>`;
    if(a.st==='Credentials failed'){det='Provider sent credentials that do not work';act=`<button class="btn sm" data-act="acset" data-v="${s.id}|Waiting on provider">Re-request</button>`}
    if(a.st==='Active'&&p.status==='Leaving')act=`<button class="btn sm" data-act="acset" data-v="${s.id}|Revoke requested">Remove</button>`;
    if(a.st==='Revoke requested'){det='Waiting for provider to confirm removal';act=`<button class="btn sm pri" data-act="acset" data-v="${s.id}|Revoked">Confirm removed</button>`}
    const parts=['Active','Revoke requested','Revoked','Not requested'].includes(a.st)?`<span class="mut">${a.st==='Active'?'All':'–'}</span>`:`<span class="chips">${needs(s).map(x=>a.got.includes(x)?`<span class="chip ok">✓ ${x}</span>`:`<button class="chip dim" style="border:0;cursor:pointer" data-act="acgot" data-v="${s.id}|${x}" title="Tick when ${esc(provider(s))} sends it">${x}</button>`).join('')}</span>`;
    return`<tr><td><a href="#site-${s.id}">${esc(s.name)}</a></td><td>${esc(s.hmi.replace('RDP · ',''))}</td><td>${s.hmi.startsWith('RDP')?'VPN + RDP':'Browser URL'}</td><td>${esc(provider(s))}</td><td><span class="chip ${ACL[a.st]}">${a.st}</span></td><td>${parts}</td><td style="font-size:13px">${[ref,det].filter(Boolean).join(' · ')}</td><td>${act}</td></tr>`}).join('')}</tbody></table></div>
  <p class="note">Quote the reference (ACC-…) in every email so a reply can be matched to the right site and person. Providers often send credentials in pieces, so tick each part as it arrives. Access is only marked received when every part is in.</p>
  <p class="note">Longer term, one Ignition gateway with one set of credentials per customer would replace per-site VPN, RDP and HMI logins, and the ROCC would add and remove people itself.</p>`};

/* ================= DATA & TAGS ================= */
const TAGL={ok:['ok','OK'],unverified:['warn','Check'],wrong:['bad','Wrong'],missing:['bad','Missing'],na:['dim','n/a']};
const tagProblems=()=>sites.reduce((n,s)=>n+KEYPTS.filter(([k])=>['missing','wrong'].includes(s.tags[k].st)).length,0);
function tagCell(s,k){const t=s.tags[k],[c,l]=TAGL[t.st];if(t.st==='na')return'<span class="mut">n/a</span>';
  const tip=esc(t.note||(t.st==='ok'?`Checked against the one-line ${dshort(t.at)}${t.by?' by '+t.by:''}`:''));
  if(t.st==='ok')return`<span class="chip ok" title="${tip}">OK</span>`;
  const extra=t.rep?' · reported':t.chg&&now()-t.chg<7*DAY?` · changed ${ago(now()-t.chg)}`:'';
  return`<button class="chip ${c}" style="border:0;cursor:pointer" data-act="tagcell" data-v="${s.id}|${k}" title="${tip}">${l}${extra}</button>`}
const APC={'Approved':'ok','Waiting for approval':'warn','Rejected':'bad','Draft':'dim'};
const TAGWHY={avrEn:'AVR enabled or disabled',avrAuto:'AVR automatic or manual',lr:'Plant control local or remote',poi:'Voltage at the point of interconnection',bkr:'Open/closed status of every breaker',mw:'Real power at the POI meter',curt:'Curtailment flag and setpoint',udsp:'ERCOT dispatch (UDSP) signal'};
function tagApproval(){const n=KEYPTS.filter(([k])=>TAGAP[k].st==='Approved').length;
  return`<div class="panel" style="margin-bottom:16px"><div class="sechd" style="margin:0 0 8px"><h2 style="margin:0">Requested tag list · approval</h2><span class="chip ${n===KEYPTS.length?'ok':'warn'}">${n} of ${KEYPTS.length} approved</span></div>
   <table class="tbl"><thead><tr><th>Tag</th><th>What it is</th><th>Status</th><th>By</th><th></th></tr></thead><tbody>${KEYPTS.map(([k,l])=>{const a=TAGAP[k];
    return`<tr><td><b>${l}</b></td><td class="mut">${TAGWHY[k]}</td><td><span class="chip ${APC[a.st]}">${a.st}</span></td><td class="mut">${a.by?`${esc(a.by)} · ${dshort(a.t)}`:a.t?`sent ${dshort(a.t)}`:'not sent yet'}</td>
     <td style="text-align:right;white-space:nowrap">${a.st==='Draft'||a.st==='Rejected'?`<button class="btn sm" data-act="tagap" data-v="${k}|Waiting for approval">Send for approval</button>`:''}${a.st==='Waiting for approval'?`<button class="btn sm pri" data-act="tagap" data-v="${k}|Approved">Approve</button> <button class="btn sm" data-act="tagap" data-v="${k}|Rejected">Reject</button>`:''}</td></tr>`}).join('')}</tbody></table>
   <p class="note">Rob B approves the list. Each approval records who clicked it and when; in the demo anyone can click it.</p></div>`}
V.tags=()=>{const all=sites.flatMap(s=>KEYPTS.map(([k])=>s.tags[k])),c=k=>all.filter(t=>t.st===k).length;
  const L=sites.filter(s=>!ST.tagBad||KEYPTS.some(([k])=>!['ok','na'].includes(s.tags[k].st)));
  return`${pageHead('Data & tags',[bad(c('missing'),`${c('missing')} missing`),bad(c('wrong'),`${c('wrong')} mapped wrong`),bad(c('unverified'),`${c('unverified')} to check`,'org'),`${c('ok')} checked`],'',
   `<label class="chk"><input type="checkbox" data-chg="tag-bad" ${ST.tagBad?'checked':''}>Only sites with problems</label>`,{sub:'The key points every site has to send, checked against its one-line diagram. Where a tag is missing or wrong the console can’t vouch for that value, so it says “No tag” and points you to the HMI.'})}
  ${tagApproval()}
  <div class="panel scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Site</th><th>Data path</th>${KEYPTS.map(([k,l])=>`<th><span class="apdot ${APC[TAGAP[k].st]}" title="${TAGAP[k].st}"></span>${l}</th>`).join('')}</tr></thead><tbody>
  ${L.map(s=>`<tr><td><a href="#site-${s.id}">${esc(s.name)}</a></td><td class="mut">${s.src}</td>${KEYPTS.map(([k])=>`<td>${tagCell(s,k)}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="10" class="mut">No problems.</td></tr>'}</tbody></table></div>
  <div class="legend" style="margin-top:10px"><span><i style="background:var(--greenbg)"></i>OK: mapped and checked</span><span><i style="background:var(--orangebg)"></i>Check: not checked yet, or the site changed it</span><span><i style="background:var(--redbg)"></i>Missing or wrong: report to the provider</span></div>
  <p class="note">Click “Check” after comparing the value with the one-line and the HMI. Click “Missing” or “Wrong” to send it to the provider (Bazefield or the site’s SCADA provider). A tag the site remaps drops back to “Check”, so a change like the curtailment remap cannot go unnoticed.</p>`};

/* ================= DOCUMENTS ================= */
V.docs=()=>{const df=ST.df;let L=DOCS.filter(d=>(df.cat==='All'||d.cat===df.cat)&&(df.sid==='All'||String(d.sid)===df.sid||(df.sid==='fleet'&&d.sid==null)));
  if(df.q){const q=df.q.toLowerCase();L=L.filter(d=>(d.t+' '+d.cat).toLowerCase().includes(q))}
  L.sort((a,b)=>b.up-a.up);
  return`${pageHead('Documents',[plural(L.length,'document'),'sample files'],`<button class="btn pri" data-act="proto" data-v="Upload would add a file to this library.">Upload</button>`,
   `<input id="doc-q" data-inp="doc-q" class="fb-search" type="search" placeholder="Search documents" value="${esc(df.q)}">
   <select data-chg="doc-site" aria-label="Site"><option value="All">All sites</option><option value="fleet" ${df.sid==='fleet'?'selected':''}>Fleet-wide only</option>${sites.map(s=>`<option value="${s.id}" ${df.sid===String(s.id)?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`)}
  <div class="docgrid"><nav class="panel cats" aria-label="Categories">${DCATS.map(c=>`<button data-act="dcat" data-v="${c}" class="${df.cat===c?'on':''}"><span>${c}</span><span class="mut">${c==='All'?DOCS.length:DOCS.filter(d=>d.cat===c).length}</span></button>`).join('')}</nav>
  <div class="panel">
   <p class="mut" style="margin:0 0 6px;font-size:13px">${plural(L.length,'document')}</p>
   <div>${L.map(d=>`<button class="doc" data-act="docv" data-v="d${DOCS.indexOf(d)}"><span class="ft">${d.ty}</span><span class="dn"><b>${esc(d.t)}</b><span class="mut">${d.sid?esc(S(d.sid).name):'Fleet-wide'} · ${d.cat}</span></span><span class="mut num">Updated ${dshort(d.up)}</span></button>`).join('')||'<p class="mut">No documents match.</p>'}</div></div></div>`};

/* ================= TRAINING ================= */
V.training=()=>{const tr=ST.training,sc=tr&&SCEN.find(x=>x.k===tr.k);
  return`${pageHead('Training',[tr?bad(1,`Running: ${esc(sc.name)}`,'org'):'No scenario running',plural(SCEN.length,'scenario')],tr?`<button class="btn" data-act="tend">End and reset</button>`:'','',{sub:'Practice the first response on realistic events without touching a real plant. Training events are tagged in yellow and removed when you end the session.'})}
  ${tr?`<div class="panel" style="border-color:var(--yellowbd);background:var(--yellowbg);margin-bottom:20px"><h2>Running: ${esc(sc.name)} at ${esc(S(tr.sid).name)}</h2><p style="margin:0 0 10px"><b>Your goal:</b> ${esc(sc.goal)}</p>
   <p class="mut" style="margin:0 0 12px">Started ${since(tr.started)} ago · ${logs.filter(l=>l.train&&l.t>=tr.started).length} actions logged so far</p>
   <div class="ctrls"><a class="btn pri" href="#site-${tr.sid}">Go to ${esc(S(tr.sid).name)}</a><a class="btn" href="#alarms">Alarms</a><button class="btn" data-act="tend">End and reset</button></div></div>`:''}
  <div class="scen">${SCEN.map(x=>`<article class="scard"><h3>${esc(x.name)}</h3><p>${esc(x.desc)} Site: <b>${esc(x.site)}</b>.</p><div class="goal"><b>Goal:</b> ${esc(x.goal)}</div><button class="btn ${tr?'':'pri'}" data-act="tstart" data-v="${x.k}" ${tr?'disabled':''}>Start scenario</button></article>`).join('')}</div>
  ${labPanel()}
  <p class="note">The control lab is a sandbox plant: nothing here reaches a real site. In production it would point at an Ignition training gateway.</p>`};

/* ---------- control lab: a practice plant with its own AVR, breakers and setpoint ---------- */
const LAB0=()=>({avrEn:true,avrAuto:false,remote:false,sp:100,bk:{'52-M1':true,'52-F1':true,'52-F2':false,'52-F3':true},mistakes:[],started:now()});
let LAB=LAB0();
const labPoi=l=>l.avrEn&&l.avrAuto&&l.remote?139.6:143.2;
const LABT=[
 ['Switch AVR control from local to remote',l=>l.remote],
 ['Put the AVR in automatic',l=>l.avrAuto],
 ['Bring POI voltage back inside 137.7–141.9 kV',l=>labPoi(l)<=141.9],
 ['Close 52-F2 once the crew has released it',l=>l.bk['52-F2']],
 ['Curtail the plant to 80 MW',l=>l.sp===80]];
function labPanel(){const l=LAB,poi=labPoi(l),done=LABT.filter(t=>t[1](l)).length,sw=(k,on,a,b)=>`<button class="btn sm ${on?'':'pri'}" data-act="lab" data-v="${k}">${on?a:b}</button>`;
  return`<h2 class="sec" style="margin-top:28px">Control lab <span class="n gray">${done} of ${LABT.length} tasks</span></h2>
  <div class="two"><div class="panel"><h2>Practice plant · 100 MW PV · 138 kV</h2>
   <dl class="dl"><dt>AVR</dt><dd>${l.avrEn?'<span class="grn">Enabled</span>':'<span class="red">Disabled</span>'} ${sw('avrEn',l.avrEn,'Disable','Enable')}</dd>
   <dt>Mode</dt><dd>${l.avrAuto?'<span class="grn">Automatic</span>':'<span class="red">Manual</span>'} ${sw('avrAuto',l.avrAuto,'Set manual','Set automatic')}</dd>
   <dt>Control</dt><dd>${l.remote?'<span class="grn">Remote</span>':'<span class="red">Local</span>'} ${sw('remote',l.remote,'Set local','Set remote')}</dd>
   <dt>POI voltage</dt><dd class="${poi>141.9?'red':''}">${poi.toFixed(1)} kV <span class="mut">(schedule 137.7–141.9)</span></dd>
   <dt>Active power setpoint</dt><dd><input id="lab-sp" type="number" value="${l.sp}" style="width:90px" aria-label="Setpoint in MW"> MW <button class="btn sm" data-act="labsp">Send</button></dd></dl>
   <h2 style="margin-top:16px">Breakers</h2><div class="chips">${Object.entries(l.bk).map(([k,c])=>`<button class="btn sm ${c?'':'redb'}" data-act="labbk" data-v="${k}">${k} · ${c?'Closed':'Open'}</button>`).join('')}</div>
   <div class="ctrls" style="margin-top:14px"><button class="btn sm ghost" data-act="labreset">Reset lab</button></div></div>
  <div class="panel"><h2>Tasks</h2><ul class="summ">${LABT.map(([t,f])=>`<li><span class="chip ${f(l)?'ok':'dim'}">${f(l)?'Done':'To do'}</span><span>${t}</span></li>`).join('')}</ul>
   ${done===LABT.length?`<p class="grn" style="margin:12px 0 0"><b>All tasks done</b> in ${dur(now()-l.started)} with ${plural(l.mistakes.length,'mistake')}.</p>`:''}
   <h2 style="margin-top:16px">Mistakes</h2>${l.mistakes.map(m=>`<p class="red" style="margin:0 0 6px;font-size:14px">${esc(m)}</p>`).join('')||'<p class="mut" style="margin:0">None so far.</p>'}</div></div>`}
const labLog=m=>logs.push({t:now(),user:USER(),cat:'Training',sid:null,msg:'Control lab: '+m,train:true});
function startScenario(k){const x=SCEN.find(z=>z.k===k),s=N(x.site),t=now();let undo,a;
  if(k==='trip'){const b=s.breakers[1],mw=s.mwT;b.closed=false;b.trip=true;b.since=t;s.mwT=mw*.7;a=addA(s.id,'BKR_OPEN',b.id,0,{train:true,loss:+(mw*.3).toFixed(1)});undo=()=>{b.closed=true;b.trip=false;delete b.since;s.mwT=mw}}
  if(k==='local'){s.remote=false;s.lrSince=t;a=addA(s.id,'AVR_LOCAL','PPC',0,{train:true});undo=()=>{s.remote=true;delete s.lrSince}}
  if(k==='band'){const p=s.poiT;s.poiT=s.hi+1.4;s.oobSince=t;a=addA(s.id,'POI_OOB','POI',0,{train:true});undo=()=>{s.poiT=p;delete s.oobSince;delete s.to}}
  if(k==='comms'){s.comms=false;s.commsSince=t;a=addA(s.id,'COMMS','RTU',0,{train:true});undo=()=>{s.comms=true;delete s.commsSince}}
  if(k==='hail'){const w={name:'Hail watch (training)',area:'Around '+s.name,lat:s.lat,lon:s.lon,r:.9,until:t+2*HR,act:'Stow trackers now and log which sites you stowed.',train:true};WX.push(w);a=addA(s.id,'WX_HAIL','Trackers',0,{train:true});undo=()=>WX.splice(WX.indexOf(w),1)}
  ST.training={k,sid:s.id,started:t,undo};jitter();log('Training',s.id,`Training scenario started: ${x.name}`)}
function endScenario(){const tr=ST.training;if(!tr)return;tr.undo();
  for(let i=alarms.length-1;i>=0;i--)if(alarms[i].train)alarms.splice(i,1);
  const x=SCEN.find(z=>z.k===tr.k);ST.training=null;jitter();log('Training',tr.sid,`Training scenario ended: ${x.name}`)}

/* ================= ROCC WALL ================= */
/* one short wall row; the arrow opens the detail. Unacknowledged rows flash until someone acknowledges them. */
function wallRow(a){const s=S(a.sid),open=ST.wOpen.has(a.id),un=!a.acked;
  return`<div class="wr ${a.sev}${un?' un':''}${open?' open':''}"><button class="wr-h" data-act="wexp" data-v="${a.id}" aria-expanded="${open}"><span class="car" aria-hidden="true"></span><span class="sev ${a.sev}">${a.sev}</span><span class="wr-t"><b>${esc(s.name)}</b> · ${esc(aname(a))}${un&&now()-a.t<5*MIN?' <span class="chip warn">New</span>':''}</span><span class="num">${un?'Waiting '+since(a.t):'Acked'}</span></button>
   ${open?`<div class="wr-d"><div>${esc(a.eq)} · ${esc(s.cust)} · ${esc(s.loc)} · started ${hm(a.t)}${a.loss?` · <b>${a.loss.toFixed(1)} MW at risk</b>`:''}</div><div>${escHtml(s)}</div>${un?`<div><b>Next step</b> ${esc(aresp(a))}</div><div><button class="btn sm ${a.sev==='Critical'?'redb':'pri'}" data-act="ack" data-v="${a.id}">Acknowledge</button> <a class="btn sm" href="#site-${s.id}">Open site</a></div>`:`<div class="mut">Acknowledged by ${esc(a.ackBy)} at ${hm(a.ackAt)}${a.note?` · “${esc(a.note)}”`:''}</div>`}</div>`:''}</div>`}
V.wall=()=>{const n=ST.wallScreen,act=activeA().filter(a=>!quiet(a)).sort((a,b)=>(a.acked-b.acked)||SEVR[a.sev]-SEVR[b.sev]||a.t-b.t);
  const live=sites.filter(s=>s.comms),tot=live.reduce((a,s)=>a+Math.max(0,s.mw),0),cap=Math.round(sites.reduce((a,s)=>a+s.cap,0));
  const issueN=sites.filter(s=>SGRP(s)==='issue'||!s.comms).length,clk=nercClocks(),band=sites.filter(s=>s.comms&&oob(s));
  const ws=weekStart(now()),we=ws+7*DAY,wk=outages.filter(o=>!['Rejected','Complete'].includes(o.status)&&o.end>ws&&o.start<we).sort((a,b)=>a.start-b.start);
  const hi=items.filter(i=>!i.done&&i.pri==='High');
  const wun=act.filter(a=>!a.acked),wak=act.filter(a=>a.acked),room=Math.max(0,(n?40:14)-wun.length);
  const s1=`<section class="ws"><h2>Alarms <span>${wun.length} waiting · ${act.length} active</span></h2><div class="wl wrs" style="--ph:-${Date.now()%1000}ms">
   ${IMPACT.map(([k,t,d])=>{const L=wun.filter(a=>impact(a)===k);return L.length?`<div class="wgrp ${k}" title="${esc(d)}"><span>${t} <em>· ${IMPS[k]}</em></span><span>${L.length} waiting</span></div>${L.map(wallRow).join('')}`:''}).join('')}
   ${wak.length?`<div class="wgrp"><span>Acknowledged, still active</span><span>${wak.length}</span></div>${wak.slice(0,room).map(wallRow).join('')}${wak.length>room?`<div class="wmore">+ ${wak.length-room} more acknowledged · <a href="#alarms">see all</a></div>`:''}`:''}
   ${act.length?'':'<div class="wli">No active alarms</div>'}</div></section>`;
  const s2=`<section class="ws"><h2>Fleet <span>updated <span data-clock></span></span></h2><div class="wbig"><div><b>${Math.round(tot).toLocaleString()}</b><span>MW of ${cap.toLocaleString()}</span></div><div><b class="${issueN?'red':''}">${issueN}</b><span>sites need attention</span></div><div><b>${sites.length-issueN}</b><span>running normally</span></div></div>
   <div class="wgrid">${sites.slice().sort((a,b)=>STR[status(a)]-STR[status(b)]||a.name.localeCompare(b.name)).map(s=>{const st=status(s);return`<div class="wg ${st}"><b>${esc(s.name)}</b><span>${s.comms?s.mw.toFixed(0)+' MW':'No data'}</span></div>`}).join('')}</div></section>`;
  const s3=`<section class="ws"><h2>AVR & voltage <span>${sites.length-sites.filter(avrBad).length} of ${sites.length} AVR auto + remote</span></h2>
   ${clk.length?`<div class="wl">${clk.map(c=>`<div class="wli Critical"><span class="sev Critical">NERC</span><span><b>${esc(c.s.name)}</b> · ${esc(c.txt)}</span><span class="num red">${nercDue(c.t,false)}</span></div>`).join('')}</div>`:'<div class="wli">Every AVR is in automatic and remote</div>'}
   ${band.length?`<div class="wl">${band.map(s=>`<div class="wli High"><span class="sev High">Band</span><span><b>${esc(s.name)}</b> · POI ${s.poi.toFixed(1)} kV (schedule ${s.lo}–${s.hi})</span><span class="num">${toOk(s)?'TO approved':'<span class="red">Call TO</span>'}</span></div>`).join('')}</div>`:'<div class="wli">All POI voltages within schedule</div>'}</section>`;
  const s4=`<section class="ws"><h2>Outages this week <span>${wk.filter(o=>o.status==='Pending').length} pending approval</span></h2><div class="wl">${wk.map(o=>`<div class="wli"><span class="pill ${o.status}">${o.status}</span><span><b>${esc(S(o.sid).name)}</b> · ${esc(o.eq)} · ${o.mw} MW${o.chg&&now()-o.chg<15*MIN?' <span class="chip warn">Updated</span>':''}</span><span class="num mut">${dshort(o.start)} → ${dshort(o.end)}</span></div>`).join('')||'<div class="wli">No outages this week</div>'}</div>
   <h2 style="margin-top:6px">Shift <span>${sweepLate()?'<b class="red">Sweep overdue</b>':'Sweep due '+hm(sweepDue())}</span></h2><div class="wl">${hi.map(i=>`<div class="wli High"><span class="sev High">High</span><span>${i.sid?`<b>${esc(S(i.sid).name)}</b> · `:''}${esc(i.txt)}</span><span></span></div>`).join('')||'<div class="wli">No high-priority handoff items</div>'}</div></section>`;
  const scr=[s1,s2,s3,s4];
  return`<div class="wallbar"><span class="wt">ROCC wall</span><span class="clock" data-clock></span><div class="seg" role="group" aria-label="Screen">${['All 4',...['Alarms','Fleet','AVR & voltage','Outages & shift'].map((t,i)=>`${i+1} · ${t}`)].map((t,i)=>`<button data-act="wscr" data-v="${i}" class="${n===i?'on':''}">${t}</button>`).join('')}</div>
   <div class="right"><button class="btn sm" data-act="fullscreen">Full screen</button><a class="btn sm" href="#fleet">Exit wall</a></div></div>
  ${n?`<div class="wall1">${scr[n-1]}</div>`:`<div class="wall4">${scr.join('')}</div>`}`};
