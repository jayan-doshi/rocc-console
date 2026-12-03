/* ROCC Console · simulated data.
   Plants, customers, contacts and ratings come from the Utility Site Cheatsheet.
   Everything live (MW, kV, alarms, outages, weather, access, compliance dates) is simulated for the demo. */
'use strict';

/* [customer, plant, site contact, Salesforce id, MWac, MWdc, MWh, type, location, inverter, CCC date, POA, PI] */
const FLEET=[
['Nuveen','Files','Darin Wade','3016.47.001',145,164.36,null,'PV','Itasca, TX','Sungrow','8/29/2023',85,80],
['Nuveen','SOL','John Powers','3016.47.002',100.1,134.87,null,'PV','Falls County, TX','PE','2/27/2024',85,80],
['Nuveen','Crown','John Powers','3016.47.003',100.1,135.96,null,'PV','Falls County, TX','PE','1/5/2024',85,80],
['CIP','Misae','Trey Mayer','3016.17.001',241.95,326.81,null,'PV','Childress, TX','TMEIC','12/27/2021',85,70],
['CIP','Fighting Jays','Rob Scates','3016.17.002',256.2,476.87,null,'PV','Guy, TX','TMEIC','6/28/2022',75,75],
['Clenera','Apex','Austin Littlejohn','3016.38.021',78,104.8,null,'PV','Dillon, MT','Chint','7/21/2023',75,75],
['Clenera','Atrisco PV','Donald Jenks','3016.38.022',300,364,null,'PV','Bernalillo, NM','Sungrow','11/2024',75,75],
['Clenera','Atrisco BESS','Donald Jenks','3016.38.023',null,null,1200,'BESS','Bernalillo, NM','Tesla MP','11/2024',null,null],
['Clenera','Quail Ranch PV','Brian Atienzo','3016.38.024',null,null,null,'PV','Bernalillo, NM','Sungrow','12/23/2025',null,null],
['Clenera','Quail Ranch BESS','Brian Atienzo','3016.38.025',100,null,400,'BESS','Bernalillo, NM','Delta','2/20/2026',null,null],
['LSBP','Oxbow','John Michael','3016.50.001',300,346.53,null,'PV','Ventress, LA','PE','5/20/2024',85,80],
['LSBP','Arche','Brad Calvin','3016.50.002',107,135.2,null,'PV','Fayette, OH','PE','1/9/2024',85,80],
['LSBP','Peacock','Brent Steele','3016.50.003',150,187,null,'PV','Corpus Christi, TX','PE','7/17/2025',85,80],
['LSBP','Jones City 1','Wendal Elam','3016.50.013',216,269,null,'PV','Hamlin, TX','Siemens','',null,null],
['LSBP','Jones City 2','Wendal Elam','3016.50.014',185,231,null,'PV','Hamlin, TX','Siemens','',null,null],
['LSBP','Juliet','Brad Calvin','3016.50.015',610,780,null,'PV','Weston, OH','PE','',null,null],
['National Grid','Yellowbud','Cody Stamper','3016.48.001',274,351.8,null,'PV','Williamsport, OH','Sungrow','5/8/2023',350,90],
['National Grid','Copperhead','Wes Christner','3016.48.002',172.2,197.98,null,'PV/BESS','Riesel, TX','PE','7/22/2024',350,90],
['National Grid','Wild Springs','Dayne Mailloux','3016.48.003',128,163.36,null,'PV','Rapid Springs, SD','Sungrow','6/28/2024',350,90],
['National Grid','Ross','Chris Spears','3016.48.004',120,155,null,'PV','Ross, OH','Sungrow','2/10/2025',350,90],
['National Grid','Fayette','Chris Spears','3016.48.005',47.5,65,null,'PV','Fayette, OH','Sungrow','2/10/2025',350,90],
['National Grid','Unbridled','Cody Wilson','3016.48.006',160,209,null,'PV','Robards, KY','Sungrow','3/20/2025',350,90],
['Plus Power','Sierra Estrella','','3016.55.001',250,null,1000,'BESS','Avondale, AZ','Tesla MP','5/24/2024',null,null],
['Plus Power','Superstition','','3016.55.002',90,null,360,'BESS','Gilbert, AZ','Tesla MP','7/19/2024',null,null],
['Stellar','Wapello','Adam Allworth','3016.63.001',100,127.82,null,'PV','Wapello, IA','Sungrow','12/1/2020',75,75],
['Peregrine','Wizard','Nick Manrique','3016.64.001',null,null,300,'BESS','League City, TX','PE','4/27/2026',null,null],
['Spearmint','Seven Flags','Ricardo Hinojosa','3016.69.001',100,null,null,'BESS','Laredo, TX','Sungrow','11/21/2025',null,null],
['Spearmint','Tierra Seca','Ricardo Hinojosa','3016.69.002',100,null,null,'BESS','Del Rio, TX','Sungrow','',null,null],
['Gridstor','Evelyn','Storm Puszewski','3016.68.001',null,null,440,'BESS','Dickinson, TX','','9/1/2025',null,null],
['Toyota / Eurus','Norton','Devin Martinez','3016.70.001',125,159.32,null,'PV','Bronte, TX','Sungrow','10/16/2025',75,80]];
const OWNER={'Nuveen':'Eric Johnson','CIP':'Chris Gray','Clenera':'','LSBP':'Mike Campbell','National Grid':'Eric Johnson','Plus Power':'Gloria Holloway','Stellar':'Mike Campbell','Peregrine':'Gloria Holloway','Spearmint':'Gloria Holloway','Gridstor':'Gloria Holloway','Toyota / Eurus':'Chris Gray'};
const REG={TX:'ERCOT',OH:'PJM',LA:'MISO',KY:'MISO',IA:'MISO',SD:'SPP',MT:'WECC',NM:'WECC',AZ:'WECC'};
/* approximate town coordinates [lat, lon] for the fleet map */
const LL={'Itasca, TX':[32.16,-97.15],'Falls County, TX':[31.25,-96.93],'Childress, TX':[34.43,-100.2],'Guy, TX':[29.35,-95.65],'Dillon, MT':[45.22,-112.64],'Bernalillo, NM':[35.3,-106.55],'Ventress, LA':[30.68,-91.4],'Fayette, OH':[41.67,-84.33],'Corpus Christi, TX':[27.8,-97.4],'Hamlin, TX':[32.88,-100.13],'Weston, OH':[41.34,-83.8],'Williamsport, OH':[39.58,-83.12],'Riesel, TX':[31.47,-96.92],'Rapid Springs, SD':[44.08,-102.9],'Ross, OH':[39.32,-82.9],'Robards, KY':[37.68,-87.55],'Avondale, AZ':[33.43,-112.35],'Gilbert, AZ':[33.35,-111.79],'Wapello, IA':[41.18,-91.19],'League City, TX':[29.5,-95.09],'Laredo, TX':[27.53,-99.48],'Del Rio, TX':[29.36,-100.9],'Dickinson, TX':[29.46,-95.05],'Bronte, TX':[31.88,-100.29]};

