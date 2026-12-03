/* ROCC Console · "airplane overview" (MBS-98).
   Dark-cockpit idea: a normal plant stays dark, only problems light up. Red = warning, amber = caution, flashing = not acknowledged.
   Fleet panel → click a site light → its system lights drop down → click a system → its equipment, with Acknowledge. */
'use strict';
const SYS=[['grid','Grid & POI'],['bkr','Breakers'],['avr','AVR & voltage'],['gen','Inverters & PCS'],['sub','Substation'],['data','Comms & data'],['wx','Weather']];
const SYSL=Object.fromEntries(SYS);
/* which system each standard alarm belongs to; ROCC rules are about output, so they sit with the inverters */
const SYSK={BKR_OPEN:'bkr',RELAY_OP:'bkr',AVR_LOCAL:'avr',AVR_OFF:'avr',AVR_MANUAL:'avr',NERC_LATE:'avr',POI_OOB:'grid',BP_DEV:'grid',CURT:'grid',
  COMMS:'data',INV_FLT:'gen',PRC030_DP:'grid',PRC030_LOSS:'grid',PRC030_TRIG:'grid',RULE:'gen',XFMR_TEMP:'sub',UPS:'sub',WX_HAIL:'wx',TRK_STOW:'wx'};
const LV={r:4,a:3,x:2,b:1,g:0},LVL={r:'Warning',a:'Caution',x:'Unknown',b:'Planned',g:'Normal'};
const worst=ls=>ls.reduce((m,l)=>LV[l]>LV[m]?l:m,'g');
const sevL=v=>v==='Critical'?'r':v==='High'||v==='Medium'?'a':'g';
const apAl=(s,k)=>activeA().filter(a=>a.sid===s.id&&!quiet(a)&&(SYSK[a.k]||'gen')===k).sort((x,y)=>SEVR[x.sev]-SEVR[y.sev]||x.t-y.t);

/* equipment rows for one system: [level, name, value, note, valueIsHtml] */
function apRows(s,k){const R=[],c=s.comms;
  if(k==='grid'){
    R.push([!c?'x':oob(s)?(toOk(s)?'a':'r'):'g','POI voltage',c?s.poi.toFixed(1)+' kV':'--',`Schedule ${s.lo}–${s.hi} kV${s.vAt==='bus'?' · read at the 34.5 kV bus':''}${c&&oob(s)?(toOk(s)?' · TO approved':' · call the TO'):''}`]);
    R.push([c?'g':'x','Output',c?s.mw.toFixed(1)+' MW':'--',`of ${Math.round(s.cap)} MW${c&&s.irr!=null?` · irradiance ${s.irr} W/m²`:''}`]);
    if(c)R.push([bpdev(s)>5&&!s.curt?'a':'g','Basepoint deviation',bpdev(s).toFixed(1)+'%','Alarm above 5%']);
    R.push([s.curt?'a':'g','Curtailment',s.curt?`To ${s.curtSp.toFixed(0)} MW`:'None',s.curt?'Check that output follows the setpoint':''])}
  if(k==='bkr')s.breakers.forEach(b=>R.push([b.unk?'x':b.closed?'g':b.trip?'r':'b',b.id+(b.id==='52-M1'?' main':' feeder'),
    b.unk?'No status tag':b.closed?'Closed':b.trip?'Open, not planned':'Open, planned',
    [b.why,!b.closed&&b.since?'since '+hm(b.since):'',b.unk?'Check it in the HMI':''].filter(Boolean).join(' · ')]));
  if(k==='avr'){const t=(tag,ok,on,off,lbl)=>R.push([noTag(s,tag)?'x':ok?'g':'r',lbl,noTag(s,tag)?'No tag':ok?on:off,noTag(s,tag)?'Not mapped, check the HMI':'']);
    t('avrEn',s.avrEn,'On','Off','AVR enabled');t('avrAuto',s.avrAuto,'Automatic','Manual','AVR mode');t('lr',s.remote,'Remote','Local','Control');
    nercClocks().filter(x=>x.s===s).forEach(x=>R.push(['r','NERC 30-minute limit',nercDue(x.t,false),x.txt+' · log the TO call to stop the clock',true]))}
  if(k==='gen'){const u=s.units,run=u.filter(x=>x.st==='run').length,f=u.filter(x=>x.st==='fault'),off=u.filter(x=>x.st==='off');
    R.push([f.length?'a':off.length?'b':'g',s.bess?'PCS units running':'Inverters running',`${run} of ${u.length}`,[f.length?`${f.length} faulted`:'',off.length?`${off.length} off behind an open feeder`:''].filter(Boolean).join(' · ')]);
    f.forEach(x=>R.push(['a',x.id,'Fault','']));
    if(s.bess)R.push([s.soc<20?'a':'g','State of charge',s.soc+'%',s.mw<0?'Charging':'Discharging'])}
  if(k==='sub')R.push([apAl(s,'sub').some(a=>a.k==='XFMR_TEMP')?'a':'g','Main transformer oil',s.mpt.oil+' °C',`Fans ${s.mpt.fans} · last DGA ${dshort(s.mpt.dga)}`]);
  if(k==='data'){R.push([c?'g':'r','Communications',c?'Online':'Lost',c?'':s.commsSince?'since '+hm(s.commsSince):'']);
    R.push(['g','Data path',s.src,fresh(s).txt]);
    KEYPTS.forEach(([kk,l])=>{const t=s.tags[kk];if(t.st!=='ok'&&t.st!=='na')R.push([t.st==='missing'?'x':t.st==='wrong'?'a':'g','Tag · '+l,{missing:'Not mapped',wrong:'Wrong point',unverified:'Not checked'}[t.st]||t.st,t.note||''])})}
  if(k==='wx'){const ws=WX.filter(w=>wxSites(w).includes(s));ws.forEach(w=>R.push(['a',w.name,w.until?'until '+hm(w.until):'Active',w.act]));if(!ws.length)R.push(['g','Weather alerts','None',''])}
  return R}

