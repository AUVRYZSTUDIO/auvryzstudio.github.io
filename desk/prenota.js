/* Auvryz Desk: pagina pubblica di prenotazione online */
(function(){
'use strict';
const CFG=window.AUVRYZ||{},PR=window.DeskProfili,P=PR.P,pad=PR.pad,tmin=PR.tmin;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=new URLSearchParams(location.search).get('l')||'';
const CLOUD=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&slug);
const dayKey=d=>{d=new Date(d);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const money=n=>(+n||0).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const DOW=['dom','lun','mar','mer','gio','ven','sab'];
const persone=n=>n+(n==1?' persona':' persone');

/* ---------- archivio: cloud (funzione pubblica) o locale (prova) ---------- */
const Cloud={
  url:a=>CFG.supabaseUrl.replace(/\/$/,'')+'/functions/v1/desk-ai/public/'+encodeURIComponent(slug)+'/'+a,
  async call(a,body){const r=await fetch(this.url(a),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok&&!j.messaggio)throw new Error(j.errore||'Servizio non disponibile');return j},
  async info(){const j=await this.call('info');if(j.errore)throw new Error(j.errore);return j},
  async times(date,o){const j=await this.call('availability',{date,service:o.service,people:o.people,operator:o.operator});
    if(!j.disponibile)return {list:[],msg:j.messaggio||'Nessun orario libero.'};
    const seen=new Map();(j.orari_liberi||[]).forEach(s=>{const [t,op]=String(s).split(' con ');if(!seen.has(t))seen.set(t,op||'')});return {list:[...seen].map(([time,op])=>({time,op}))}},
  async book(b){return this.call('booking',b)}
};
const Local={
  S:window.DeskStore,
  async info(){await this.S.init();this.t=await this.S.tenant();if(!this.t)throw new Error('Apri prima il portale Auvryz Desk in questo browser e scegli un tipo di attività.');
    this.res=await this.S.list('resources');this.svcs=await this.S.list('services');this.bks=await this.S.list('bookings');
    const p=P[this.t.type];return {name:this.t.name,type:this.t.type,address:this.t.address,phone:this.t.phone,hours:this.t.hours&&Object.keys(this.t.hours).length?this.t.hours:p.hours,
      services:p.kind==='staff'?this.svcs.filter(s=>s.minutes):[],operators:p.kind==='staff'?this.res.map(r=>r.name):[]}},
  async times(date,o){
    this.bks=await this.S.list('bookings');const p=P[this.t.type],d=new Date(date+'T00:00'),h=(this.t.hours&&Object.keys(this.t.hours).length?this.t.hours:p.hours)[d.getDay()]||[];
    if(!h.length)return {list:[],msg:'Chiuso in questo giorno.'};
    let res=this.res.slice().sort((a,b)=>(a.sort??0)-(b.sort??0)),mins=p.stay||30;
    if(p.kind==='staff'){const s=this.svcs.find(x=>x.name===o.service);mins=s?.minutes||30;if(o.operator)res=res.filter(r=>r.name===o.operator)}
    else res=res.filter(r=>(r.seats||0)>=(o.people||2)).sort((a,b)=>a.seats-b.seats);
    const out=[];h.forEach(([a,b])=>{for(let m=tmin(a);m+(p.kind==='table'?60:mins)<=tmin(b);m+=p.slot){const s=new Date(d);s.setHours(0,m,0,0);if(s.getTime()<Date.now()+15*60000)continue;const e=s.getTime()+mins*60000;
      const r=res.find(r=>!this.bks.some(x=>x.resource_id===r.id&&x.status!=='annullata'&&x.status!=='no-show'&&s.getTime()<new Date(x.start).getTime()+x.minutes*60000&&e>new Date(x.start).getTime()));
      if(r)out.push({time:pad(Math.floor(m/60)%24)+':'+pad(m%60),op:p.kind==='staff'?r.name:'',rid:r.id,mins})}});
    return {list:out,msg:out.length?'':'Nessun orario libero in questo giorno.'}},
  async book(b){const p=P[this.t.type];const r=await this.times(b.date,b);const slot=r.list.find(x=>x.time===b.time);if(!slot)return {ok:false,messaggio:'Questo orario non è più libero, scegline un altro.'};
    const s=new Date(b.date+'T00:00');s.setHours(0,tmin(b.time),0,0);const svc=this.svcs.find(x=>x.name===b.service);
    const cust=(await this.S.list('customers')).find(c=>String(c.phone||'').replace(/\D/g,'').endsWith(b.phone.replace(/\D/g,'').slice(-9)))||await this.S.insert('customers',{name:b.name,phone:b.phone,notes:''});
    await this.S.insert('bookings',{name:b.name,phone:b.phone,customer_id:cust.id,resource_id:slot.rid,service_id:svc?.id||null,start:s.toISOString(),minutes:slot.mins,people:p.kind==='table'?b.people:null,status:'confermata',source:'sito',notes:b.notes||'',price:svc?.price??null});
    return {ok:true,messaggio:'Prenotato.'}}
};
const API=CLOUD?Cloud:Local;

/* ---------- interfaccia ---------- */
const st={info:null,kind:'staff',service:null,operator:'',people:2,date:null,time:null,op:''};
function err(m){const e=$('#err');e.hidden=!m;e.textContent=m||''}
async function boot(){
  try{st.info=await API.info()}catch(e){err(e.message||'Pagina non disponibile.');$('#f').hidden=true;$('#bar').hidden=true;return}
  const i=st.info;st.kind=P[i.type]?.kind||'staff';$('#demoNote').hidden=CLOUD;
  document.title='Prenota da '+i.name;$('#bizName').textContent=i.name;$('#logo').textContent=(i.name||'·').trim()[0].toUpperCase();
  $('#bizInfo').textContent=[i.address,i.phone].filter(Boolean).join(' · ')||'Prenotazione online';
  if(st.kind==='staff'){
    $('#s1t').textContent='Cosa ti serve?';
    $('#s1b').innerHTML=`<div class="opts" role="group" aria-label="Servizio">${i.services.map((s,k)=>`<button type="button" class="opt" data-s="${k}" aria-pressed="false"><span>${esc(s.name)}<small>${s.minutes} min</small></span><b>${money(s.price)}</b></button>`).join('')}</div>
      ${i.operators.length>1?`<p class="muted" style="margin:16px 0 8px">Con chi?</p><div class="chips" role="group" aria-label="Operatore"><button type="button" class="chip" data-o="" aria-pressed="true">Primo libero</button>${i.operators.map(o=>`<button type="button" class="chip" data-o="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`:''}`;
    document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-s]').forEach(x=>x.setAttribute('aria-pressed',x===b));st.service=i.services[+b.dataset.s].name;open(2);refreshTimes()});
    document.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-o]').forEach(x=>x.setAttribute('aria-pressed',x===b));st.operator=b.dataset.o;refreshTimes()});
  }else{
    $('#s1t').textContent='Quante persone?';
    $('#s1b').innerHTML=`<div class="ppl"><button type="button" id="pm" aria-label="Meno">−</button><b id="pn" aria-live="polite">2</b><button type="button" id="pp" aria-label="Più">+</button><span class="muted" id="pl">persone</span></div><p class="muted" style="margin:12px 0 0">Per gruppi oltre 12 persone chiamaci.</p>`;
    const set=n=>{st.people=Math.max(1,Math.min(12,n));$('#pn').textContent=st.people;$('#pl').textContent=st.people==1?'persona':'persone';open(2);refreshTimes()};
    $('#pm').onclick=()=>set(st.people-1);$('#pp').onclick=()=>set(st.people+1);open(2);
  }
  const days=$('#days');const today=new Date();today.setHours(0,0,0,0);
  for(let k=0;k<21;k++){const d=new Date(today);d.setDate(d.getDate()+k);const closed=!((i.hours||{})[d.getDay()]||[]).length;
    days.insertAdjacentHTML('beforeend',`<button type="button" class="day" data-d="${dayKey(d)}" aria-pressed="false" ${closed?'disabled aria-label="Chiuso"':''}><small>${k===0?'oggi':k===1?'domani':DOW[d.getDay()]}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('it-IT',{month:'short'})}</small></button>`)}
  days.querySelectorAll('.day').forEach(b=>b.onclick=()=>{days.querySelectorAll('.day').forEach(x=>x.setAttribute('aria-pressed',x===b));st.date=b.dataset.d;open(3);refreshTimes()});
  ['#nm','#ph','#pv'].forEach(s=>$(s).addEventListener('input',sum));$('#pv').addEventListener('change',sum);
  $('#go').onclick=confirm;sum();
}
function open(n){for(let k=1;k<=4;k++)if(k<=n)$('#s'+k).classList.remove('off')}
let seq=0;
async function refreshTimes(){
  st.time=null;sum();if(!st.date||(st.kind==='staff'&&!st.service))return;
  const my=++seq,box=$('#times');box.innerHTML='<p class="muted">Cerco gli orari liberi…</p>';$('#tMsg').hidden=true;
  try{const r=await API.times(st.date,{service:st.service,people:st.people,operator:st.operator});if(my!==seq)return;
    box.innerHTML=r.list.map(x=>`<button type="button" class="time" data-t="${x.time}" data-op="${esc(x.op||'')}" aria-pressed="false">${x.time}</button>`).join('');
    if(!r.list.length){$('#tMsg').hidden=false;$('#tMsg').textContent=r.msg||'Nessun orario libero: prova un altro giorno.'}
    box.querySelectorAll('.time').forEach(b=>b.onclick=()=>{box.querySelectorAll('.time').forEach(x=>x.setAttribute('aria-pressed',x===b));st.time=b.dataset.t;st.op=b.dataset.op;open(4);sum();$('#s4').scrollIntoView({behavior:'smooth',block:'nearest'})});
  }catch(e){box.innerHTML='';$('#tMsg').hidden=false;$('#tMsg').textContent='Non riesco a caricare gli orari. Riprova tra poco o chiamaci.'}
}
function what(){return st.kind==='staff'?(st.service||'')+(st.operator?' con '+st.operator:st.op?' con '+st.op:''):persone(st.people)}
function sum(){
  const ready=st.date&&st.time&&(st.kind!=='staff'||st.service)&&$('#nm').value.trim().length>1&&$('#ph').value.replace(/\D/g,'').length>=8&&$('#pv').checked;
  const d=st.date?new Date(st.date+'T00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'}):'';
  $('#sum').innerHTML=st.date&&st.time?`<b>${esc(what())}</b>${d} alle ${st.time}`:st.service||st.kind==='table'?`<b>${esc(what())}</b>Scegli giorno e orario`:'<b>Scegli cosa prenotare</b>';
  $('#go').disabled=!ready;
}
async function confirm(){
  err('');const go=$('#go');go.disabled=true;go.textContent='Invio…';
  const body={name:$('#nm').value.trim(),phone:$('#ph').value.trim(),notes:$('#nt').value.trim(),date:st.date,time:st.time,service:st.service,people:st.people,operator:st.operator||st.op||undefined,privacy:$('#pv').checked,website:$('#website').value};
  try{const r=await API.book(body);
    if(!r.ok){err(r.messaggio||'Non è stato possibile prenotare.');go.textContent='Conferma';refreshTimes();return}
    const d=new Date(st.date+'T00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
    $('#f').hidden=true;$('#bar').hidden=true;$('#done').hidden=false;
    $('#dS').textContent=`Ti aspettiamo ${d} alle ${st.time}.`;
    $('#dC').innerHTML=`<div><span class="muted">Dove</span><b>${esc(st.info.name)}</b></div><div><span class="muted">Quando</span><b>${esc(d)}, ${st.time}</b></div><div><span class="muted">${st.kind==='staff'?'Servizio':'Persone'}</span><b>${esc(what())}</b></div><div><span class="muted">Nome</span><b>${esc(body.name)}</b></div>`;
    $('#dCall').href='tel:'+String(st.info.phone||'').replace(/[^\d+]/g,'');$('#dCall').hidden=!st.info.phone;
    $('#dIcs').onclick=()=>ics(body);scrollTo(0,0);
  }catch(e){err('Problema di connessione: riprova o chiamaci.');go.textContent='Conferma';go.disabled=false}
}
function ics(b){const s=new Date(b.date+'T00:00');s.setHours(0,tmin(b.time),0,0);const mins=st.kind==='staff'?(st.info.services.find(x=>x.name===b.service)?.minutes||30):90;const e=new Date(s.getTime()+mins*60000);
  const f=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const x=v=>String(v||'').replace(/[,;\\]/g,m=>'\\'+m);
  const txt=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Auvryz Desk//IT','BEGIN:VEVENT','UID:'+Date.now()+'@auvryz-desk','DTSTAMP:'+f(new Date()),'DTSTART:'+f(s),'DTEND:'+f(e),'SUMMARY:'+x(st.info.name+' · '+what()),'LOCATION:'+x(st.info.address||''),'END:VEVENT','END:VCALENDAR'].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download='prenotazione.ics';a.click()}
boot();
})();