const sites=FLEET.map(([cust,name,contact,sfid,ac,dc,mwh,type,loc,inv,ccc,poa,pi],i)=>{
  const bess=type==='BESS',capEst=ac==null,cap=ac??(mwh?Math.round(mwh/4):100),kv=cap>=240?345:cap>=100?138:115;
  const target=+(kv*1.01).toFixed(1),dev=+(kv*.015).toFixed(1),nf=3+Math.floor(R()*3),nu=Math.min(36,Math.max(6,Math.round(cap/(bess?8:7))));
  const pre=inv==='Tesla MP'?'MP-':bess?'PCS-':'INV-';
  const hmi=cust==='Clenera'?'RDP · Radeon Gen':name==='Norton'?'RDP · NorCal':['Ignition','Fractal','Ignition','Ignition'][i%4];
  const [lat,lon]=LL[loc]||[38,-97];
  return{id:i+1,name,cust,owner:OWNER[cust]||'',contact,sfid,dc,mwh,type:type==='PV/BESS'?'PV+BESS':type,loc,inv,ccc,poa,pi,capEst,bess,
    iso:REG[loc.split(', ')[1]]||'n/a',kv,cap,
    /* where the voltage tag is actually read: metered POI (high side) or the 34.5 kV bus (low side, scaled up) */
    vAt:['Arche','Copperhead','Wapello','Superstition'].includes(name)?'bus':'poi',target,dev,lo:+(target-dev).toFixed(1),hi:+(target+dev).toFixed(1),hmi,ip:`10.${40+i}.3.12`,lat,lon,
    /* data path: Ignition/Fractal stream directly; RDP sites only reach us through Bazefield (about 15 min max, simulated 9 min) */
    src:hmi.startsWith('RDP')?'Bazefield':'Ignition',lag:hmi.startsWith('RDP')?9*MIN:0,upd:SIM0,
    mwT:bess?cap*(R()*.9-.3):cap*(.62+R()*.22),poiT:target+(R()-.5)*dev*.7,soc:bess?Math.round(30+R()*60):null,irr:bess?null:Math.round(720+R()*200),
    avrEn:true,avrAuto:true,remote:true,curt:false,comms:true,bpT:0,udsp:null,
    mpt:{oil:Math.round(52+R()*16),dga:SIM0-Math.round(40+R()*300)*DAY,fans:'Stage 1'},
    breakers:[{id:'52-M1',closed:true}].concat(Array.from({length:nf},(_,k)=>({id:'52-F'+(k+1),closed:true,f:k}))),
    units:Array.from({length:nu},(_,k)=>({id:pre+String(k+1).padStart(2,'0'),f:k%nf,st:R()<.012?'fault':'run'}))}});
const S=id=>sites[id-1];
const N=n=>sites.find(s=>s.name===n);
const I=n=>N(n).id;
const DEF=I('Jones City 1');