/* every system of a site with its level and whether it has an alarm nobody has acknowledged */
function apSys(s){return SYS.map(([k,l])=>{const rows=apRows(s,k),al=apAl(s,k),lit=al.filter(a=>sevL(a.sev)!=='g');
  return{k,l,rows,al,lv:worst([...rows.map(r=>r[0]),...lit.map(a=>sevL(a.sev))]),un:lit.some(a=>!a.acked)}})}
const apSite=s=>{const sy=apSys(s);return{s,sy,lv:worst(sy.map(y=>y.lv)),un:sy.some(y=>y.un)}};
const apSum=y=>{const r=y.rows.find(r=>r[0]!=='g'),a=y.al.find(a=>sevL(a.sev)!=='g');
  return a&&(!r||LV[sevL(a.sev)]>=LV[r[0]])?aname(a):r?`${r[1]}: ${r[4]?r[2].replace(/<[^>]+>/g,''):r[2]}`:'Normal'};

function apView(list){const ap=ST.ap,all=list.map(apSite);
  const mw=all.filter(o=>o.sy.some(y=>y.un&&y.lv==='r')),mc=all.filter(o=>!mw.includes(o)&&o.sy.some(y=>y.un&&y.lv==='a'));
  const bad=(o,k)=>LV[o.sy.find(y=>y.k===k).lv]>=3;
  const master=(cls,v,t,L)=>`<button class="master ${cls} ${L.length?'lit':''}" data-act="apmaster" data-v="${v}" ${L.length?'':'disabled'}><b>${t}</b><span>${L.length?`${plural(L.length,'site')} · press to go there`:'Nothing waiting'}</span></button>`;
  const ann=SYS.map(([k,l])=>{const B=all.filter(o=>bad(o,k)),lv=worst(B.map(o=>o.sy.find(y=>y.k===k).lv)),un=B.some(o=>o.sy.find(y=>y.k===k).un);
    return`<button class="an ${B.length?lv:''}${un?' un':''}${ap.f===k?' on':''}" data-act="apf" data-v="${k}" aria-pressed="${ap.f===k}" title="Show only sites with a ${esc(l)} problem">${esc(l)}<b>${B.length||'–'}</b></button>`}).join('');
  const regs=ISOS.map(iso=>{const R=all.filter(o=>o.s.iso===iso).sort((a,b)=>LV[b.lv]-LV[a.lv]||b.un-a.un||a.s.name.localeCompare(b.s.name));if(!R.length)return'';
    const open=R.find(o=>o.s.id===ap.sid),nb=R.filter(o=>LV[o.lv]>=3).length;
    return`<section class="apreg"><h3>${iso}<span>${plural(R.length,'site')}${nb?` · ${nb} lit`:''}</span></h3><div class="apg">${R.map(o=>{const s=o.s,sel=ap.sid===s.id;
      return`<button class="apl ${o.lv}${o.un?' un':''}${sel?' sel':''}${ap.f&&!bad(o,ap.f)?' dim':''}" data-act="apsite" data-v="${s.id}" aria-expanded="${sel}" title="${esc(s.name)}: ${esc(LVL[o.lv])}"><b>${esc(s.name)}</b><span>${s.comms?s.mw.toFixed(0)+' MW':'No data'} · ${s.type}</span><i class="mini" aria-hidden="true">${o.sy.map(y=>`<i class="${y.lv}"></i>`).join('')}</i></button>`}).join('')}</div>${open?apDetail(open):''}</section>`}).join('');
  return`<div class="ap"><div class="aptop">${master('mw','r','MASTER WARNING',mw)}${master('mc','a','MASTER CAUTION',mc)}<div class="annun" role="group" aria-label="Fleet systems">${ann}</div></div>
   ${regs||'<p>No sites match these filters.</p>'}
   <div class="apkey"><span><i class="lamp g"></i>Green or plain: normal</span><span><i class="lamp a"></i>Amber: caution</span><span><i class="lamp r"></i>Red: warning</span><span>Flashing: not acknowledged</span><span><i class="lamp b"></i>Blue: planned</span><span><i class="lamp x"></i>Dashed: no data or no tag</span><span>Bars under each site: ${SYS.map(x=>x[1]).join(' · ')}</span></div></div>`}

