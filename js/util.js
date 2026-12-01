/* ROCC Console · shared helpers and simulated clock.
   Loaded first. Plain scripts (no modules) so the page also works when opened straight from disk. */
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* deterministic random so every load shows the same demo fleet */
let seed=20261130;
const R=()=>(seed=seed*16807%2147483647)/2147483647;

const MIN=60000,HR=3600000,DAY=86400000;
/* simulated clock: always starts at 13:40 today, then runs in real time */
const SIM0=(()=>{const d=new Date();d.setHours(13,40,0,0);return d.getTime()})();
const LOAD=Date.now();
const now=()=>SIM0+(Date.now()-LOAD);
const at=(d,h,m=0)=>{const x=new Date(SIM0);x.setDate(x.getDate()+d);x.setHours(h,m,0,0);return x.getTime()};

const hm=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const hms=ms=>new Date(ms).toLocaleTimeString('en-GB');
const dshort=ms=>new Date(ms).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const dt=ms=>dshort(ms)+' '+hm(ms);
const dur=ms=>{let s=Math.max(0,Math.floor(ms/1000));const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;return h?`${h}h ${String(m).padStart(2,'0')}m`:`${m}m ${String(s).padStart(2,'0')}s`};
const ago=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<60?`${s}s ago`:s<3600?`${Math.floor(s/60)}m ago`:`${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m ago`};
/* live-updating spans, refreshed every second by tick() */
const since=ms=>`<span data-since="${ms}">${dur(now()-ms)}</span>`;
const until=ms=>`<span data-until="${ms}">${dur(ms-now())}</span>`;
/* deadline text that stays readable once it passes: due(t) → "in 4m 10s", then "overdue by 2m 05s" */
const dueTxt=(ms,fut,past)=>{const r=ms-now();return(r>0?fut:past).replace('{d}',dur(Math.abs(r)))};
const due=(ms,fut='in {d}',past='overdue by {d}')=>`<span data-due="${ms}" data-fut="${esc(fut)}" data-past="${esc(past)}">${dueTxt(ms,fut,past)}</span>`;
const weekStart=ms=>{const d=new Date(ms);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
const toLocalInput=ms=>{const d=new Date(ms);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)};
const plural=(n,w,p)=>`${n} ${n===1?w:(p||w+'s')}`;

const SEVR={Critical:0,High:1,Medium:2,Low:3};
const SEVS=['Critical','High','Medium','Low'];

let toastT;
function toast(m){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.append(t)}t.textContent=m;clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),3800)}

function download(name,text,type='text/csv'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const toCSV=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n');