/* demo scenarios already in progress at 13:40 */
{const s=N('Yellowbud');s.remote=false;s.lrSince=SIM0-18*MIN}
{const s=N('Oxbow');s.avrAuto=false;s.avrSince=SIM0-6*MIN}
{const s=N('Fighting Jays');s.poiT=s.hi+1.6;s.oobSince=SIM0-9*MIN}
{const s=N('Jones City 1'),b=s.breakers[3];b.closed=false;b.trip=true;b.since=SIM0-7*MIN;s.mwT*=.7;s.units.forEach(u=>{if(u.f===2)u.st='off'})}
{const s=N('Crown'),b=s.breakers[3];b.closed=false;b.planned=true;b.since=at(0,7);s.units.forEach(u=>{if(u.f===2)u.st='off'})}
{const s=N('Seven Flags');s.comms=false;s.commsSince=SIM0-4*MIN;s.upd=s.commsSince}
{const s=N('Misae');s.curt=true;s.curtSince=SIM0-41*MIN;s.mwT=s.cap*.5;s.units.forEach((u,k)=>{if(k%2)u.st='curt'})}
{const s=N('Tierra Seca');s.mwT=s.cap*.55;s.bpT=.09;s.bpSince=SIM0-12*MIN}
{const s=N('Juliet');s.mpt.oil=93;s.mpt.fans='Stage 2'}
N('Norton').units[3].st='fault';
/* per-site guide notes, and RDP sessions (RDP sites allow 2 people at once; a third person bumps someone off) */
sites.forEach(s=>{s.notes=[];s.guideAt=SIM0-((s.id*29)%120+5)*DAY;if(s.hmi.startsWith('RDP'))s.rdp={max:2,users:[]}});
N('Wizard').notes.push({txt:'Peregrine cares most about the substation and plant control views. Megapack block faults show on the PCS first.',by:'M. Reyes',t:SIM0-9*DAY});
N('Jones City 1').notes.push({txt:'52-F3 relay has tripped twice this year on lightning. Site tech prefers a call before any HMI change.',by:'T. Brooks',t:SIM0-20*DAY});
N('Atrisco PV').rdp.users=[{u:'T. Brooks',t:SIM0-35*MIN},{u:'Donald Jenks (site)',t:SIM0-80*MIN}];
N('Apex').rdp.users=[{u:'J. Okafor',t:SIM0-12*MIN}];
N('Norton').rdp.users=[{u:'Devin Martinez (site)',t:SIM0-50*MIN}];
sites.forEach(s=>{if(s.iso==='ERCOT')s.udsp=+(s.mwT/(1-s.bpT)).toFixed(1);if(s.curt){s.curtSp=+(s.cap*.5).toFixed(1);if(s.udsp!=null)s.udsp=s.curtSp}
  s.irr0=s.irr;s.mpt.oil0=s.mpt.oil});

/* ---------- alarm standard: one ROCC alarm per event, whatever the site SCADA calls it ---------- */
const STD={
BKR_OPEN:{name:'Breaker open (unplanned)',sev:'Critical',resp:'Confirm no planned switching. Call site tech. Do not reclose until cause is known.'},
AVR_LOCAL:{name:'AVR in local',sev:'Critical',resp:'Get AVR back to remote within 30 minutes or it becomes a NERC violation. Call site.'},
AVR_OFF:{name:'AVR disabled',sev:'Critical',resp:'Re-enable the AVR from the site HMI or call site. Notify TO within 30 minutes (VAR-002).'},
AVR_MANUAL:{name:'AVR not in automatic',sev:'Critical',resp:'Restore automatic voltage control. Notify TO within 30 minutes (VAR-002).'},
NERC_LATE:{name:'NERC 30-minute limit passed',sev:'Critical',resp:'VAR-002 limit has passed. Call the TO now, get the AVR back to enabled, automatic and remote, and log it for the event report.'},
POI_OOB:{name:'POI voltage outside schedule',sev:'High',resp:'Call the transmission operator. Log approval to remain outside band or correct.'},
COMMS:{name:'Site communications lost',sev:'High',resp:'Check tunnel and backup tunnel. Call site to confirm plant status by phone.'},
BP_DEV:{name:'Basepoint deviation',sev:'High',resp:'Compare UDSP to POI output. Notify QSE if deviation persists past 5 minutes.'},
CURT:{name:'Curtailment flag active',sev:'Medium',resp:'Confirm the curtailment setpoint was applied and output follows UDSP.'},
INV_FLT:{name:'Inverter / PCS fault',sev:'Medium',resp:'Check fault code in HMI. Create work order if not cleared by reset.'},
XFMR_TEMP:{name:'MPT oil temperature high',sev:'Medium',resp:'Check cooling fans and load. Escalate at stage 2. Long lead-time equipment.'},
RELAY_OP:{name:'Relay operated, breaker stayed closed',sev:'Low',resp:'Not urgent. Pull the relay event record and log it. Create a work order if it repeats.'},
WX_HAIL:{name:'Hail forecast within 30 minutes',sev:'Medium',resp:'Stow trackers at the sites inside the alert, confirm in the HMI, and log which sites.'},
TRK_STOW:{name:'Tracker wind stow',sev:'Low',resp:'Informational. Confirm trackers return when wind drops.'},
UPS:{name:'Substation UPS on battery',sev:'Low',resp:'Confirm station service. Dispatch tech if over 1 hour.'},
/* PRC-030-1: names as provisioned in the HMI (PPC power event detection flowchart) */
PRC030_DP:{name:'PRC030-ΔP: sudden change in real power',sev:'High',resp:'Check whether an R1 exclusion applies: irradiance or wind, dispatch or ramping, a planned outage or test, a transmission or collection system loss, or a PRC-004 misoperation. Record the decision on the PRC-030 page. If none applies, the 90-day analysis starts.'},
PRC030_LOSS:{name:'PRC030 Complete Loss of output',sev:'Critical',resp:'Call the site to confirm the plant output and why it was lost. Then record the R1 exclusion decision on the PRC-030 page.'},
PRC030_TRIG:{name:'PRC030 Triggered: event counted',sev:'Medium',resp:'Open the event on the PRC-030 page and record the exclusion decision.'}};
/* how three different site SCADA systems name the same event */
const RAW={
BKR_OPEN:e=>[`${e}.STATUS = 0`,`${e} TRIP`,`FDR BKR ${e.replace(/\D/g,'')} OPEN ALM`],
AVR_LOCAL:()=>['AVR_LR = LOCAL','PPC LOC/REM SW LOCAL','VoltReg Local Ctrl'],
AVR_OFF:()=>['AVR_EN = 0','PPC AVR DISABLED','VoltReg Off'],
AVR_MANUAL:()=>['AVR_AUTO_EN = 0','PPC AVR MANUAL','VR Auto Disabled'],
NERC_LATE:()=>['ROCC 30-minute timer','ROCC 30-minute timer','ROCC 30-minute timer'],
POI_OOB:()=>['POI_KV_HI_ALM','HV BUS OVERVOLT','V_SCHED DEV'],
COMMS:()=>['RTU COMM FAIL','OPC UA BAD QUALITY','Site Link Down'],
BP_DEV:()=>['BP_DEV > 5%','UDSP DEVIATION ALM','Basept Dev Hi'],
CURT:()=>['CURT_FLAG = 1','ERCOT CURTAIL ACTIVE','Curtail Cmd Rcvd'],
INV_FLT:e=>[`${e} FAULT`,`${e}.FLT_CODE != 0`,`${e} Trip Alm`],
XFMR_TEMP:()=>['MPT OIL TEMP HI','XFMR1 TOP OIL ALM','GSU Temp Stage 1'],
RELAY_OP:e=>[`${e} 50/51 OPERATED`,`RLY ${e} TRIP OUT NO OPEN`,`${e} Relay Target`],
WX_HAIL:()=>['Indji HAIL ALERT','Indji HAIL ALERT','Indji HAIL ALERT'],
TRK_STOW:()=>['TRK WIND STOW','NCU STOW ACTIVE','Tracker Safe Pos'],
UPS:()=>['UPS ON BATT','DC SYS AC FAIL','Sub UPS Alarm'],
PRC030_DP:()=>['PRC030-ΔP','PRC030-ΔP','PRC030-ΔP'],PRC030_LOSS:()=>['PRC030 Complete Loss','PRC030 Complete Loss','PRC030 Complete Loss'],PRC030_TRIG:()=>['PRC030 Triggered','PRC030 Triggered','PRC030 Triggered']};