function apDetail(o){const s=o.s,ap=ST.ap,y=o.sy.find(y=>y.k===ap.sys);
  return`<div class="apd" id="ap-open"><div class="apd-h"><div><div class="crumb">Fleet › ${esc(s.iso)} › ${esc(s.name)}${y?' › '+esc(y.l):''}</div><h3>${esc(s.name)} <span class="chip">${s.type}</span></h3><p class="mut">${esc(status(s)==='ok'?'Running normally':headline(s))} · ${esc(s.cust)} · ${esc(s.loc)} · ${s.comms?s.mw.toFixed(1)+' of '+Math.round(s.cap)+' MW':'no data'}</p></div>
   <div class="ctrls"><a class="btn sm" href="#site-${s.id}">Open site page</a><button class="btn sm" data-act="apsite" data-v="${s.id}" aria-label="Close ${esc(s.name)}">Close</button></div></div>
   <div class="aps">${o.sy.map(z=>`<button class="apsy ${z.lv}${z.un?' un':''}${ap.sys===z.k?' sel':''}" data-act="apsys" data-v="${z.k}" aria-expanded="${ap.sys===z.k}"><span class="lamp"></span><b>${esc(z.l)}</b><span>${esc(apSum(z))}</span></button>`).join('')}</div>
   ${y?`<div class="ape"><h4>${esc(y.l)} at ${esc(s.name)}</h4><table class="tbl apt"><tbody>${y.rows.map(r=>`<tr><td style="width:22px"><span class="lamp ${r[0]}" title="${LVL[r[0]]}"></span></td><td>${esc(r[1])}</td><td class="num"><b>${r[4]?r[2]:esc(r[2])}</b></td><td class="mut">${esc(r[3])}</td></tr>`).join('')}</tbody></table>
    ${y.k==='gen'?`<div class="units" aria-label="Every unit">${s.units.map(u=>`<span class="u ${u.st}" title="${esc(u.id)} · ${u.st==='run'?'running':u.st}"></span>`).join('')}</div>`:''}
    ${y.al.length?`<h4 style="margin-top:12px">Alarms</h4><div style="margin:2px 0 6px">${escHtml(s)}</div>${y.al.map(a=>`<div class="apa"><span class="sev ${a.sev}">${a.sev}</span><span>${esc(aname(a))} · ${esc(a.eq)}<br><span class="mut">${a.acked?`Acknowledged by ${esc(a.ackBy)} at ${hm(a.ackAt)}`:'Next step: '+esc(aresp(a))}</span></span><span class="num">${a.acked?'':'Waiting '+since(a.t)}</span>${a.acked?'<span></span>':`<button class="btn sm ${a.sev==='Critical'?'redb':'pri'}" data-act="ack" data-v="${a.id}">Acknowledge</button>`}</div>`).join('')}`:''}</div>`:'<p class="aphint">Pick a system to see its equipment.</p>'}</div>`}