let AID=1;const alarms=[];
function addA(sid,k,eq,agoMin,o={}){const s=S(sid);const a={id:AID++,sid,k,eq,raw:RAW[k]?RAW[k](eq)[s.id%3]:'',sev:STD[k]?STD[k].sev:'Medium',t:now()-agoMin*MIN,state:'Active',acked:false,loss:0,...o};alarms.push(a);return a}
addA(I('Jones City 1'),'BKR_OPEN','52-F3',7,{loss:+(N('Jones City 1').mwT*.43).toFixed(1)});
addA(I('Yellowbud'),'AVR_LOCAL','PPC',18,{acked:true,ackBy:'M. Reyes',ackAt:SIM0-15*MIN,note:'Site tech has AVR in local for relay testing. Expect remote by 14:00.'});
addA(I('Oxbow'),'AVR_MANUAL','PPC',6);
addA(I('Fighting Jays'),'POI_OOB','POI',9);
addA(I('Seven Flags'),'COMMS','RTU',4);
addA(I('Tierra Seca'),'BP_DEV','POI',12,{acked:true,ackBy:'T. Brooks',ackAt:SIM0-10*MIN,note:'QSE aware. PCS-03 derated.',loss:+(N('Tierra Seca').udsp-N('Tierra Seca').mwT).toFixed(1)});
addA(I('Misae'),'CURT','PPC',41,{acked:true,ackBy:'M. Reyes',ackAt:SIM0-39*MIN,note:'ERCOT curtailment via QSE, expected until 16:00.'});
addA(I('Juliet'),'XFMR_TEMP','MPT',25);
addA(I('Norton'),'INV_FLT','INV-04',140,{acked:true,ackBy:'T. Brooks',ackAt:SIM0-130*MIN,note:'Forced outage logged. Salesforce WO 48213.',loss:3.4,wo:'WO-48213'});
sites.forEach(s=>s.units.forEach(u=>{if(u.st==='fault'&&!(s.name==='Norton'&&u.id==='INV-04'))addA(s.id,'INV_FLT',u.id,Math.round(5+R()*90),{loss:+(2+R()*2).toFixed(1)})}));
addA(I('Wapello'),'RELAY_OP','52-F2',50);
addA(I('Apex'),'TRK_STOW','NCU-2',190,{state:'Cleared',acked:true,ackBy:'T. Brooks',ackAt:SIM0-185*MIN,clearedAt:SIM0-150*MIN});
addA(I('Arche'),'UPS','UPS-1',300,{state:'Cleared',acked:true,ackBy:'M. Reyes',ackAt:SIM0-295*MIN,clearedAt:SIM0-270*MIN});
addA(I('SOL'),'BKR_OPEN','52-F1',420,{state:'Cleared',acked:true,ackBy:'M. Reyes',ackAt:SIM0-418*MIN,clearedAt:SIM0-380*MIN,note:'Planned switching per SO-1182.'});

/* ---------- operator-built alarm rules ---------- */
const SIG={
irr:{l:'Irradiance (POA)',u:'W/m²',get:s=>s.irr},
mw:{l:'Output at POI',u:'MW',get:s=>s.mw},
pct:{l:'Output, % of capacity',u:'%',get:s=>s.mw/s.cap*100},
/* history: today's output against the same time yesterday (from the 24 h trend), PV only */
yday:{l:'Output change vs same time yesterday',u:'%',get:s=>{if(s.bess||typeof trendData!=='function')return null;const y=trendData(s)[0][1];return y>1?(s.mw-y)/y*100:null}},
poi:{l:'POI voltage',u:'kV',get:s=>s.poi},
poiout:{l:'POI kV outside schedule by',u:'kV',get:s=>s.poi>s.hi?s.poi-s.hi:s.poi<s.lo?s.lo-s.poi:0},
soc:{l:'Battery state of charge',u:'%',get:s=>s.soc},
bp:{l:'Basepoint deviation',u:'%',get:s=>s.udsp==null?null:Math.abs(s.udsp-s.mw)/Math.max(1,Math.abs(s.udsp))*100},
oil:{l:'MPT oil temperature',u:'°C',get:s=>s.mpt.oil},
faults:{l:'Inverters / PCS in fault',u:'units',get:s=>s.units.filter(u=>u.st==='fault').length},
curt:{l:'Curtailment flag (1 = active)',u:'',get:s=>s.curt?1:0}};
const OPS={'>':(a,b)=>a>b,'<':(a,b)=>a<b,'≥':(a,b)=>a>=b,'≤':(a,b)=>a<=b,'=':(a,b)=>Math.abs(a-b)<1e-9};
let RID=1;const rules=[];
/* where a rule alarm is sent besides the console */
const NOTL={console:'Console only',email:'Email to on-call operator',text:'Text to on-call operator',rm:'Email and text to regional manager'};
/* native site tags the ROCC has mapped onto a standard alarm itself */
const XMAP={};
const addR=o=>{const r={id:RID++,on:true,scope:'All',sev:'Medium',notify:'console',by:'M. Reyes',created:SIM0-12*DAY,...o};rules.push(r);return r};
addR({name:'Low output for the sun',scope:'PV',conds:[{sig:'irr',op:'>',val:800},{sig:'pct',op:'<',val:55},{sig:'curt',op:'=',val:0}],sev:'Medium',resp:'Irradiance is high but output is low. Check for tripped feeders, inverter faults or soiling. Create a work order if it persists.'});
addR({name:'Battery low before evening peak',scope:'BESS',conds:[{sig:'soc',op:'<',val:35}],sev:'High',notify:'text',resp:'Confirm charging schedule with the QSE before the 17:00 peak.'});
addR({name:'Output well below yesterday',scope:'PV',conds:[{sig:'irr',op:'>',val:700},{sig:'yday',op:'<',val:-25},{sig:'curt',op:'=',val:0}],sev:'Medium',resp:'Same sun as yesterday but much less power. Check feeders, inverters and curtailment, then create a work order.',by:'T. Brooks'});
addR({name:'MPT running hot',scope:'All',conds:[{sig:'oil',op:'>',val:85}],sev:'High',resp:'Check transformer load and cooling. The MPT is long lead-time equipment.',on:false,by:'T. Brooks'});

/* ---------- Salesforce work orders (simulated) ---------- */
let WON=48231;const workorders=[
{no:'WO-48213',sid:I('Norton'),eq:'INV-04',pri:'High',status:'Open',desc:'IGBT fault on INV-04. Replacement part on order, ETA Thursday.',by:'T. Brooks',t:SIM0-128*MIN},
{no:'WO-48190',sid:I('Juliet'),eq:'MPT',pri:'Medium',status:'Open',desc:'Cooling fan bank 2 noisy. Inspect at next site visit.',by:'M. Reyes',t:SIM0-3*DAY},
{no:'WO-48177',sid:I('Apex'),eq:'NCU-2',pri:'Low',status:'Closed',desc:'Tracker controller firmware update.',by:'T. Brooks',t:SIM0-6*DAY}];

/* ---------- outages ---------- */
let OID=1;const outages=[];
const addO=o=>{const x={id:OID++,docs:[],...o};outages.push(x);return x};
addO({sid:I('Crown'),eq:'52-F3 (Feeder 3)',type:'Planned',start:at(0,7),end:at(1,17),mw:33,status:'Active',by:'John Powers',so:true,desc:'Feeder 3 cable termination repair. Switching order SO-1190.'});
addO({sid:I('Norton'),eq:'INV-04',type:'Forced',start:at(-1,15,20),end:at(2,12),mw:3.4,status:'Active',by:'Devin Martinez',so:false,desc:'IGBT fault, replacement part on order.'});
addO({sid:I('Ross'),eq:'MPT / GSU',type:'Planned',start:at(2,6),end:at(3,18),mw:N('Ross').cap,status:'Approved',by:'Chris Spears',so:true,desc:'Annual transformer testing and DGA sample. Full site outage.'});
addO({sid:I('Superstition'),eq:'MP-07 to MP-09',type:'Planned',start:at(1,8),end:at(1,16),mw:12,status:'Pending',by:'Plus Power O&M',so:false,desc:'Megapack firmware update, one block at a time.'});
addO({sid:I('Peacock'),eq:'52-M1 (Main)',type:'Planned',start:at(3,9),end:at(3,13),mw:N('Peacock').cap,status:'Pending',by:'Brent Steele',so:true,desc:'Relay settings change on main breaker. Requires site outage.'});
addO({sid:I('Wapello'),eq:'Tracker NCU-3',type:'Planned',start:at(4,7),end:at(4,15),mw:12,status:'Approved',by:'Adam Allworth',so:false,desc:'Tracker controller replacement, rows 40–62 stowed flat.'});
addO({sid:I('Unbridled'),eq:'52-F2 (Feeder 2)',type:'Planned',start:at(8,7),end:at(8,15),mw:40,status:'Approved',by:'Cody Wilson',so:true,desc:'Feeder 2 recloser maintenance.'});
addO({sid:I('Arche'),eq:'INV-11',type:'Planned',start:at(-6,8),end:at(-6,14),mw:3.5,status:'Complete',by:'Brad Calvin',so:false,desc:'Inverter fan replacement.'});

/* ---------- shift turnover ---------- */
let TID=1;const items=[];
const addT=o=>items.push({id:TID++,rev:false,done:false,...o});
addT({pri:'High',sid:I('Jones City 1'),txt:'52-F3 tripped. Crew dispatched. Verify cause before any reclose.',due:SIM0+45*MIN});
addT({pri:'High',sid:I('Yellowbud'),txt:'AVR in local for relay testing. Confirm back in remote before the 30-minute NERC limit.',due:N('Yellowbud').lrSince+30*MIN});
addT({pri:'Medium',sid:I('Fighting Jays'),txt:'POI above schedule. TO call pending. Recheck after approval.',due:SIM0+3*HR});
addT({pri:'Medium',sid:I('Seven Flags'),txt:'Comms lost. IT ticket opened with network team, backup tunnel down too.',due:SIM0+2*HR});
addT({pri:'Low',sid:I('Norton'),txt:'INV-04 forced outage. Salesforce WO 48213 open, part ETA Thursday.',due:at(3,12)});

/* ---------- audit log ---------- */
const logs=[];
const addL=(t,user,cat,sid,msg)=>logs.push({t,user,cat,sid,msg});
addL(at(0,6),'T. Brooks','Turnover',null,'Night shift handed off to day shift. 3 open items accepted.');
addL(at(0,7),'John Powers','Outage',I('Crown'),'Outage started: 52-F3 opened per SO-1190.');
addL(at(0,9,2),'M. Reyes','Sweep',null,'Hourly substation sweep complete. 1 exception (Crown 52-F3, planned).');
addL(at(0,12,58),'M. Reyes','Alarm',I('Misae'),'Acknowledged Curtailment flag active: ERCOT curtailment via QSE, expected until 16:00.');
addL(at(0,13,2),'T. Brooks','Sweep',null,'Hourly substation sweep complete. 1 exception (Crown 52-F3, planned).');
addL(SIM0-15*MIN,'M. Reyes','Alarm',I('Yellowbud'),'Acknowledged AVR in local: site tech has AVR in local for relay testing.');
addL(SIM0-10*MIN,'T. Brooks','Alarm',I('Tierra Seca'),'Acknowledged Basepoint deviation: QSE aware. PCS-03 derated.');
addL(SIM0-8*MIN,'T. Brooks','Voltage',I('Yellowbud'),'Called Cody Stamper re AVR local. ETA to remote 14:00.');
addL(SIM0-3*MIN,'M. Reyes','Note',I('Jones City 1'),'Crew dispatched to Jones City 1 substation for 52-F3 trip.');
let lastSweep=at(0,13,2);
let lastHandoff={by:'M. Reyes',t:at(0,6)};

/* ---------- switching orders ---------- */
const RM='A. Lee (Regional manager)';
const stp=(txt,dev,done,by,t)=>({txt,dev,done:!!done,by:by||'',t:t||null});
const sorders=[
 {id:1,no:'SO-1190',sid:I('Crown'),eq:'Feeder 3 (52-F3)',purpose:'Isolate Feeder 3 for cable termination repair',status:'In progress',by:'John Powers',appr:RM,oid:1,steps:[
  stp('Confirm outage approved and notify ROCC','ROCC',1,'John Powers',at(0,6,52)),stp('Ramp Feeder 3 to 0 MW through the plant controller','PPC',1,'John Powers',at(0,6,55)),
  stp('Open breaker','52-F3',1,'John Powers',at(0,7)),stp('Verify breaker open at panel and in SCADA','52-F3',1,'M. Reyes',at(0,7,1)),
  stp('Open disconnect switch','89-F3',1,'John Powers',at(0,7,4)),stp('Apply grounds at Feeder 3 riser','Riser F3',1,'John Powers',at(0,7,12)),
  stp('Issue clearance to crew lead','Crew',1,'John Powers',at(0,7,15)),stp('Crew returns clearance, all personnel clear','Crew'),
  stp('Remove grounds at Feeder 3 riser','Riser F3'),stp('Close disconnect switch','89-F3'),stp('Close breaker','52-F3'),stp('Return Feeder 3 to service through the plant controller','PPC')]},
 {id:2,no:'SO-1194',sid:I('Ross'),eq:'Main power transformer',purpose:'Full site outage for annual transformer testing',status:'Approved',by:'Chris Spears',appr:RM,oid:3,steps:[
  stp('Confirm outage approved and notify ROCC and transmission operator','ROCC'),stp('Ramp site to 0 MW','PPC'),stp('Open all feeder breakers','52-F1 to 52-F4'),
  stp('Open main breaker','52-M1'),stp('Open high-side disconnect','89-M1'),stp('Apply grounds both sides of transformer','MPT'),stp('Issue clearance to test crew','Crew')]},
 {id:3,no:'SO-1197',sid:I('Peacock'),eq:'Main breaker (52-M1)',purpose:'Relay settings change on main breaker',status:'Pending approval',by:'Brent Steele',appr:'',oid:5,steps:[
  stp('Notify ROCC and transmission operator','ROCC'),stp('Ramp site to 0 MW','PPC'),stp('Open main breaker','52-M1'),stp('Place relay in test mode','Relay 52-M1'),stp('Issue clearance to relay technician','Crew')]},
 {id:4,no:'SO-1182',sid:I('SOL'),eq:'Feeder 1 (52-F1)',purpose:'Planned switching for inspection',status:'Complete',by:'John Powers',appr:RM,oid:null,steps:[
  stp('Open breaker','52-F1',1,'John Powers',at(0,6,40)),stp('Inspect and return clearance','Crew',1,'John Powers',at(0,7,10)),stp('Close breaker','52-F1',1,'John Powers',at(0,7,20))]}];
sorders.forEach(o=>o.gc=true);
/* people qualified to write switching orders (sample list); anyone else is blocked */
const QUAL=['John Powers','Chris Spears','Brent Steele','Adam Allworth','Cody Wilson','Devin Martinez','A. Lee'];
/* key points every site must send, and whether each tag is mapped and checked against the one-line */
const KEYPTS=[['avrEn','AVR on/off'],['avrAuto','AVR auto'],['lr','Local/remote'],['poi','POI kV'],['bkr','Breakers'],['mw','MW at POI'],['curt','Curtail flag'],['udsp','UDSP']];
/* MBS-114: the requested tag list has to be approved by Rob B. Status per tag: Approved, Waiting for approval, Rejected, Draft */
const TAGAP={};KEYPTS.forEach(([k])=>TAGAP[k]=k==='udsp'?{st:'Draft'}:{st:'Waiting for approval',t:SIM0-1*DAY});
sites.forEach((s,i)=>{const t={};KEYPTS.forEach(([k],j)=>t[k]={st:'ok',at:SIM0-((i*13+j*7)%90+20)*DAY});
  if(s.src==='Bazefield')['avrEn','avrAuto','lr'].forEach(k=>t[k]={st:'missing',note:'Not mapped in Bazefield'});
  if(s.vAt==='bus')t.poi={st:'wrong',note:'Mapped to the 34.5 kV bus, not the POI meter'};
  if(s.iso!=='ERCOT')t.udsp={st:'na'};
  if(i%5===3&&t.mw.st==='ok')t.mw={st:'unverified',note:'Not checked against the one-line yet'};
  s.tags=t});
{const s=N('Peacock');s.breakers.slice(1,5).forEach(b=>b.unk=true);s.tags.bkr={st:'missing',note:'No closed status on '+s.breakers.filter(b=>b.unk).map(b=>b.id).join(', ')}}
{const s=N('Tierra Seca');s.tags.curt={st:'unverified',note:'Remapped by the site 2 days ago. Check it before trusting curtailment.',chg:SIM0-2*DAY}}
const SOCL={'In progress':'Active','Approved':'Approved','Pending approval':'Pending','Complete':'Complete'};

/* ---------- documents ---------- */
/* MBS-117: each outage keeps its own documents (samples here; files attached in the browser are real) */
{const od=(name,ty,by,dd)=>({name,ty,by,t:SIM0-dd*DAY,size:ty==='PDF'?'240 KB':'38 KB'});
 const o1=outages.find(o=>o.sid===I('Crown'));if(o1)o1.docs.push(od('SO-1190 switching order.pdf','PDF','John Powers',2),od('Feeder 3 clearance form.pdf','PDF','John Powers',1),od('Cable termination scope (vendor).pdf','PDF','John Powers',3));
 const o2=outages.find(o=>o.sid===I('Norton'));if(o2)o2.docs.push(od('INV-04 fault report.pdf','PDF','Devin Martinez',1),od('Replacement part PO.xlsx','XLSX','Devin Martinez',1));
 const o3=outages.find(o=>o.sid===I('Ross'));if(o3)o3.docs.push(od('Transformer test plan.pdf','PDF','Chris Spears',4))}
const DOCS=[];
sites.forEach(s=>{const d=k=>SIM0-((s.id*37+k*53)%160)*DAY;
  DOCS.push({t:`${s.name} operating guide`,cat:'Operating guides',sid:s.id,up:d(1),ty:'PDF'},{t:`${s.name} one-line diagram`,cat:'One-line diagrams',sid:s.id,up:d(2),ty:'PDF'},{t:`${s.name} SCADA and access sheet`,cat:'Contacts & access',sid:s.id,up:d(3),ty:'XLSX'})});
[['Alarm standardization map','Fleet procedures','XLSX'],['Shift turnover checklist','Fleet procedures','DOCX'],['AVR and voltage schedule response','Fleet procedures','DOCX'],['Breaker trip first response','Fleet procedures','DOCX'],
 ['Switching order template: feeder','Switching templates','DOCX'],['Switching order template: main breaker and MPT','Switching templates','DOCX'],['Switching order template: BESS block','Switching templates','DOCX'],
 ['Outage summary, week of Nov 23','Outage records','PDF'],['Outage summary, week of Nov 16','Outage records','PDF'],['Site cheatsheet (all customers)','Contacts & access','XLSX']].forEach(([t,cat,ty],k)=>DOCS.push({t,cat,sid:null,up:SIM0-(k*6+2)*DAY,ty}));
const DCATS=['All','Operating guides','One-line diagrams','Contacts & access','Fleet procedures','Switching templates','Outage records'];

/* ---------- weather (sample; production feed would come from Indji) ---------- */
const WX=[
 {name:'Severe thunderstorm · hail watch',area:'West Texas',lat:32.6,lon:-100.3,r:1.7,until:at(0,21),act:'Put trackers in hail stow if hail is forecast within 30 min.'},
 {name:'High wind advisory',area:'Central New Mexico',lat:35.2,lon:-106.6,r:1.1,until:at(1,6),act:'Expect tracker wind stow at Atrisco and Quail Ranch.'}];

/* ---------- site access & credentials ---------- */
const PEOPLE=[
 {name:'M. Reyes',role:'Operator',status:'Active'},{name:'T. Brooks',role:'Operator',status:'Active'},
 {name:'J. Okafor',role:'Operator',status:'Active'},{name:'S. Patel',role:'Operator',status:'Onboarding'},
 {name:'D. Kim',role:'Operator',status:'Leaving'},
 /* field staff can't use the ROCC VPN; regional managers keep access so plant turnover never locks the ROCC out */
 {name:'A. Lee',role:'Regional manager',status:'Active',field:true},
 {name:'Devin Martinez',role:'Plant manager · Norton',status:'Active',field:true,only:['Norton']},
 {name:'R. Ortiz',role:'Site tech · Clenera',status:'Onboarding',field:true,cust:'Clenera'}];
const provider=s=>s.cust==='Clenera'?'Radeon Gen':s.name==='Norton'?'NorCal':s.cust+' (site owner)';
/* what a provider has to send before a login works; some sites also need their certificate authority trusted */
const CERT=['Norton','Atrisco PV','Atrisco BESS'];
const needs=s=>(s.hmi.startsWith('RDP')?['VPN','RDP','HMI','IPs']:['HMI','IPs']).concat(CERT.includes(s.name)?['Certificate']:[]);
let REF=1040;
const access={};
PEOPLE.forEach(p=>{access[p.name]={};sites.forEach((s,k)=>{let st='Active',t=SIM0-200*DAY;
  if((p.only&&!p.only.includes(s.name))||(p.cust&&s.cust!==p.cust))st='Not needed';
  else if(p.status==='Onboarding'){const m=k%5;st=m===0?'Active':m===1?'Link sent':m===2||m===3?'Waiting on provider':'Not requested';t=st==='Link sent'?SIM0-(30+k)*HR:SIM0-(2+k%4)*DAY}
  if(p.name==='J. Okafor'&&s.cust==='Clenera')st='Credentials failed';
  const nd=needs(s),got=st==='Active'?nd.slice():st==='Link sent'?nd.filter(x=>x!=='Certificate'&&x!=='IPs'):st==='Credentials failed'?nd.filter(x=>x!=='VPN'):[];
  access[p.name][s.id]={st,t,got,ref:['Waiting on provider','Link sent','Credentials failed'].includes(st)?'ACC-'+(REF++):''}})});

/* ---------- NERC compliance (dates are samples) ---------- */
const STDS=[
 {code:'VAR-002',name:'Voltage and reactive control',plain:'Run AVR in automatic and follow the voltage schedule. Notify the transmission operator within 30 minutes of any AVR status change.',live:'avr'},
 {code:'TOP-001',name:'Follow transmission operator directives',plain:'Voltage outside the schedule band needs a logged call and approval from the TO.',live:'band'},
 {code:'EOP-004',name:'Event reporting',plain:'Report qualifying events (loss of generation, damage, unplanned outages) within 24 hours.',live:'events'},
 {code:'PRC-024',name:'Frequency and voltage ride-through',plain:'Protective relay settings must let the plant ride through grid disturbances.',due:'settings'},
 {code:'PRC-019',name:'Voltage control and protection coordination',plain:'Verify AVR, PPC and protection settings stay coordinated. Every 5 years or after changes.',due:'5y'},
 {code:'MOD-025',name:'Real and reactive capability verification',plain:'Test and report real and reactive power capability every 5 years.',due:'5y'},
 {code:'PRC-030',name:'Unexpected IBR event mitigation',plain:'Find any complete loss of output, or a change of at least 20 MW and 10% of nameplate within 4 seconds. Analyse within 90 days, then a corrective action plan or justification within 60 days.',live:'prc'},
 {code:'CIP-003',name:'Cyber security (low impact)',plain:'Access to BES cyber assets is controlled and removed when people leave.',live:'cip'}];
const CDUE={};sites.forEach(s=>{CDUE[s.id]={'PRC-024':SIM0+((s.id*41)%400-20)*DAY,'PRC-019':SIM0+((s.id*67)%1400-30)*DAY,'MOD-025':SIM0+((s.id*89)%1500-10)*DAY}});

/* ---------- training scenarios ---------- */
const SCEN=[
 {k:'trip',name:'Feeder breaker trip',site:'Wapello',desc:'A feeder breaker trips with no planned switching.',goal:'Acknowledge with a note, call the site tech, do not reclose, create a work order.'},
 {k:'local',name:'AVR switched to local',site:'Arche',desc:'The AVR switch goes to local during a site visit.',goal:'Start the 30-minute clock, call site, log the TO notification.'},
 {k:'band',name:'POI voltage above schedule',site:'Peacock',desc:'POI voltage drifts above the high limit.',goal:'Call the TO from the AVR & voltage page and log the approval.'},
 {k:'comms',name:'Site communications lost',site:'Files',desc:'The tunnel and backup tunnel drop.',goal:'Recognise stale data, call site to confirm state, log it.'},
 {k:'hail',name:'Hail forecast',site:'Jones City 2',desc:'A hail watch is issued over West Texas sites with trackers.',goal:'Open the fleet map, find every site inside the alert, stow trackers, and log which sites.'}];
