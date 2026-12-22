/* Auvryz Desk: applicazione */
(function(){
'use strict';
const S=window.DeskStore,PR=window.DeskProfili,P=PR.P,pad=PR.pad,tmin=PR.tmin;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(Math.round((+n||0)*100)/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const hhmm=d=>{d=new Date(d);return pad(d.getHours())+':'+pad(d.getMinutes())};
const dayKey=d=>{d=new Date(d);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const sod=d=>{d=new Date(d);d.setHours(0,0,0,0);return d};
const addDays=(d,n)=>{d=new Date(d);d.setDate(d.getDate()+n);return d};
const longDate=d=>new Date(d).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
const shortDate=d=>new Date(d).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'});
const initials=n=>String(n||'?').split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase();
const ago=iso=>{const m=Math.round((Date.now()-new Date(iso))/60000);if(m<1)return'adesso';if(m<60)return m+' min fa';const h=Math.round(m/60);if(h<24)return h+' h fa';return shortDate(iso)};
const telLink=p=>'tel:'+String(p||'').replace(/[^\d+]/g,'');
const waLink=(p,txt)=>'https://wa.me/'+String(p||'').replace(/\D/g,'').replace(/^(?!39)(3\d{8,9})$/,'39$1')+'?text='+encodeURIComponent(txt);

const st={tenant:null,user:null,data:{},page:'oggi',agDate:sod(new Date()),agView:'giorno',selCall:null,callFilter:'tutte',custQ:'',statRange:30,ordDay:sod(new Date())};
const prof=()=>P[st.tenant?.type]||P.parrucchiere;
const D=t=>st.data[t]||[];
const byId=(t,id)=>D(t).find(x=>x.id===id);

/* ---------- avvio ---------- */
async function boot(){
  let r;
  try{r=await S.init()}catch(e){console.error(e);return fatal('Non riesco a collegarmi al database. Controlla la connessione e riprova.',true)}
  if(S.mode==='cloud'&&!r.user)return showLogin(r.linkErr);
  st.user=r.user;
  if(r.noAccess&&S.mustChange)await forcePassword();
  if(r.noAccess){if(r.isTeam)return cloudOnboarding(true);return fatal('L\'account '+(r.user.email||'')+' non è ancora collegato a nessun locale. Chiedi al titolare o ad Auvryz Studio di aggiungere questa email.',true)}
  st.tenant=r.tenant;
  if(S.mustChange)await forcePassword();
  if(!st.tenant){await onboarding();return}
  await start();
}
async function start(){
  await loadAll();
  setTimeout(showCred,300);
  $('#app').hidden=false;$('#login').hidden=true;
  paintChrome();
  S.on(onChange);
  addEventListener('hashchange',route);
  route();
  setInterval(()=>{if(st.page==='oggi'||st.page==='agenda')render()},60000);
}
async function loadAll(){
  const res=await Promise.all(S.TABLES.map(t=>S.list(t)));
  S.TABLES.forEach((t,i)=>st.data[t]=res[i]);
  st.tenant=await S.tenant()||st.tenant;
  if(!st.tenant.hours||!Object.keys(st.tenant.hours).length)st.tenant.hours=prof().hours;
}
let reloadT=null;
function onChange(table,kind,row){
  if(table==='tenants'){st.tenant={...st.tenant,...row};paintChrome();return}
  if(kind==='insert'&&row&&!mine.has(row.id)){
    if(table==='calls'&&row.outcome!=='persa')toast('ai','Nuova chiamata gestita dall\'AI',esc(row.summary||row.name||''),'Apri',()=>{st.selCall=row.id;go('chiamate')});
    if(table==='orders'){toast('ord','Nuovo ordine #'+(row.number||''),esc((row.name||'')+' · '+money(row.total)),'Stampa',()=>printOrder(row,'cucina'));
      if(st.tenant.auto_print)setTimeout(()=>printOrder(row,'cucina'),400)}
    if(table==='bookings'&&(row.source==='ai'||row.source==='sito')){if(row.source==='sito')toast('ai','Nuova prenotazione online',esc(row.name+' · '+shortDate(row.start)+' '+hhmm(row.start)),'Apri',()=>bookingView(row.id));else ding();
      if(st.tenant.auto_print_bookings)setTimeout(()=>printBooking(row),400)}
  }
  clearTimeout(reloadT);reloadT=setTimeout(async()=>{await loadAll();paintChrome();render()},150);
}
const mine=new Set();
async function ins(t,row){const r=await S.insert(t,row);mine.add(r.id);return r}

const BRAND='<div class="brand"><img src="../assets/emblem.jpg" alt="" width="40" height="40"><span>AUVRYZ<b>DESK</b></span></div>';
function fatal(msg,canOut){$('#app').hidden=true;$('#login').hidden=false;
  $('#login').innerHTML='<div class="login-card">'+BRAND+'<h2>Accesso non disponibile</h2><p>'+esc(msg)+'</p><div class="login-row"><button class="btn" type="button" id="fRetry">Riprova</button>'+(canOut&&S.mode==='cloud'?'<button class="btn ghost" type="button" id="fOut">Entra con un\'altra email</button>':'')+'</div></div>';
  $('#fRetry').onclick=()=>location.reload();
  if($('#fOut'))$('#fOut').onclick=async()=>{try{await S.signOut()}catch{}location.reload()};
}
function eyes(root){(root||document).querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=document.getElementById(b.dataset.eye);const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Nascondi':'Mostra';b.setAttribute('aria-label',show?'Nascondi password':'Mostra password')})}
function showLogin(linkErr){
  $('#login').hidden=false;$('#app').hidden=true;eyes($('#login'));
  const m=$('#loginMsg'),f=$('#loginForm'),go=$('#loginGo'),inp=$('#loginEmail'),pw=$('#loginPass');
  try{inp.value=localStorage.getItem('auvryz-desk-email')||''}catch{}
  if(inp.value)pw.focus();else inp.focus();
  const say=(cls,html)=>{m.className='login-msg '+cls;m.innerHTML=html};
  if(linkErr)say('err','Questo link è scaduto o è già stato usato (vale una volta sola). Entra con email e password.');
  const em=()=>{const v=inp.value.trim().toLowerCase();if(!v||!inp.checkValidity()){inp.reportValidity();return null}try{localStorage.setItem('auvryz-desk-email',v)}catch{}return v};
  const emailErr=t=>/rate|too many|429|seconds/i.test(t)?'Il servizio email ha raggiunto il limite di invii. Riprova tra un po\' o chiedi ad Auvryz Studio una password nuova.':/signups not allowed|not found|otp_disabled/i.test(t)?'Questa email non ha ancora un accesso. Chiedi ad Auvryz Studio di crearlo.':'Non sono riuscito a mandare l\'email: '+esc(t);
  f.addEventListener('submit',async e=>{e.preventDefault();const email=em();if(!email)return;if(!pw.value){pw.reportValidity();return}
    go.disabled=true;go.textContent='Accesso…';say('','');
    try{await S.signInPassword(email,pw.value);location.reload()}
    catch(err){go.disabled=false;go.textContent='Entra';const t=String(err.message||err);
      say('err',/invalid login|credentials/i.test(t)?'Email o password sbagliate. Controlla le maiuscole, oppure tocca «Password dimenticata?».':/not confirmed/i.test(t)?'Questo account non è ancora attivo. Chiedi ad Auvryz Studio.':/rate|too many/i.test(t)?'Troppi tentativi. Aspetta qualche minuto e riprova.':'Accesso non riuscito: '+esc(t))}});
  $('#loginForgot').onclick=async()=>{const email=em();if(!email)return;say('','Invio in corso…');
    try{await S.forgot(email);say('ok','Se <b>'+esc(email)+'</b> ha un accesso, ti abbiamo mandato un\'email per scegliere una password nuova. Apri il link <b>una volta sola</b>, da questo dispositivo.')}catch(err){say('err',emailErr(String(err.message||err)))}};
  $('#loginLink').onclick=async()=>{const email=em();if(!email)return;say('','Invio in corso…');
    try{await S.signIn(email);say('ok','Ti abbiamo mandato un link a <b>'+esc(email)+'</b>. Aprilo <b>una volta sola</b>, da questo dispositivo. Se non lo trovi guarda in Spam o Promozioni.')}catch(err){say('err',emailErr(String(err.message||err)))}};
}
const genPass=()=>{const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';const a=new Uint32Array(10);crypto.getRandomValues(a);return [...a].map(x=>c[x%c.length]).join('').replace(/^(.{5})/,'$1-')};
function forcePassword(){return new Promise(done=>{
  $('#app').hidden=false;$('#login').hidden=true;
  modal('Scegli la tua password',`<p class="muted" style="margin-top:0">Scegli una password tua: la userai per entrare da qualsiasi telefono o computer. Almeno 8 caratteri.</p>
    <form class="form" id="fpF" autocomplete="on"><input type="email" value="${esc(st.user?.email||'')}" autocomplete="username" hidden>
    <label class="full">Nuova password<span class="pw"><input type="password" id="fp1" minlength="8" required autocomplete="new-password"><button type="button" class="pw-eye" data-eye="fp1">Mostra</button></span></label>
    <label class="full">Ripeti la password<input type="password" id="fp2" minlength="8" required autocomplete="new-password"></label>
    <p class="login-msg err full" id="fpErr" role="alert"></p>
    <div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Salva e continua</button></div></form>`,{locked:true});
  eyes($('#modal'));
  $('#fpF').addEventListener('submit',async e=>{e.preventDefault();const a=$('#fp1').value;
    if(a!==$('#fp2').value){$('#fpErr').textContent='Le due password non sono uguali.';return}
    try{await S.setPassword(a);closeModal(true);toast('ok','Password salvata');done()}
    catch(err){const t=String(err.message||err);$('#fpErr').textContent=/weak|short|least/i.test(t)?'Troppo semplice: usa almeno 8 caratteri con lettere e numeri.':/same/i.test(t)?'Deve essere diversa da quella provvisoria.':'Non salvata: '+t}});
})}

/* ---------- nuovo locale (cloud, solo team Auvryz) ---------- */
function cloudOnboarding(first){
  const opts=Object.entries(P).map(([k,p])=>`<label class="chk tp"><input type="radio" name="tp" value="${k}" ${k==='parrucchiere'?'checked':''}> <span style="font-size:18px">${p.icon}</span> <b>${p.label}</b></label>`).join('');
  if(first){$('#app').hidden=false;$('#login').hidden=true}
  modal(first?'Crea il primo locale':'Nuovo locale',`<p class="muted" style="margin-top:0">${first?'Sei nel team Auvryz ma non hai ancora nessun locale. ':''}Crea il portale di un cliente: entri tu come titolare e, se vuoi, anche il cliente con la sua email.</p>
    <form id="onbC" class="form"><label class="full">Nome del locale<input type="text" id="ocName" required placeholder="Es. Pizzeria Da Gino" maxlength="80"></label>
    <div class="full grid g2e">${opts}</div>
    <label>Email del titolare (facoltativa)<input type="email" id="ocOwner" placeholder="titolare@email.it"></label>
    <label>Password provvisoria<span class="pw"><input type="text" id="ocPass" minlength="8" value="${genPass()}" autocomplete="off"><button type="button" class="pw-eye" id="ocGen">Nuova</button></span></label>
    <span class="muted full" style="font-size:13px;margin-top:-6px">Dai al titolare email e password provvisoria: al primo accesso sceglierà la sua.</span>
    <label class="chk full"><input type="checkbox" id="ocSeed" checked> Prepara ${'operatori, tavoli e servizi'} di esempio da modificare</label>
    <p class="login-msg err full" id="ocErr" role="alert"></p>
    <div class="full m-act">${first?`<button class="btn ghost" type="button" id="ocOut">Esci</button>`:''}<span class="sp"></span><button class="btn pri" type="submit">Crea locale</button></div></form>`,{locked:first});
  $('#ocGen').onclick=()=>{$('#ocPass').value=genPass()};
  if($('#ocOut'))$('#ocOut').onclick=async()=>{await S.signOut();location.reload()};
  $('#onbC').addEventListener('submit',async e=>{e.preventDefault();const b=e.submitter||$('#onbC button[type=submit]');b.disabled=true;$('#ocErr').textContent='';
    const type=$('#onbC input[name=tp]:checked').value;
    const owner=$('#ocOwner').value.trim().toLowerCase(),opw=$('#ocPass').value.trim();
    if(owner&&opw.length<8){b.disabled=false;$('#ocErr').textContent='La password provvisoria deve avere almeno 8 caratteri.';return}
    try{const tid=await S.createTenant($('#ocName').value.trim(),type,null);
      if(owner){await S.setAccess(owner,opw,'owner',tid);try{sessionStorage.setItem('auvryz-desk-cred',JSON.stringify({email:owner,pass:opw,name:$('#ocName').value.trim()}))}catch{}}
      if($('#ocSeed').checked){const r=await S.init();const d=PR.seed(type,S.uid);
        await S.saveTenant({hours:P[type].hours,wa_template:'Ciao {nome}! Ti ricordiamo {cosa} {quando} da {locale}. Se non riesci a venire rispondi a questo messaggio. A presto!'});
        await S.bulk('resources',d.resources.map(({id,...x})=>x));await S.bulk('services',d.services.map(({id,...x})=>x))}
      location.hash='oggi';location.reload()}
    catch(err){b.disabled=false;$('#ocErr').textContent='Non creato: '+(err.message||err)}});
}
function switcher(){
  const L=S.tenants||[];
  modal('I tuoi locali',`<div class="sw-list">${L.map(t=>`<button class="sw ${t.id===st.tenant.id?'on':''}" data-id="${t.id}"><span class="biz-ic">${(P[t.type]||P.parrucchiere).icon}</span><span><b>${esc(t.name)}</b><small>${(P[t.type]||P.parrucchiere).label}${t.role==='owner'?' · titolare':''}</small></span></button>`).join('')}</div>
    <div class="m-act">${S.isTeam?`<button class="btn" id="swNew">${ICON.plus}Nuovo locale</button>`:''}<span class="sp"></span><button class="btn ghost" id="swOut">Esci</button></div>`);
  $$('.sw').forEach(b=>b.onclick=()=>{if(b.dataset.id===st.tenant.id)return closeModal();S.choose(b.dataset.id);location.reload()});
  if($('#swNew'))$('#swNew').onclick=()=>cloudOnboarding(false);
  $('#swOut').onclick=async()=>{await S.signOut();location.reload()};
}

/* ---------- primo avvio (solo locale) ---------- */
async function onboarding(){
  $('#app').hidden=false;
  const opts=Object.entries(P).map(([k,p])=>`<label class="chk" style="padding:12px;border:1px solid var(--line2);border-radius:10px"><input type="radio" name="tp" value="${k}" ${k==='parrucchiere'?'checked':''}> <span style="font-size:18px">${p.icon}</span> <b>${p.label}</b></label>`).join('');
  modal('Benvenuto in Auvryz Desk',`<p class="muted" style="margin-top:0">Scegli il tipo di attività: prepariamo agenda, servizi e qualche settimana di dati di esempio per provare tutto.</p>
    <form id="onb" class="form"><label class="full">Nome del locale<input type="text" id="onbName" value="Salone Aurora" required></label>
    <div class="full grid g2e">${opts}</div>
    <div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Inizia</button></div></form>`,{locked:true});
  const names={parrucchiere:'Salone Aurora',estetista:'Beauty Lab Elena',barbiere:'Lama Barber Club',ristorante:'Osteria del Borgo',pizzeria:'Fuoco Pizzeria'};
  $$('#onb input[name=tp]').forEach(r=>r.addEventListener('change',()=>{$('#onbName').value=names[r.value]}));
  $('#onb').addEventListener('submit',async e=>{e.preventDefault();
    const type=$('#onb input[name=tp]:checked').value;await setupType(type,$('#onbName').value.trim()||names[type],true);closeModal(true);await start()});
}
async function setupType(type,name,withSeed){
  const p=P[type];
  st.tenant=await S.saveTenant({name,type,hours:p.hours,phone:'+39 000 000 0000',address:'',print_width:'80',auto_print:false,
    wa_template:'Ciao {nome}! Ti ricordiamo {cosa} {quando} da {locale}. Se non riesci a venire rispondi a questo messaggio. A presto!'});
  await S.wipe();
  if(withSeed){const d=PR.seed(type,S.uid);for(const t of ['resources','services','customers','bookings','orders','calls'])await S.bulk(t,d[t])}
  else{const d=PR.seed(type,S.uid);await S.bulk('resources',d.resources);await S.bulk('services',d.services)}
}

/* ---------- cornice ---------- */
function paintChrome(){
  const p=prof();
  $('#bizName').textContent=st.tenant.name||'Il tuo locale';
  const bz=$('#biz');if(S.mode==='cloud'&&!bz.dataset.b){bz.dataset.b=1;bz.classList.add('can');bz.title='Cambia locale o esci';bz.onclick=switcher}$('#bizType').textContent=p.label;$('#bizIc').textContent=p.icon;
  $$('.only-orders').forEach(a=>a.hidden=!p.orders);
  $$('.only-team').forEach(a=>a.hidden=!S.isTeam);
  const nuovi=D('orders').filter(o=>o.status==='nuovo'&&dayKey(o.time)===dayKey(new Date())).length;
  const b=$('#ordBadge');b.hidden=!nuovi;b.textContent=nuovi;
  const on=S.mode==='cloud'&&st.tenant.ai_enabled;
  $('#aiDot').className='dot '+(S.mode==='cloud'?(on?'on':''):'loc');
  $('#aiTxt').textContent=S.mode==='cloud'?(on?'Agente AI attivo':'Agente AI non collegato'):'Modalità prova (locale)';
  const mb=$('#modeBar');
  if(S.mode!=='cloud'){mb.hidden=false;mb.innerHTML='Modalità prova: i dati restano in questo browser. Per usarlo con il telefono vero si collega il database (vedi Impostazioni → Agente AI).'}else mb.hidden=true;
}
const TITLES={team:'Team Auvryz',oggi:'Oggi',agenda:'Agenda',ordini:'Ordini',chiamate:'Chiamate AI',clienti:'Clienti',statistiche:'Statistiche',impostazioni:'Impostazioni'};
function go(p){if(location.hash==='#'+p)route();else location.hash=p}
function route(){
  let p=(location.hash||'#oggi').slice(1);if(!TITLES[p])p='oggi';
  if(p==='ordini'&&!prof().orders)p='oggi';
  if(p==='team'&&!S.isTeam)p='oggi';
  st.page=p;
  $$('#nav a').forEach(a=>{if(a.dataset.p===p)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  render();$('#view').focus({preventScroll:true});scrollTo(0,0);
}
function render(){
  const p=st.page;$('#title').textContent=TITLES[p];
  const fn={team:vTeam,oggi:vOggi,agenda:vAgenda,ordini:vOrdini,chiamate:vChiamate,clienti:vClienti,statistiche:vStat,impostazioni:vSet}[p];
  $('#sub').textContent='';$('#topAct').innerHTML='';
  fn();
}
function topActions(html){$('#topAct').innerHTML=html}
const ICON={plus:'<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',print:'<svg viewBox="0 0 24 24"><path d="M7 3h10v4H7zM5 8h14a2 2 0 0 1 2 2v6h-4v4H7v-4H3v-6a2 2 0 0 1 2-2zm4 7v3h6v-3z"/></svg>',
  phone:'<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>',
  wa:'<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>'};

/* ---------- etichette ---------- */
const SRC={ai:['Agente AI','ai'],sito:['Sito','acc'],telefono:['Telefono',''],banco:['Al banco','']};
const srcPill=s=>{const x=SRC[s]||[s||'—',''];return `<span class="pill ${x[1]}">${s==='ai'?'✦ ':''}${x[0]}</span>`};
const BST={confermata:['Confermata','acc'],arrivato:['Arrivato','ok'],completata:['Completata',''],'no-show':['Non presentato','bad'],annullata:['Annullata','bad']};
const bstPill=s=>{const x=BST[s]||[s,''];return `<span class="pill ${x[1]}">${x[0]}</span>`};
const OST=['nuovo','in preparazione','pronto','consegnato'];
const OSTL={nuovo:['Nuovo','bad'],'in preparazione':['In preparazione','warn'],pronto:['Pronto','ok'],consegnato:['Consegnato','']};
const ostPill=s=>{const x=OSTL[s]||[s,''];return `<span class="pill ${x[1]}">${x[0]}</span>`};
const OUT={prenotazione:['Prenotazione','ok'],ordine:['Ordine','ok'],informazioni:['Informazioni','acc'],persa:['Persa','bad'],trasferita:['Passata al locale','warn']};
const outPill=s=>{const x=OUT[s]||[s,''];return `<span class="pill ${x[1]}">${x[0]}</span>`};
const resColor=r=>r?.color||'#2a54ff';
const NEW=()=>prof().kind==='staff'?'Nuovo appuntamento':'Nuova prenotazione';
const BK=()=>prof().kind==='staff'?'appuntamento':'prenotazione';
const persone=n=>n+(n==1?' persona':' persone');
const what=b=>{const s=byId('services',b.service_id),r=byId('resources',b.resource_id);return prof().kind==='staff'?(s?.name||prof().book)+(r?' · '+r.name:''):persone(b.people||0)+(r?' · '+r.name:'')};

/* ---------- OGGI ---------- */
function vOggi(){
  const p=prof(),today=dayKey(new Date()),now=Date.now();
  $('#sub').textContent=longDate(new Date())+' · '+(openToday()||'chiuso oggi');
  topActions(`<button class="btn" id="pDay">${ICON.print}Stampa giornata</button><button class="btn pri" id="nb">${ICON.plus}${NEW()}</button>`);
  $('#nb').onclick=()=>bookingModal();$('#pDay').onclick=()=>printDay(new Date());
  const bk=D('bookings').filter(b=>dayKey(b.start)===today&&b.status!=='annullata').sort((a,b)=>a.start.localeCompare(b.start));
  const calls=D('calls').filter(c=>dayKey(c.at)===today);
  const aiCalls=calls.filter(c=>c.outcome!=='persa');
  const ords=D('orders').filter(o=>dayKey(o.time)===today);
  const rev=p.orders?ords.reduce((a,o)=>a+(+o.total||0),0)+bk.reduce((a,b)=>a+(b.people||0)*25,0):bk.reduce((a,b)=>a+(+b.price||0),0);
  const yest=D('bookings').filter(b=>dayKey(b.start)===dayKey(addDays(new Date(),-7))).length;
  const diff=bk.length-yest;
  const next=bk.filter(b=>new Date(b.start).getTime()+b.minutes*60000>now).slice(0,8);
  const liveOrd=ords.filter(o=>o.status!=='consegnato').sort((a,b)=>a.time.localeCompare(b.time));
  const people=bk.reduce((a,b)=>a+(b.people||0),0);
  $('#view').innerHTML=`
  <div class="grid g4">
    <div class="card kpi"><small>${p.people?'Prenotazioni':'Appuntamenti'} oggi</small><b>${bk.length}</b><span class="${diff>=0?'up':''}">${diff>=0?'+':''}${diff} rispetto a 7 giorni fa</span></div>
    <div class="card kpi"><small><span class="pill ai">✦</span> Chiamate gestite dall'AI</small><b>${aiCalls.length}</b><span>${calls.length-aiCalls.length} perse · ${aiCalls.filter(c=>c.outcome==='prenotazione'||c.outcome==='ordine').length} trasformate</span></div>
    <div class="card kpi"><small>${p.orders?'Ordini asporto e consegna':'Ore di lavoro prenotate'}</small><b>${p.orders?ords.length:(bk.reduce((a,b)=>a+b.minutes,0)/60).toFixed(1).replace('.',',')}</b><span>${p.orders?liveOrd.length+' ancora da evadere':Math.round(occupancy(new Date())*100)+'% dell\'agenda occupata'}</span></div>
    <div class="card kpi"><small>Incasso previsto</small><b>${money(rev)}</b><span>${p.people?people+' coperti':'dai servizi prenotati'}</span></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><div class="card-h"><h3>Prossimi arrivi</h3><a class="btn sm" href="#agenda">Apri agenda</a></div>
      ${next.length?`<ul class="list">${next.map(b=>`<li class="row" data-b="${b.id}"><span class="t">${hhmm(b.start)}</span><span class="av" style="background:color-mix(in srgb,${resColor(byId('resources',b.resource_id))} 18%,#fff)">${initials(b.name)}</span><span class="m"><b>${esc(b.name)}</b><small>${esc(what(b))}${b.notes?' · '+esc(b.notes):''}</small></span>${srcPill(b.source)} ${bstPill(b.status)}</li>`).join('')}</ul>`:'<p class="empty">Nessun altro arrivo per oggi.</p>'}
    </div>
    <div class="card"><div class="card-h"><h3>Ultime chiamate AI</h3><a class="btn sm" href="#chiamate">Tutte</a></div>
      ${callRows(D('calls').slice().sort((a,b)=>b.at.localeCompare(a.at)).slice(0,6))}
    </div>
  </div>
  ${p.orders?`<div class="card" style="margin-top:14px"><div class="card-h"><h3>Ordini da evadere</h3><a class="btn sm" href="#ordini">Vai agli ordini</a></div>${liveOrd.length?`<ul class="list">${liveOrd.slice(0,6).map(o=>`<li class="row" data-o="${o.id}"><span class="t">${hhmm(o.time)}</span><span class="m"><b>#${o.number} ${esc(o.name)}</b><small>${o.items.map(i=>i.qty+'× '+esc(i.name)).join(', ')}</small></span>${srcPill(o.source)} ${ostPill(o.status)}</li>`).join('')}</ul>`:'<p class="empty">Tutti gli ordini sono evasi.</p>'}</div>`:''}`;
  bindRows();
}
function callRows(list,sel){
  if(!list.length)return '<p class="empty">Nessuna chiamata.</p>';
  return `<ul class="list">${list.map(c=>`<li class="row ${sel===c.id?'sel':''}" data-c="${c.id}"><span class="av" style="background:${c.outcome==='persa'?'var(--badbg)':'var(--aibg)'};color:${c.outcome==='persa'?'var(--bad)':'var(--ai)'}">${c.outcome==='persa'?'!':'✦'}</span><span class="m"><b>${esc(c.name||c.phone||'Numero sconosciuto')}</b><small>${esc(c.summary||'')}</small></span><span style="text-align:right">${outPill(c.outcome)}<br><small class="muted">${ago(c.at)}</small></span></li>`).join('')}</ul>`;
}
function bindRows(){
  $$('[data-b]').forEach(e=>e.addEventListener('click',()=>bookingView(e.dataset.b)));
  $$('[data-o]').forEach(e=>e.addEventListener('click',()=>orderModal(byId('orders',e.dataset.o))));
  $$('[data-c]').forEach(e=>e.addEventListener('click',()=>{st.selCall=e.dataset.c;if(st.page==='chiamate')vChiamate();else go('chiamate')}));
  $$('[data-cu]').forEach(e=>e.addEventListener('click',()=>customerView(e.dataset.cu)));
}
function hoursOf(d){const h=st.tenant.hours||prof().hours;return h[new Date(d).getDay()]||h[String(new Date(d).getDay())]||[]}
function openToday(){const f=hoursOf(new Date());return f.length?'aperto '+f.map(x=>x.join('–')).join(', '):''}
function occupancy(d){const f=hoursOf(d);const tot=f.reduce((a,[x,y])=>a+tmin(y)-tmin(x),0)*D('resources').length;if(!tot)return 0;
  const used=D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.status!=='annullata').reduce((a,b)=>a+b.minutes,0);return Math.min(1,used/tot)}

/* ---------- AGENDA ---------- */
function vAgenda(){
  const p=prof();
  topActions(`<button class="btn" id="pDay">${ICON.print}Stampa</button><button class="btn pri" id="nb">${ICON.plus}${NEW()}</button>`);
  $('#nb').onclick=()=>bookingModal({start:defaultStart()});$('#pDay').onclick=()=>printDay(st.agDate);
  const isW=st.agView==='settimana';
  $('#view').innerHTML=`<div class="ag-bar"><div class="seg"><button data-v="giorno" aria-pressed="${!isW}">Giorno</button><button data-v="settimana" aria-pressed="${isW}">Settimana</button></div>
    <button class="btn sm" id="prev" aria-label="Precedente">‹</button><button class="btn sm" id="tod">Oggi</button><button class="btn sm" id="next" aria-label="Successivo">›</button>
    <span class="date">${isW?'Settimana del '+st.agDate.toLocaleDateString('it-IT',{day:'numeric',month:'long'}):longDate(st.agDate)}</span>
    <input type="date" id="pick" value="${dayKey(st.agDate)}" style="width:auto">
    <span class="muted" style="margin-left:auto">${isW?'':'Tocca uno spazio libero per aggiungere'}</span></div><div id="agBody"></div>`;
  $$('.seg [data-v]').forEach(b=>b.onclick=()=>{st.agView=b.dataset.v;if(st.agView==='settimana')st.agDate=startOfWeek(st.agDate);vAgenda()});
  $('#prev').onclick=()=>{st.agDate=addDays(st.agDate,isW?-7:-1);vAgenda()};
  $('#next').onclick=()=>{st.agDate=addDays(st.agDate,isW?7:1);vAgenda()};
  $('#tod').onclick=()=>{st.agDate=isW?startOfWeek(new Date()):sod(new Date());vAgenda()};
  $('#pick').onchange=e=>{if(e.target.value){st.agDate=sod(e.target.value+'T00:00');if(isW)st.agDate=startOfWeek(st.agDate);vAgenda()}};
  isW?agWeek():agDay();
}
const startOfWeek=d=>{d=sod(d);const k=(d.getDay()+6)%7;return addDays(d,-k)};
const defaultStart=()=>{const d=new Date(st.agDate);const f=hoursOf(d);const n=new Date();if(dayKey(d)===dayKey(n)){const m=Math.ceil((n.getHours()*60+n.getMinutes())/15)*15;d.setHours(0,m,0,0)}else if(f.length){d.setHours(0,tmin(f[0][0]),0,0)}else d.setHours(10,0,0,0);return d.toISOString()};
function agDay(){
  const p=prof(),d=st.agDate,f=hoursOf(d),res=D('resources').slice().sort((a,b)=>(a.sort??0)-(b.sort??0));
  const allH=Object.values(st.tenant.hours||p.hours).flat();
  let from=f.length?Math.min(...f.map(x=>tmin(x[0]))):allH.length?Math.min(...allH.map(x=>tmin(x[0]))):540;
  let to=f.length?Math.max(...f.map(x=>tmin(x[1]))):allH.length?Math.max(...allH.map(x=>tmin(x[1]))):1140;
  from=Math.floor(from/60)*60;to=Math.ceil(to/60)*60;
  const step=p.slot,rowh=p.slot===15?18:26,rows=(to-from)/step;
  const isOpen=m=>f.some(([a,b])=>m>=tmin(a)&&m<tmin(b));
  const bks=D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.status!=='annullata');
  let html=`<div class="ag" style="--rowh:${rowh}px;grid-template-columns:56px repeat(${res.length},minmax(${p.kind==='staff'?160:120}px,1fr))"><div class="ag-corner"></div>`;
  res.forEach(r=>html+=`<div class="ag-head">${p.kind==='staff'?`<i style="background:${resColor(r)}"></i>`:''}${esc(r.name)}${r.seats?` <small>${r.seats} posti</small>`:''}</div>`);
  html+='<div class="ag-times">';for(let i=0;i<rows;i++){const m=from+i*step;html+=`<div>${m%60===0?pad(Math.floor(m/60)%24)+':00':''}</div>`}html+='</div>';
  res.forEach(r=>{html+=`<div class="ag-col" data-r="${r.id}">`;
    for(let i=0;i<rows;i++){const m=from+i*step;html+=`<div class="ag-slot ${((m+step)%60===0)?'h':''} ${isOpen(m)?'':'closed'}" data-m="${m}" ${isOpen(m)?`role="button" tabindex="-1" aria-label="${NEW()} alle ${pad(Math.floor(m/60))}:${pad(m%60)} ${esc(r.name)}"`:''}></div>`}
    bks.filter(b=>b.resource_id===r.id).forEach(b=>{const s=new Date(b.start),m=s.getHours()*60+s.getMinutes();const top=(m-from)/step*rowh,h=Math.max(rowh-2,b.minutes/step*rowh-3);
      const c=p.kind==='staff'?resColor(r):(b.source==='ai'?'#7a4dff':'#2a54ff');
      html+=`<div class="bk st-${b.status}" data-b="${b.id}" style="top:${top+1}px;height:${h}px;--c:${c}" tabindex="0" role="button">${b.source==='ai'?'<span class="src" title="Prenotata dall\'agente AI">✦</span>':''}<b>${hhmm(b.start)} ${esc(b.name)}</b><span>${esc(p.kind==='staff'?(byId('services',b.service_id)?.name||''):persone(b.people))}${b.notes?' · '+esc(b.notes):''}</span></div>`});
    if(dayKey(d)===dayKey(new Date())){const n=new Date(),m=n.getHours()*60+n.getMinutes();if(m>=from&&m<=to)html+=`<div class="now" style="top:${(m-from)/step*rowh}px"></div>`}
    html+='</div>'});
  html+='</div>';
  if(!res.length)html=`<div class="card empty">Aggiungi ${p.res.toLowerCase()} in Impostazioni per usare l'agenda.</div>`;
  $('#agBody').innerHTML=html;
  $$('.ag-slot:not(.closed)').forEach(s=>s.addEventListener('click',()=>{const m=+s.dataset.m;const t=new Date(d);t.setHours(0,m,0,0);bookingModal({start:t.toISOString(),resource_id:s.parentElement.dataset.r})}));
  $$('.bk').forEach(e=>{e.addEventListener('click',()=>bookingView(e.dataset.b));e.addEventListener('keydown',k=>{if(k.key==='Enter')bookingView(e.dataset.b)})});
  const nowEl=$('.now');if(nowEl)$('.ag').scrollTop=Math.max(0,parseFloat(nowEl.style.top)-120);
}
function agWeek(){
  const p=prof(),s=startOfWeek(st.agDate);let html='<div class="week">';
  for(let i=0;i<7;i++){const d=addDays(s,i);const list=D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.status!=='annullata').sort((a,b)=>a.start.localeCompare(b.start));
    html+=`<div class="wday ${dayKey(d)===dayKey(new Date())?'today':''}"><h4><span>${shortDate(d)}</span><span class="muted">${list.length}</span></h4>${hoursOf(d).length?'':'<p class="empty" style="padding:16px">Chiuso</p>'}
    ${list.map(b=>`<div class="it" data-b="${b.id}" style="--c:${p.kind==='staff'?resColor(byId('resources',b.resource_id)):(b.source==='ai'?'#7a4dff':'#2a54ff')}"><b>${hhmm(b.start)}</b> ${esc(b.name)}${b.source==='ai'?' <span style="color:var(--ai);font-weight:700">✦</span>':''}<br><span class="muted">${esc(what(b))}</span></div>`).join('')}<div style="height:8px"></div></div>`}
  $('#agBody').innerHTML=html+'</div>';bindRows();
}

/* ---------- prenotazione ---------- */
function freeTimes(dateStr,resId,minutes,exceptId){
  const d=sod(dateStr+'T00:00'),f=hoursOf(d),p=prof(),out=[];
  const bks=D('bookings').filter(b=>b.id!==exceptId&&b.resource_id===resId&&dayKey(b.start)===dayKey(d)&&b.status!=='annullata'&&b.status!=='no-show');
  f.forEach(([a,b])=>{for(let m=tmin(a);m+(p.kind==='table'?60:minutes)<=tmin(b);m+=p.slot){
    const s=new Date(d);s.setHours(0,m,0,0);const e=s.getTime()+minutes*60000;
    if(dayKey(d)===dayKey(new Date())&&s<new Date())continue;
    if(!bks.some(x=>{const xs=new Date(x.start).getTime(),xe=xs+x.minutes*60000;return s.getTime()<xe&&e>xs}))out.push(pad(Math.floor(m/60)%24)+':'+pad(m%60))}});
  return out;
}
function bookingModal(pre={}){
  const p=prof(),ex=pre.id?pre:null,b={...{start:defaultStart(),minutes:p.kind==='staff'?30:(p.stay||90),people:2,status:'confermata',source:'telefono'},...pre};
  const res=D('resources'),svcs=D('services');
  const startD=new Date(b.start);
  modal(ex?'Modifica '+BK():NEW(),`<form id="bf" class="form">
    <label class="full">Cliente<input type="text" id="bName" list="custList" value="${esc(b.name||'')}" placeholder="Nome e cognome" required autocomplete="off"><datalist id="custList">${D('customers').map(c=>`<option value="${esc(c.name)}">${esc(c.phone||'')}</option>`).join('')}</datalist></label>
    <label>Telefono<input type="tel" id="bPhone" value="${esc(b.phone||'')}" placeholder="+39 …"></label>
    ${p.kind==='staff'?`<label>Servizio<select id="bSvc">${svcs.map(s=>`<option value="${s.id}" ${s.id===b.service_id?'selected':''} data-min="${s.minutes||30}" data-pr="${s.price||0}">${esc(s.name)} · ${s.minutes} min · ${money(s.price)}</option>`).join('')}</select></label>`:`<label>Persone<input type="number" id="bPeople" min="1" max="60" value="${b.people||2}"></label>`}
    <label>${p.resOne}<select id="bRes">${res.map(r=>`<option value="${r.id}" ${r.id===b.resource_id?'selected':''}>${esc(r.name)}${r.seats?' · '+r.seats+' posti':''}</option>`).join('')}</select></label>
    <label>Giorno<input type="date" id="bDate" value="${dayKey(startD)}" required></label>
    <label class="full">Orario<select id="bTime" required></select><span class="muted" id="bHint" style="font-weight:500"></span></label>
    <label>Provenienza<select id="bSrc">${Object.entries(SRC).map(([k,v])=>`<option value="${k}" ${k===b.source?'selected':''}>${v[0]}</option>`).join('')}</select></label>
    <label>Stato<select id="bSt">${Object.entries(BST).map(([k,v])=>`<option value="${k}" ${k===b.status?'selected':''}>${v[0]}</option>`).join('')}</select></label>
    <label class="full">Note<textarea id="bNotes" placeholder="${p.orders?'Allergie, seggiolone, occasione…':'Preferenze, colore usato l\'ultima volta…'}">${esc(b.notes||'')}</textarea></label>
    <div class="full m-act">${ex?'<button class="btn danger" type="button" id="bDel">Elimina</button>':''}<span class="sp"></span><button class="btn" type="button" data-close>Annulla</button><button class="btn pri" type="submit">${ex?'Salva':'Conferma '+BK()}</button></div></form>`);
  const curT=hhmm(startD);
  const mins=()=>p.kind==='staff'?+($('#bSvc').selectedOptions[0]?.dataset.min||30):(p.stay||90);
  const bestTable=()=>{if(p.kind!=='table')return;const n=+$('#bPeople').value||2;const cur=byId('resources',$('#bRes').value);if(cur&&cur.seats>=n)return;
    const fit=res.filter(r=>(r.seats||0)>=n).sort((a,b)=>a.seats-b.seats)[0];if(fit)$('#bRes').value=fit.id};
  const fill=()=>{const times=freeTimes($('#bDate').value,$('#bRes').value,mins(),ex?.id);const sel=$('#bTime');const keep=sel.value||curT;
    sel.innerHTML=times.map(t=>`<option ${t===keep?'selected':''}>${t}</option>`).join('');
    if(!times.includes(keep)&&ex&&dayKey(ex.start)===$('#bDate').value)sel.insertAdjacentHTML('afterbegin',`<option selected>${curT}</option>`);
    $('#bHint').textContent=times.length?times.length+' orari liberi':'Nessun orario libero: cambia giorno o '+p.resOne.toLowerCase()+'.'};
  ['#bDate','#bRes','#bSvc'].forEach(s=>$(s)&&$(s).addEventListener('change',fill));
  if($('#bPeople'))$('#bPeople').addEventListener('input',()=>{bestTable();fill()});
  $('#bName').addEventListener('change',()=>{const c=D('customers').find(x=>x.name.toLowerCase()===$('#bName').value.trim().toLowerCase());if(c&&!$('#bPhone').value)$('#bPhone').value=c.phone||''});
  bestTable();fill();
  if(ex)$('#bDel').onclick=async()=>{if(!confirmBox((BK()==='appuntamento'?'Eliminare questo ':'Eliminare questa ')+BK()+'?'))return;await S.remove('bookings',ex.id);closeModal();toast('ok','Eliminato')};
  $('#bf').addEventListener('submit',async e=>{e.preventDefault();
    const t=$('#bTime').value;if(!t){$('#bHint').textContent='Scegli un orario.';return}
    const s=new Date($('#bDate').value+'T00:00');s.setHours(0,tmin(t),0,0);
    const name=$('#bName').value.trim(),phone=$('#bPhone').value.trim();
    const cust=await ensureCustomer(name,phone);
    const svc=p.kind==='staff'?byId('services',$('#bSvc').value):null;
    const row={name,phone,customer_id:cust?.id||null,resource_id:$('#bRes').value,service_id:svc?.id||null,start:s.toISOString(),minutes:mins(),people:p.kind==='table'?+$('#bPeople').value:null,
      status:$('#bSt').value,source:$('#bSrc').value,notes:$('#bNotes').value.trim(),price:svc?svc.price:null};
    try{if(ex)await S.update('bookings',ex.id,row);else await ins('bookings',row);closeModal();toast('ok',ex?'Salvato':(BK()==='appuntamento'?'Appuntamento confermato':'Prenotazione confermata'),`${esc(name)} · ${longDate(s)} alle ${t}`)}
    catch(err){alert('Non sono riuscito a salvare: '+(err.message||err))}
  });
}
async function ensureCustomer(name,phone){
  if(!name)return null;const norm=x=>String(x||'').replace(/\D/g,'');
  let c=D('customers').find(x=>(phone&&norm(x.phone)===norm(phone))||x.name.toLowerCase()===name.toLowerCase());
  if(c){if(phone&&!c.phone)await S.update('customers',c.id,{phone});return c}
  return await ins('customers',{name,phone,notes:''});
}
function bookingView(id){
  const b=byId('bookings',id);if(!b)return;const p=prof(),r=byId('resources',b.resource_id),s=byId('services',b.service_id),c=byId('customers',b.customer_id),call=b.call_id&&byId('calls',b.call_id);
  const hist=D('bookings').filter(x=>x.customer_id&&x.customer_id===b.customer_id);
  modal(esc(b.name),`<dl class="kv">
    <dt>Quando</dt><dd>${longDate(b.start)}, ${hhmm(b.start)}–${hhmm(new Date(new Date(b.start).getTime()+b.minutes*60000))}</dd>
    ${p.kind==='staff'?`<dt>Servizio</dt><dd>${esc(s?.name||'—')}${s?' · '+money(s.price):''}</dd>`:`<dt>Persone</dt><dd>${persone(b.people)}</dd>`}
    <dt>${p.resOne}</dt><dd>${esc(r?.name||'—')}</dd>
    <dt>Telefono</dt><dd>${b.phone?`<a href="${telLink(b.phone)}">${esc(b.phone)}</a>`:'—'}</dd>
    <dt>Provenienza</dt><dd>${srcPill(b.source)}</dd>
    <dt>Stato</dt><dd>${bstPill(b.status)}</dd>
    ${b.notes?`<dt>Note</dt><dd>${esc(b.notes)}</dd>`:''}
    <dt>Cliente</dt><dd>${hist.length} visite${hist.filter(x=>x.status==='no-show').length?` · <span class="pill bad">${hist.filter(x=>x.status==='no-show').length} non presentato</span>`:''}${c?.notes?' · '+esc(c.notes):''}</dd>
  </dl>
  ${call?`<p style="margin:14px 0 0"><span class="pill ai">✦ Prenotata dall'agente AI</span> <a href="#chiamate" id="seeCall">Ascolta la trascrizione</a></p>`:''}
  <div class="m-act">
    ${b.status==='confermata'?'<button class="btn" data-s="arrivato">Arrivato</button>':''}
    ${b.status!=='completata'&&b.status!=='annullata'?'<button class="btn" data-s="completata">Completata</button>':''}
    ${b.status==='confermata'?'<button class="btn danger" data-s="no-show">Non presentato</button>':''}
    <span class="sp"></span>
    ${b.phone?`<a class="btn" target="_blank" rel="noopener" href="${waLink(b.phone,reminderText(b))}">${ICON.wa}Promemoria</a>`:''}
    <button class="btn" id="bIcs">Calendario</button>
    <button class="btn" id="bPr">${ICON.print}Stampa</button>
    <button class="btn pri" id="bEd">Modifica</button>
  </div>`);
  $$('[data-s]').forEach(x=>x.onclick=async()=>{await S.update('bookings',b.id,{status:x.dataset.s});closeModal();toast('ok','Stato aggiornato',BST[x.dataset.s][0])});
  $('#bEd').onclick=()=>{closeModal(true);bookingModal(b)};
  $('#bPr').onclick=()=>printBooking(b);
  $('#bIcs').onclick=()=>downloadIcs([b],'prenotazione.ics');
  if(call)$('#seeCall').onclick=e=>{e.preventDefault();closeModal(true);st.selCall=call.id;go('chiamate')};
}
function reminderText(b){
  const p=prof(),s=byId('services',b.service_id);
  const cosa=p.kind==='staff'?'il tuo appuntamento'+(s?' ('+s.name.toLowerCase()+')':''):'la prenotazione per '+b.people+(b.people==1?' persona':' persone');
  return (st.tenant.wa_template||'').replace('{nome}',String(b.name).split(' ')[0]).replace('{cosa}',cosa).replace('{quando}',longDate(b.start)+' alle '+hhmm(b.start)).replace('{locale}',st.tenant.name||'');
}

/* ---------- ORDINI ---------- */
function vOrdini(){
  const d=st.ordDay;
  topActions(`<button class="btn pri" id="no">${ICON.plus}Nuovo ordine</button>`);$('#no').onclick=()=>orderModal();
  const list=D('orders').filter(o=>dayKey(o.time)===dayKey(d)).sort((a,b)=>a.time.localeCompare(b.time));
  const tot=list.reduce((a,o)=>a+(+o.total||0),0);
  $('#sub').textContent=`${longDate(d)} · ${list.length} ordini · ${money(tot)}`;
  $('#view').innerHTML=`<div class="ag-bar"><button class="btn sm" id="prev">‹</button><button class="btn sm" id="tod">Oggi</button><button class="btn sm" id="next">›</button>
    <label class="chk" style="margin-left:auto"><input type="checkbox" id="ap" ${st.tenant.auto_print?'checked':''}> Stampa in automatico la comanda dei nuovi ordini</label></div>
  <div class="kan">${OST.map(s=>{const l=list.filter(o=>o.status===s);return `<div class="kcol"><h4>${OSTL[s][0]} <span class="pill">${l.length}</span></h4>${l.map(o=>`<div class="ord ${s==='nuovo'&&Date.now()-new Date(o.created_at)<120000?'new':''}" data-o="${o.id}"><div class="ord-h"><b>#${o.number} · ${hhmm(o.time)}</b>${srcPill(o.source)}</div>
    <div><b>${esc(o.name)}</b> <span class="muted">· ${o.kind==='consegna'?'🛵 consegna':'🥡 asporto'}</span></div>${o.address?`<small class="muted">${esc(o.address)}</small>`:''}
    <ul>${o.items.map(i=>`<li><span>${i.qty}× ${esc(i.name)}</span><span>${money(i.qty*i.price)}</span></li>`).join('')}</ul>${o.notes?`<small class="muted">Nota: ${esc(o.notes)}</small>`:''}
    <div class="ord-f"><b>${money(o.total)}</b><span>${s!=='consegnato'?`<button class="btn sm" data-adv="${o.id}">${s==='nuovo'?'Inizia':s==='in preparazione'?'Pronto':'Consegnato'} →</button>`:''} <button class="btn sm" data-pr="${o.id}" aria-label="Stampa comanda">${ICON.print}</button></span></div></div>`).join('')||'<p class="muted" style="font-size:13px;margin:4px">—</p>'}</div>`}).join('')}</div>`;
  $('#prev').onclick=()=>{st.ordDay=addDays(d,-1);vOrdini()};$('#next').onclick=()=>{st.ordDay=addDays(d,1);vOrdini()};$('#tod').onclick=()=>{st.ordDay=sod(new Date());vOrdini()};
  $('#ap').onchange=async e=>{st.tenant=await S.saveTenant({auto_print:e.target.checked});toast('ok',e.target.checked?'Stampa automatica attiva':'Stampa automatica spenta')};
  $$('[data-adv]').forEach(b=>b.onclick=async e=>{e.stopPropagation();const o=byId('orders',b.dataset.adv);const n=OST[OST.indexOf(o.status)+1];await S.update('orders',o.id,{status:n,...(n==='consegnato'?{paid:true}:{})})});
  $$('[data-pr]').forEach(b=>b.onclick=e=>{e.stopPropagation();printOrder(byId('orders',b.dataset.pr),'cucina')});
  $$('.ord').forEach(e=>e.addEventListener('click',()=>orderModal(byId('orders',e.dataset.o))));
}
function orderModal(o){
  const ex=o||null,svcs=D('services');
  const items=ex?ex.items.map(i=>({...i})):[];
  const t=ex?new Date(ex.time):(()=>{const d=new Date();d.setMinutes(Math.ceil((d.getMinutes()+20)/5)*5,0,0);return d})();
  modal(ex?`Ordine #${ex.number}`:'Nuovo ordine',`<form id="of" class="form">
    <label>Cliente<input type="text" id="oName" list="custList2" value="${esc(ex?.name||'')}" required><datalist id="custList2">${D('customers').map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist></label>
    <label>Telefono<input type="tel" id="oPhone" value="${esc(ex?.phone||'')}"></label>
    <label>Tipo<select id="oKind"><option value="asporto" ${ex?.kind!=='consegna'?'selected':''}>Asporto (ritiro)</option><option value="consegna" ${ex?.kind==='consegna'?'selected':''}>Consegna a domicilio</option></select></label>
    <label>Orario<input type="time" id="oTime" value="${hhmm(t)}" required></label>
    <label class="full" id="oAddrL">Indirizzo<input type="text" id="oAddr" value="${esc(ex?.address||'')}"></label>
    <div class="full"><b style="font-size:12.5px">Prodotti</b><div class="items-ed" id="oItems" style="margin-top:6px"></div>
      <div style="display:flex;gap:6px"><select id="oAdd"><option value="">+ Aggiungi dal menù…</option>${svcs.map(s=>`<option value="${s.id}">${esc(s.name)} · ${money(s.price)}</option>`).join('')}</select></div></div>
    <label class="full">Note<input type="text" id="oNotes" value="${esc(ex?.notes||'')}" placeholder="Senza cipolla, citofono rotto…"></label>
    <label>Provenienza<select id="oSrc">${Object.entries(SRC).map(([k,v])=>`<option value="${k}" ${k===(ex?.source||'telefono')?'selected':''}>${v[0]}</option>`).join('')}</select></label>
    <label>Stato<select id="oSt">${OST.map(s=>`<option value="${s}" ${s===(ex?.status||'nuovo')?'selected':''}>${OSTL[s][0]}</option>`).join('')}</select></label>
    <div class="full" style="display:flex;justify-content:space-between;align-items:center;font-size:17px"><span>Totale</span><b id="oTot"></b></div>
    <div class="full m-act">${ex?'<button class="btn danger" type="button" id="oDel">Elimina</button><button class="btn" type="button" id="oPk">'+ICON.print+'Comanda</button><button class="btn" type="button" id="oPc">'+ICON.print+'Ricevuta</button>':''}<span class="sp"></span><button class="btn" type="button" data-close>Annulla</button><button class="btn pri" type="submit">${ex?'Salva':'Crea ordine'}</button></div></form>`);
  const draw=()=>{$('#oItems').innerHTML=items.map((i,k)=>`<div class="it"><input type="text" value="${esc(i.name)}" data-k="${k}" data-f="name" aria-label="Prodotto"><input type="number" min="1" value="${i.qty}" data-k="${k}" data-f="qty" aria-label="Quantità"><input type="number" step="0.5" min="0" value="${i.price}" data-k="${k}" data-f="price" aria-label="Prezzo"><button class="btn sm ghost" type="button" data-rm="${k}" aria-label="Togli">×</button></div>`).join('')||'<p class="muted" style="margin:0 0 6px">Nessun prodotto.</p>';
    $$('#oItems input').forEach(x=>x.oninput=()=>{const i=items[x.dataset.k];i[x.dataset.f]=x.dataset.f==='name'?x.value:+x.value;tot()});
    $$('[data-rm]').forEach(x=>x.onclick=()=>{items.splice(+x.dataset.rm,1);draw()});tot()};
  const tot=()=>$('#oTot').textContent=money(items.reduce((a,i)=>a+i.qty*i.price,0));
  $('#oAdd').onchange=e=>{const s=byId('services',e.target.value);if(s){const f=items.find(i=>i.name===s.name);f?f.qty++:items.push({name:s.name,qty:1,price:s.price})}e.target.value='';draw()};
  const addr=()=>$('#oAddrL').hidden=$('#oKind').value!=='consegna';$('#oKind').onchange=addr;addr();draw();
  if(ex){$('#oDel').onclick=async()=>{if(!confirmBox('Eliminare l\'ordine #'+ex.number+'?'))return;await S.remove('orders',ex.id);closeModal()};
    $('#oPk').onclick=()=>printOrder(ex,'cucina');$('#oPc').onclick=()=>printOrder(ex,'cliente')}
  $('#of').addEventListener('submit',async e=>{e.preventDefault();if(!items.length){alert('Aggiungi almeno un prodotto.');return}
    const tm=new Date(ex?ex.time:st.ordDay);const [h,m]=$('#oTime').value.split(':').map(Number);tm.setHours(h,m,0,0);
    const name=$('#oName').value.trim(),phone=$('#oPhone').value.trim();const c=await ensureCustomer(name,phone);
    const row={name,phone,customer_id:c?.id||null,kind:$('#oKind').value,address:$('#oKind').value==='consegna'?$('#oAddr').value.trim():'',time:tm.toISOString(),items,total:items.reduce((a,i)=>a+i.qty*i.price,0),notes:$('#oNotes').value.trim(),source:$('#oSrc').value,status:$('#oSt').value};
    if(ex){await S.update('orders',ex.id,row);closeModal();toast('ok','Ordine salvato')}
    else{row.number=nextOrderNo();const r=await ins('orders',row);closeModal();toast('ok','Ordine #'+r.number+' creato','','Stampa',()=>printOrder(r,'cucina'));if(st.tenant.auto_print)printOrder(r,'cucina')}
  });
}
const nextOrderNo=()=>D('orders').reduce((a,o)=>Math.max(a,o.number||0),0)+1;

/* ---------- CHIAMATE ---------- */
function vChiamate(){
  const F={tutte:()=>true,prenotazione:c=>c.outcome==='prenotazione'||c.outcome==='ordine',informazioni:c=>c.outcome==='informazioni',persa:c=>c.outcome==='persa'||c.outcome==='trasferita'};
  const all=D('calls').slice().sort((a,b)=>b.at.localeCompare(a.at));const list=all.filter(F[st.callFilter]);
  const today=all.filter(c=>dayKey(c.at)===dayKey(new Date()));
  $('#sub').textContent=`${today.length} oggi · ${all.length} negli ultimi 30 giorni`;
  topActions(S.mode==='cloud'?'':`<button class="btn pri" id="sim">${ICON.phone}Simula chiamata in arrivo</button>`);
  if($('#sim'))$('#sim').onclick=simulateCall;
  if(!st.selCall||!list.find(c=>c.id===st.selCall))st.selCall=list[0]?.id||null;
  const c=byId('calls',st.selCall);
  $('#view').innerHTML=`<div class="ag-bar"><div class="seg">${[['tutte','Tutte'],['prenotazione','Prenotazioni e ordini'],['informazioni','Informazioni'],['persa','Perse']].map(([k,l])=>`<button data-f="${k}" aria-pressed="${st.callFilter===k}">${l}</button>`).join('')}</div></div>
  <div class="calls"><div class="card call-list">${callRows(list.slice(0,300),st.selCall)}</div>
  <div class="card">${c?callDetail(c):'<p class="empty">Seleziona una chiamata.</p>'}</div></div>`;
  $$('[data-f]').forEach(b=>b.onclick=()=>{st.callFilter=b.dataset.f;st.selCall=null;vChiamate()});
  bindRows();
  const lb=$('#lnkB');if(lb)lb.onclick=()=>bookingView(lb.dataset.id);
  const lo=$('#lnkO');if(lo)lo.onclick=()=>orderModal(byId('orders',lo.dataset.id));
}
function callDetail(c){
  const b=c.booking_id&&byId('bookings',c.booking_id),o=c.order_id&&byId('orders',c.order_id);
  return `<div class="card-h"><h3>${esc(c.name||c.phone||'Numero sconosciuto')}</h3>${outPill(c.outcome)}</div>
  <div class="call-sum"><div><small>Quando</small>${shortDate(c.at)}, ${hhmm(c.at)}</div><div><small>Durata</small>${c.duration?Math.floor(c.duration/60)+':'+pad(c.duration%60):'—'}</div><div><small>Numero</small>${c.phone?`<a href="${telLink(c.phone)}">${esc(c.phone)}</a>`:'—'}</div>
  ${b?`<div><small>Prenotazione</small><button class="btn sm" id="lnkB" data-id="${b.id}">${shortDate(b.start)} ${hhmm(b.start)}</button></div>`:''}${o?`<div><small>Ordine</small><button class="btn sm" id="lnkO" data-id="${o.id}">#${o.number} · ${money(o.total)}</button></div>`:''}</div>
  <div class="card-b" style="border-bottom:1px solid var(--line)"><small class="muted" style="font-weight:600">Riassunto</small><p style="margin:4px 0 0">${esc(c.summary||'—')}</p></div>
  <div class="tr">${(c.transcript||[]).map(([w,t])=>`<p class="${w==='ai'?'ai':'cliente'}"><small>${w==='ai'?'✦ Agente AI':'Cliente'}</small>${esc(t)}</p>`).join('')||'<p class="muted" style="max-width:none;background:none">Nessuna trascrizione.</p>'}</div>`;
}
async function simulateCall(){
  const p=prof(),c=D('customers')[Math.floor(Math.random()*D('customers').length)]||{name:'Nuovo cliente',phone:'+39 333 1234567'};
  const tom=addDays(sod(new Date()),1);let day=tom;for(let i=0;i<7&&!hoursOf(day).length;i++)day=addDays(day,1);
  if(p.orders&&Math.random()<.6){
    const svcs=D('services').filter(s=>s.category!=='Bevande');const items=[];for(let i=0;i<2+Math.floor(Math.random()*2);i++){const s=svcs[Math.floor(Math.random()*svcs.length)];const f=items.find(x=>x.name===s.name);f?f.qty++:items.push({name:s.name,qty:1,price:s.price})}
    const t=new Date();t.setMinutes(Math.ceil((t.getMinutes()+30)/5)*5,0,0);
    const o={name:c.name,phone:c.phone,customer_id:c.id,items,total:items.reduce((a,i)=>a+i.qty*i.price,0),kind:'asporto',address:'',time:t.toISOString(),status:'nuovo',source:'ai',notes:'',number:nextOrderNo()};
    const r=await S.insert('orders',o);
    const list=items.map(x=>x.qty+' '+x.name.toLowerCase()).join(', ');
    await S.insert('calls',{at:new Date().toISOString(),name:c.name,phone:c.phone,duration:58,outcome:'ordine',summary:`Ordine asporto: ${list}. Totale ${money(o.total)}, ritiro alle ${hhmm(t)}.`,order_id:r.id,booking_id:null,
      transcript:[['ai',`Buonasera, ${st.tenant.name}! Vuoi ordinare?`],['cliente',`Sì, ${list}, da asporto.`],['ai','Per che ora?'],['cliente',`Alle ${hhmm(t)}.`],['ai','A che nome?'],['cliente',c.name],['ai',`Perfetto: ${list}, ritiro alle ${hhmm(t)}. Totale ${money(o.total)}. L'ordine è già in cucina!`]]});
    return;
  }
  const res=D('resources');let made=null;
  for(let k=0;k<20&&!made;k++){const r=res[Math.floor(Math.random()*res.length)];const s=p.kind==='staff'?D('services')[Math.floor(Math.random()*D('services').length)]:null;const mins=s?s.minutes:(p.stay||90);
    const times=freeTimes(dayKey(day),r.id,mins);if(times.length){const t=times[Math.floor(Math.random()*times.length)];const st0=new Date(day);st0.setHours(0,tmin(t),0,0);made={r,s,mins,start:st0}}}
  if(!made){toast('ok','Agenda piena','L\'agente avrebbe proposto un altro giorno.');return}
  const people=p.people?2+Math.floor(Math.random()*3):null;
  const b=await S.insert('bookings',{name:c.name,phone:c.phone,customer_id:c.id,resource_id:made.r.id,service_id:made.s?.id||null,start:made.start.toISOString(),minutes:made.mins,people,status:'confermata',source:'ai',notes:'',price:made.s?.price||null});
  const quando=longDate(made.start)+' alle '+hhmm(made.start);
  const call=await S.insert('calls',{at:new Date().toISOString(),name:c.name,phone:c.phone,duration:64,outcome:'prenotazione',booking_id:b.id,order_id:null,
    summary:p.kind==='staff'?`Prenotato ${made.s.name.toLowerCase()} con ${made.r.name}, ${quando}.`:`Tavolo per ${persone(people)}, ${quando}.`,
    transcript:p.kind==='staff'?[['ai',`Buongiorno, ${st.tenant.name}! Come posso aiutarti?`],['cliente',`Vorrei prenotare ${made.s.name.toLowerCase()}.`],['ai',`Ho posto ${quando} con ${made.r.name}. Va bene?`],['cliente','Perfetto.'],['ai','A che nome?'],['cliente',c.name],['ai',`Fatto! Ti mando un promemoria il giorno prima. A presto!`]]
      :[['ai',`Buonasera, ${st.tenant.name}! Vuoi prenotare un tavolo?`],['cliente',`Sì, per ${people}.`],['ai',`Ho un tavolo ${quando}. Va bene?`],['cliente','Sì.'],['ai','A che nome?'],['cliente',c.name],['ai','Prenotato! Ti arriva un messaggio di conferma.']]});
  await S.update('bookings',b.id,{call_id:call.id});
}

/* ---------- CLIENTI ---------- */
function vClienti(){
  topActions(`<button class="btn" id="csv">Esporta CSV</button><button class="btn pri" id="nc">${ICON.plus}Nuovo cliente</button>`);
  $('#nc').onclick=()=>customerModal();$('#csv').onclick=exportCSV;
  const stats=custStats();
  const q=st.custQ.toLowerCase();
  const list=D('customers').filter(c=>!q||c.name.toLowerCase().includes(q)||String(c.phone||'').includes(q)).map(c=>({c,s:stats[c.id]||{n:0,spent:0,last:null,ns:0}})).sort((a,b)=>(b.s.last||'').localeCompare(a.s.last||''));
  $('#sub').textContent=D('customers').length+' clienti';
  $('#view').innerHTML=`<div class="ag-bar"><input type="search" id="cq" placeholder="Cerca per nome o telefono" value="${esc(st.custQ)}" style="max-width:340px"></div>
  <div class="card scroll-x"><table class="tb"><thead><tr><th>Cliente</th><th>Telefono</th><th class="num">Visite</th><th>Ultima visita</th><th class="num">Speso</th><th>Note</th></tr></thead><tbody>
  ${list.slice(0,500).map(({c,s})=>`<tr data-cu="${c.id}"><td><span style="display:flex;align-items:center;gap:10px"><span class="av">${initials(c.name)}</span><b>${esc(c.name)}</b>${s.ns?` <span class="pill bad">${s.ns} assenze</span>`:''}${s.n>=8?' <span class="pill ok">Fedele</span>':''}</span></td><td>${esc(c.phone||'—')}</td><td class="num">${s.n}</td><td>${s.last?shortDate(s.last):'—'}</td><td class="num">${money(s.spent)}</td><td class="muted">${esc(c.notes||'')}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Nessun cliente.</td></tr>'}
  </tbody></table></div>`;
  const cq=$('#cq');cq.oninput=()=>{st.custQ=cq.value;const pos=cq.selectionStart;vClienti();const n=$('#cq');n.focus();n.setSelectionRange(pos,pos)};
  bindRows();
}
function custStats(){const m={};const now=new Date().toISOString();
  D('bookings').forEach(b=>{if(!b.customer_id)return;const s=m[b.customer_id]||(m[b.customer_id]={n:0,spent:0,last:null,ns:0,next:null});
    if(b.start<=now&&b.status!=='annullata'&&b.status!=='no-show'){s.n++;s.spent+=+b.price||((b.people||0)*25);if(!s.last||b.start>s.last)s.last=b.start}
    if(b.status==='no-show')s.ns++;if(b.start>now&&b.status==='confermata'&&(!s.next||b.start<s.next))s.next=b.start});
  D('orders').forEach(o=>{if(!o.customer_id)return;const s=m[o.customer_id]||(m[o.customer_id]={n:0,spent:0,last:null,ns:0});s.n++;s.spent+=+o.total||0;if(!s.last||o.time>s.last)s.last=o.time});
  return m}
function customerView(id){
  const c=byId('customers',id);if(!c)return;const s=custStats()[id]||{n:0,spent:0,ns:0};
  const hist=[...D('bookings').filter(b=>b.customer_id===id).map(b=>({d:b.start,t:what(b),st:bstPill(b.status),src:b.source})),...D('orders').filter(o=>o.customer_id===id).map(o=>({d:o.time,t:'Ordine #'+o.number+' · '+money(o.total),st:ostPill(o.status),src:o.source}))].sort((a,b)=>b.d.localeCompare(a.d));
  modal(esc(c.name),`<div class="grid g4" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="card kpi"><small>Visite</small><b>${s.n}</b></div><div class="card kpi"><small>Speso</small><b>${money(s.spent)}</b></div><div class="card kpi"><small>Non presentato</small><b>${s.ns}</b></div></div>
    <dl class="kv" style="margin-top:14px"><dt>Telefono</dt><dd>${c.phone?`<a href="${telLink(c.phone)}">${esc(c.phone)}</a>`:'—'}</dd><dt>Cliente dal</dt><dd>${c.created_at?shortDate(c.created_at):'—'}</dd><dt>Note</dt><dd>${esc(c.notes||'—')}</dd></dl>
    <h4 style="margin:18px 0 6px">Storico</h4><div class="card"><ul class="list">${hist.slice(0,30).map(h=>`<li class="row" style="cursor:default"><span class="m"><b>${shortDate(h.d)} · ${hhmm(h.d)}</b><small>${esc(h.t)}</small></span>${srcPill(h.src)} ${h.st}</li>`).join('')||'<li class="empty">Ancora nessuna visita.</li>'}</ul></div>
    <div class="m-act">${c.phone?`<a class="btn" target="_blank" rel="noopener" href="${waLink(c.phone,'Ciao '+c.name.split(' ')[0]+'! ')}">${ICON.wa}WhatsApp</a>`:''}<span class="sp"></span><button class="btn" id="cEd">Modifica</button><button class="btn pri" id="cBk">${ICON.plus}${prof().book}</button></div>`);
  $('#cEd').onclick=()=>{closeModal(true);customerModal(c)};$('#cBk').onclick=()=>{closeModal(true);bookingModal({name:c.name,phone:c.phone,start:defaultStart()})};
}
function customerModal(c){
  modal(c?'Modifica cliente':'Nuovo cliente',`<form id="cf" class="form"><label class="full">Nome e cognome<input type="text" id="cN" value="${esc(c?.name||'')}" required></label><label class="full">Telefono<input type="tel" id="cP" value="${esc(c?.phone||'')}"></label><label class="full">Note<textarea id="cT">${esc(c?.notes||'')}</textarea></label>
  <div class="full m-act">${c?'<button class="btn danger" type="button" id="cDel">Elimina</button>':''}<span class="sp"></span><button class="btn" type="button" data-close>Annulla</button><button class="btn pri" type="submit">Salva</button></div></form>`);
  if(c)$('#cDel').onclick=async()=>{if(!confirmBox('Eliminare '+c.name+'? Le prenotazioni restano.'))return;await S.remove('customers',c.id);closeModal()};
  $('#cf').addEventListener('submit',async e=>{e.preventDefault();const row={name:$('#cN').value.trim(),phone:$('#cP').value.trim(),notes:$('#cT').value.trim()};
    if(c)await S.update('customers',c.id,row);else await ins('customers',row);closeModal();toast('ok','Cliente salvato')});
}
function exportCSV(){const s=custStats();const rows=[['Nome','Telefono','Visite','Ultima visita','Speso','Note']].concat(D('customers').map(c=>{const x=s[c.id]||{};return [c.name,c.phone||'',x.n||0,x.last?dayKey(x.last):'',(x.spent||0).toFixed(2),c.notes||'']}));
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='clienti.csv';a.click()}

/* ---------- STATISTICHE ---------- */
function vStat(){
  const p=prof(),R=st.statRange,from=addDays(sod(new Date()),-R+1),now=new Date();
  const inR=d=>new Date(d)>=from&&new Date(d)<=now;
  const bk=D('bookings').filter(b=>inR(b.start)&&b.status!=='annullata');
  const calls=D('calls').filter(c=>inR(c.at));const handled=calls.filter(c=>c.outcome!=='persa');const conv=calls.filter(c=>c.outcome==='prenotazione'||c.outcome==='ordine');
  const ords=D('orders').filter(o=>inR(o.time));
  const ns=bk.filter(b=>b.status==='no-show').length;
  const rev=bk.filter(b=>b.status!=='no-show').reduce((a,b)=>a+(+b.price||((b.people||0)*25)),0)+ords.reduce((a,o)=>a+(+o.total||0),0);
  const aiRev=bk.filter(b=>b.source==='ai'&&b.status!=='no-show').reduce((a,b)=>a+(+b.price||((b.people||0)*25)),0)+ords.filter(o=>o.source==='ai').reduce((a,o)=>a+(+o.total||0),0);
  const minutesSaved=handled.reduce((a,c)=>a+Math.max(2,(c.duration||90)/60+1.5),0);
  const days=[];for(let i=Math.min(R,14)-1;i>=0;i--){const d=addDays(sod(now),-i);days.push({d,all:D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.status!=='annullata').length+D('orders').filter(o=>dayKey(o.time)===dayKey(d)).length,ai:D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.source==='ai').length+D('orders').filter(o=>dayKey(o.time)===dayKey(d)&&o.source==='ai').length})}
  const max=Math.max(1,...days.map(x=>x.all));
  const srcCount={};[...bk,...ords].forEach(x=>srcCount[x.source]=(srcCount[x.source]||0)+1);const tot=Object.values(srcCount).reduce((a,b)=>a+b,0)||1;
  const SC={ai:'#7a4dff',sito:'#2a54ff',telefono:'#9aa3b1',banco:'#d4d8de'};
  const hours=Array(24).fill(0);calls.forEach(c=>hours[new Date(c.at).getHours()]++);const hmax=Math.max(1,...hours);
  const top={};if(p.kind==='staff')bk.forEach(b=>{const s=byId('services',b.service_id);if(s)top[s.name]=(top[s.name]||0)+1});else ords.forEach(o=>o.items.forEach(i=>top[i.name]=(top[i.name]||0)+i.qty));
  const topL=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,6);const tmax=Math.max(1,...topL.map(x=>x[1]));
  topActions(`<div class="seg">${[7,30,90].map(n=>`<button data-r="${n}" aria-pressed="${R===n}">${n} giorni</button>`).join('')}</div>`);
  $$('[data-r]').forEach(b=>b.onclick=()=>{st.statRange=+b.dataset.r;vStat()});
  $('#sub').textContent='Dal '+from.toLocaleDateString('it-IT',{day:'numeric',month:'long'})+' a oggi';
  $('#view').innerHTML=`<div class="grid g4">
    <div class="card kpi"><small><span class="pill ai">✦</span> Chiamate gestite dall'AI</small><b>${handled.length}</b><span>${calls.length?Math.round(handled.length/calls.length*100):0}% delle chiamate ricevute</span></div>
    <div class="card kpi"><small>Trasformate in ${p.orders?'prenotazioni o ordini':'appuntamenti'}</small><b>${handled.length?Math.round(conv.length/handled.length*100):0}%</b><span>${conv.length} su ${handled.length}</span></div>
    <div class="card kpi"><small>Tempo risparmiato al telefono</small><b>${(minutesSaved/60).toFixed(1).replace('.',',')} h</b><span>Ore in cui nessuno ha dovuto rispondere</span></div>
    <div class="card kpi"><small>Incasso portato dall'AI</small><b>${money(aiRev)}</b><span>su ${money(rev)} totali</span></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><div class="card-h"><h3>${p.orders?'Prenotazioni e ordini':'Appuntamenti'} al giorno</h3><div class="legend" style="margin:0"><span><i style="background:var(--acc)"></i>Tutti</span><span><i style="background:var(--ai)"></i>Dall'AI</span></div></div>
      <div class="card-b"><div class="bars">${days.map(x=>`<div title="${shortDate(x.d)}: ${x.all} (${x.ai} AI)"><span style="display:flex;gap:2px;align-items:flex-end;height:100%;width:100%;justify-content:center"><i style="height:${x.all/max*100}%"></i><i class="ai" style="height:${x.ai/max*100}%"></i></span><em>${x.d.toLocaleDateString('it-IT',{day:'numeric'})}</em></div>`).join('')}</div></div></div>
    <div class="card"><div class="card-h"><h3>Da dove arrivano</h3></div><div class="card-b"><div class="stack">${Object.entries(srcCount).map(([k,v])=>`<i style="width:${v/tot*100}%;background:${SC[k]||'#ccc'}"></i>`).join('')}</div>
      <div class="legend">${Object.entries(srcCount).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span><i style="background:${SC[k]||'#ccc'}"></i>${(SRC[k]||[k])[0]} ${Math.round(v/tot*100)}%</span>`).join('')}</div>
      <div style="margin-top:20px"><small class="muted" style="font-weight:600">Assenze (non presentati)</small><div style="display:flex;align-items:baseline;gap:8px"><b style="font-size:24px">${bk.length?(ns/bk.length*100).toFixed(1).replace('.',','):0}%</b><span class="muted">${ns} su ${bk.length}. I promemoria WhatsApp le riducono.</span></div></div></div></div>
  </div>
  <div class="grid g2e" style="margin-top:14px">
    <div class="card"><div class="card-h"><h3>A che ora chiamano</h3></div><div class="card-b"><div class="bars" style="height:140px">${hours.map((n,h)=>h>=8&&h<=23?`<div title="${h}:00 · ${n} chiamate"><i class="ai" style="height:${n/hmax*100}%"></i><em>${h}</em></div>`:'').join('')}</div></div></div>
    <div class="card"><div class="card-h"><h3>${p.kind==='staff'?'Servizi più richiesti':'Prodotti più ordinati'}</h3></div><div class="card-b">${topL.map(([n,v])=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${esc(n)}</span><b>${v}</b></div><div class="stack" style="height:8px;margin-top:4px"><i style="width:${v/tmax*100}%;background:var(--acc)"></i></div></div>`).join('')||'<p class="empty">Ancora nessun dato.</p>'}</div></div>
  </div>`;
}

/* ---------- IMPOSTAZIONI ---------- */
function vSet(){
  const t=st.tenant,p=prof(),H=t.hours||p.hours;const DN=['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  const fn=CFG().supabaseUrl?CFG().supabaseUrl.replace(/\/$/,'')+'/functions/v1/desk-ai':'https://<progetto>.supabase.co/functions/v1/desk-ai';
  $('#view').innerHTML=`<div class="set">
  <div class="card"><div class="card-h"><h3>Il locale</h3></div><div class="card-b"><form class="form" id="sLoc">
    <label>Nome<input type="text" id="sName" value="${esc(t.name||'')}"></label>
    <label>Tipo di attività<select id="sType">${Object.entries(P).map(([k,x])=>`<option value="${k}" ${k===t.type?'selected':''}>${x.label}</option>`).join('')}</select></label>
    <label>Telefono<input type="tel" id="sPhone" value="${esc(t.phone||'')}"></label>
    <label>Indirizzo<input type="text" id="sAddr" value="${esc(t.address||'')}"></label>
    <label class="full">Messaggio promemoria WhatsApp<textarea id="sWa">${esc(t.wa_template||'')}</textarea><span class="muted" style="font-weight:500">Parole che si compilano da sole: {nome} {cosa} {quando} {locale}</span></label>
    <div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Salva</button></div></form></div></div>
  <div class="card"><div class="card-h"><h3>Orari di apertura</h3></div><div class="card-b"><p>Due fasce al giorno (per esempio pranzo e cena). Lascia vuoto se chiuso. L'agente AI propone solo orari dentro queste fasce.</p>
    <div class="hours-ed" id="sHours">${[1,2,3,4,5,6,0].map(d=>{const f=H[d]||[];return `<div><b>${DN[d]}</b><input type="time" data-d="${d}" data-i="0" value="${f[0]?.[0]||''}" aria-label="${DN[d]} apertura"><input type="time" data-d="${d}" data-i="1" value="${f[0]?.[1]||''}" aria-label="${DN[d]} chiusura"><input type="time" data-d="${d}" data-i="2" value="${f[1]?.[0]||''}" aria-label="${DN[d]} seconda apertura"><input type="time" data-d="${d}" data-i="3" value="${f[1]?.[1]||''}" aria-label="${DN[d]} seconda chiusura"></div>`}).join('')}</div>
    <div class="m-act"><span class="sp"></span><button class="btn pri" id="sHSave">Salva orari</button></div></div></div>
  <div class="card"><div class="card-h"><h3>${p.res}</h3><button class="btn sm" id="addR">${ICON.plus}Aggiungi</button></div><div class="card-b ed-list" id="sRes"></div></div>
  <div class="card"><div class="card-h"><h3>${p.svc}</h3><button class="btn sm" id="addS">${ICON.plus}Aggiungi</button></div><div class="card-b ed-list" id="sSvc"></div></div>
  <div class="card"><div class="card-h"><h3>Prenotazione online</h3><span class="pill ${t.booking_enabled?'ok':''}">${t.booking_enabled?'Attiva':'Spenta'}</span></div><div class="card-b">
    <p>Una pagina dove i clienti prenotano da soli, con gli orari liberi veri. Il link si mette sul sito, su Instagram, su Google Maps e su WhatsApp.</p>
    <div class="form"><label>Indirizzo della pagina<input type="text" id="sSlug" value="${esc(t.slug||slugify(t.name))}" placeholder="salone-aurora" pattern="[a-z0-9-]{3,40}"></label>
    <label class="chk" style="align-self:end"><input type="checkbox" id="sBk" ${t.booking_enabled?'checked':''}> Prenotazione online attiva</label>
    <div class="full"><div class="code" id="bkUrl"></div></div></div>
    <div class="m-act"><button class="btn" id="bkCopy">Copia link</button><a class="btn" id="bkOpen" target="_blank" rel="noopener">Apri la pagina</a><span class="sp"></span><button class="btn pri" id="bkSave">Salva</button></div></div></div>
  <div class="card"><div class="card-h"><h3>Calendario sul telefono</h3></div><div class="card-b">
    ${S.mode==='cloud'&&t.cal_token?`<p>Aggiungi questo calendario a Google Calendar o all'iPhone: ogni nuova prenotazione compare da sola (si aggiorna ogni 15 minuti circa).</p><div class="code">${esc(calUrl(t))}</div>
    <ol class="steps" style="margin-top:10px"><li><b>iPhone:</b> Impostazioni → Calendario → Account → Aggiungi account → Altro → Aggiungi calendario sottoscritto → incolla il link.</li><li><b>Google Calendar</b> (dal computer): Altri calendari → + → Da URL → incolla il link.</li></ol>
    <div class="m-act"><button class="btn" id="calCopy">Copia link</button><a class="btn" href="${esc(calUrl(t).replace(/^https:/,'webcal:'))}">Aggiungi su iPhone/Mac</a><span class="sp"></span></div>`
    :`<p>Con il database collegato ricevi un link da aggiungere a Google Calendar o all'iPhone che si aggiorna da solo. Intanto puoi scaricare le prossime 8 settimane e aprirle nel calendario.</p><div class="m-act"><button class="btn" id="calDl">Scarica calendario (.ics)</button><span class="sp"></span></div>`}
  </div></div>
  <div class="card"><div class="card-h"><h3>Avvisi e conferme</h3></div><div class="card-b">
    <p>Quando l'agente AI o la pagina online prendono una prenotazione o un ordine.</p>
    <div class="form"><label class="chk full"><input type="checkbox" id="nCust" ${t.notify_customer?'checked':''}> Manda al cliente la conferma via SMS o WhatsApp</label>
    <label class="full">Avvisa il titolare a questo numero (SMS o WhatsApp)<input type="tel" id="nOwn" value="${esc(t.notify_owner||'')}" placeholder="+39 333 …"></label>
    <label class="chk full"><input type="checkbox" id="nPrB" ${t.auto_print_bookings?'checked':''}> Stampa da sola anche le nuove prenotazioni</label></div>
    <p style="margin:12px 0 0;font-size:13px">${S.mode==='cloud'?'I messaggi partono dal servizio SMS/WhatsApp collegato da Auvryz Studio.':'In modalità prova le impostazioni si salvano ma i messaggi non partono.'} Il promemoria del giorno prima si manda con un tocco dalla prenotazione.</p>
    <div class="m-act"><span class="sp"></span><button class="btn pri" id="nSave">Salva</button></div></div></div>
  <div class="card"><div class="card-h"><h3>Stampa</h3></div><div class="card-b"><p>Funziona con qualsiasi stampante termica collegata al computer o al tablet (USB, Wi-Fi o Bluetooth). Comande e ricevute sono documenti non fiscali: lo scontrino fiscale resta quello del registratore di cassa.</p>
    <div class="form"><label>Larghezza carta<select id="sPw"><option value="80" ${t.print_width!=='58'?'selected':''}>80 mm</option><option value="58" ${t.print_width==='58'?'selected':''}>58 mm</option></select></label>
    <label class="chk" style="align-self:end"><input type="checkbox" id="sAp" ${t.auto_print?'checked':''}> Stampa da sola la comanda dei nuovi ordini</label></div>
    <div class="m-act"><button class="btn" id="tPrint">${ICON.print}Stampa di prova</button><span class="sp"></span></div></div></div>
  <div class="card" id="ai"><div class="card-h"><h3>Agente AI al telefono</h3><span class="pill ${S.mode==='cloud'&&t.ai_enabled?'ok':'warn'}">${S.mode==='cloud'&&t.ai_enabled?'Attivo':'Da collegare'}</span></div><div class="card-b">
    <p>L'agente risponde al numero del locale, controlla l'agenda vera, prenota o prende l'ordine e lo scrive qui in tempo reale con la trascrizione.</p>
    <ol class="steps"><li>Database collegato (Supabase): ${S.mode==='cloud'?'<b style="color:var(--ok)">fatto</b>':'<b>da fare</b>, lo prepara Auvryz Studio'}</li>
    <li>Agente vocale ElevenLabs con la voce e le regole del locale</li><li>Numero di telefono collegato all'agente (nuovo numero o deviazione del numero attuale quando è occupato o fuori orario)</li>
    <li>Strumenti dell'agente puntati a:<div class="code" style="margin-top:6px">${esc(fn)}</div></li></ol>
    ${S.mode==='cloud'?`<p style="margin-top:12px">Codice segreto del locale per l'agente: <span class="muted">visibile solo nel pannello Supabase (tabella desk_tenants, colonna ai_secret).</span></p>`:''}
  </div></div>
  ${S.mode==='cloud'?`<div class="card"><div class="card-h"><h3>La tua password</h3></div><div class="card-b">
    <p>Con una password entri subito, senza aspettare l'email. Almeno 8 caratteri.</p>
    <form class="form" id="pwF" autocomplete="on"><input type="email" value="${esc(st.user?.email||'')}" autocomplete="username" hidden>
    <label>Nuova password<input type="password" id="pw1" minlength="8" required autocomplete="new-password"></label>
    <label>Ripeti la password<input type="password" id="pw2" minlength="8" required autocomplete="new-password"></label>
    <div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Salva password</button></div></form></div></div>`:''}
  ${S.mode==='cloud'?`<div class="card"><div class="card-h"><h3>Persone con accesso</h3></div><div class="card-b">
    <p>Chi è in questa lista entra nel portale con la sua email (riceve un link, niente password). Il titolare può aggiungere e togliere persone.</p>
    <div class="ed-list" id="mList"><p class="muted">Carico…</p></div>
    <form class="form" id="mAdd" style="margin-top:12px"><label>Email<input type="email" id="mEmail" required placeholder="collaboratore@email.it"></label>
    <label>Ruolo<select id="mRole"><option value="staff">Collaboratore</option><option value="owner">Titolare</option></select></label>
    <label class="full">Password provvisoria<span class="pw"><input type="text" id="mPass" minlength="8" required value="${genPass()}" autocomplete="off"><button type="button" class="pw-eye" id="mGen">Nuova</button></span><span class="muted" style="font-weight:500">Dagliela a voce o per messaggio: al primo accesso ne sceglierà una sua.</span></label>
    <div class="full m-act"><span class="muted" style="font-size:13px">Sei entrato come <b>${esc(st.user?.email||'')}</b></span><span class="sp"></span><button class="btn pri" type="submit">Aggiungi</button></div></form></div></div>`:''}
  <div class="card"><div class="card-h"><h3>Dati</h3></div><div class="card-b"><p>${S.mode==='cloud'?'I dati sono salvati nel database del locale, con backup automatici.':'In modalità prova i dati restano solo in questo browser.'}</p>
    <div class="m-act" style="border:0;padding:0;margin:0"><button class="btn" id="csv2">Esporta clienti (CSV)</button>${S.mode==='cloud'?(D('resources').length?'':'<button class="btn" id="starter">Carica '+p.res.toLowerCase()+' e '+p.svc.toLowerCase()+' di esempio</button>')+'<button class="btn" id="out">Esci</button>':'<button class="btn" id="reseed">Ricarica dati di esempio</button><button class="btn danger" id="clean">Svuota tutto</button>'}</div></div></div>
  </div>`;
  $('#sLoc').addEventListener('submit',async e=>{e.preventDefault();const ty=$('#sType').value;
    if(ty!==t.type){if(!confirmBox('Cambiando tipo di attività ricarico '+P[ty].res.toLowerCase()+' e '+P[ty].svc.toLowerCase()+' di esempio. Continuare?'))return;
      if(S.mode==='cloud'){st.tenant=await S.saveTenant({type:ty,hours:P[ty].hours})}else{await setupType(ty,$('#sName').value.trim(),true)}}
    st.tenant=await S.saveTenant({name:$('#sName').value.trim(),phone:$('#sPhone').value.trim(),address:$('#sAddr').value.trim(),wa_template:$('#sWa').value});
    await loadAll();paintChrome();toast('ok','Impostazioni salvate');vSet()});
  $('#sHSave').onclick=async()=>{const h={};[0,1,2,3,4,5,6].forEach(d=>{const v=i=>$(`#sHours [data-d="${d}"][data-i="${i}"]`).value;h[d]=[];if(v(0)&&v(1))h[d].push([v(0),v(1)]);if(v(2)&&v(3))h[d].push([v(2),v(3)])});
    st.tenant=await S.saveTenant({hours:h});toast('ok','Orari salvati')};
  const resList=()=>{$('#sRes').innerHTML=D('resources').sort((a,b)=>(a.sort??0)-(b.sort??0)).map(r=>`<div class="r" data-id="${r.id}"><input type="text" value="${esc(r.name)}" data-f="name" aria-label="Nome">${p.kind==='staff'?`<input type="color" value="${r.color||'#2a54ff'}" data-f="color" aria-label="Colore" style="min-height:40px;padding:2px">`:`<input type="number" min="1" value="${r.seats||2}" data-f="seats" aria-label="Posti">`}<span class="muted" style="font-size:12px">${p.kind==='staff'?'colore':'posti'}</span><span></span><button class="btn sm ghost" data-del aria-label="Elimina">×</button></div>`).join('');
    $$('#sRes .r').forEach(row=>{row.querySelectorAll('input').forEach(i=>i.onchange=()=>S.update('resources',row.dataset.id,{[i.dataset.f]:i.dataset.f==='seats'?+i.value:i.value}));row.querySelector('[data-del]').onclick=async()=>{if(confirmBox('Eliminare?'))await S.remove('resources',row.dataset.id)}})};
  const svcList=()=>{$('#sSvc').innerHTML=D('services').sort((a,b)=>(a.sort??0)-(b.sort??0)).map(s=>`<div class="r" data-id="${s.id}"><input type="text" value="${esc(s.name)}" data-f="name" aria-label="Nome">${p.kind==='staff'?`<input type="number" min="5" step="5" value="${s.minutes||30}" data-f="minutes" aria-label="Minuti">`:'<span></span>'}<input type="number" min="0" step="0.5" value="${s.price||0}" data-f="price" aria-label="Prezzo"><input type="text" value="${esc(s.category||'')}" data-f="category" aria-label="Categoria" placeholder="Categoria"><button class="btn sm ghost" data-del aria-label="Elimina">×</button></div>`).join('');
    $$('#sSvc .r').forEach(row=>{row.querySelectorAll('input').forEach(i=>i.onchange=()=>S.update('services',row.dataset.id,{[i.dataset.f]:i.type==='number'?+i.value:i.value}));row.querySelector('[data-del]').onclick=async()=>{if(confirmBox('Eliminare?'))await S.remove('services',row.dataset.id)}})};
  resList();svcList();
  $('#addR').onclick=()=>ins('resources',p.kind==='staff'?{name:'Nuovo',kind:'staff',color:'#2a54ff',sort:D('resources').length}:{name:'Tavolo '+(D('resources').length+1),kind:'table',seats:4,sort:D('resources').length});
  $('#addS').onclick=()=>ins('services',{name:'Nuovo',minutes:p.kind==='staff'?30:null,price:0,category:'',sort:D('services').length});
  $('#sPw').onchange=async e=>{st.tenant=await S.saveTenant({print_width:e.target.value})};
  $('#sAp').onchange=async e=>{st.tenant=await S.saveTenant({auto_print:e.target.checked})};
  $('#tPrint').onclick=()=>printTicket(`<h1>${esc(t.name)}</h1><p class="c">Stampa di prova</p><hr><p>Se leggi bene questo testo la stampante è pronta.</p><hr><p class="c">${new Date().toLocaleString('it-IT')}</p>`);
  const bkUrl=()=>S.mode==='cloud'?new URL('prenota.html?l='+encodeURIComponent($('#sSlug').value),location.href).href:new URL('prenota.html?locale',location.href).href;
  const upd=()=>{$('#bkUrl').textContent=bkUrl();$('#bkOpen').href=bkUrl()};$('#sSlug').oninput=upd;upd();
  $('#bkCopy').onclick=()=>copy(bkUrl());
  $('#bkSave').onclick=async()=>{const s=$('#sSlug').value.trim().toLowerCase();if(!/^[a-z0-9-]{3,40}$/.test(s)){alert('Usa solo lettere minuscole, numeri e trattini (da 3 a 40).');return}
    try{st.tenant=await S.saveTenant({slug:s,booking_enabled:$('#sBk').checked});toast('ok','Prenotazione online salvata');vSet()}catch(e){alert(/unique|duplicate/i.test(e.message||'')?'Questo indirizzo è già usato da un altro locale.':'Non salvato: '+(e.message||e))}};
  if($('#calCopy'))$('#calCopy').onclick=()=>copy(calUrl(t));
  if($('#calDl'))$('#calDl').onclick=()=>{const now=new Date(),to=addDays(now,56);downloadIcs(D('bookings').filter(b=>new Date(b.start)>=addDays(now,-1)&&new Date(b.start)<=to&&b.status!=='annullata'),'calendario.ics')};
  $('#nSave').onclick=async()=>{st.tenant=await S.saveTenant({notify_customer:$('#nCust').checked,notify_owner:$('#nOwn').value.trim()||null,auto_print_bookings:$('#nPrB').checked});toast('ok','Avvisi salvati')};
  if($('#pwF'))$('#pwF').addEventListener('submit',async e=>{e.preventDefault();const a=$('#pw1').value,b=$('#pw2').value;
    if(a!==b){alert('Le due password non sono uguali.');return}
    try{await S.setPassword(a);$('#pw1').value=$('#pw2').value='';toast('ok','Password salvata','La prossima volta entri con email e password')}
    catch(err){const t=String(err.message||err);alert(/weak|short|least/i.test(t)?'Password troppo semplice: usa almeno 8 caratteri con lettere e numeri.':/same/i.test(t)?'È uguale a quella di prima.':'Non salvata: '+t)}});
  if($('#mList')){const draw=async()=>{try{const L=await S.members();const me=(st.user?.email||'').toLowerCase();
      $('#mList').innerHTML=L.map(m=>`<div class="r mem"><span><b>${esc(m.email)}</b>${m.email===me?' <span class="muted">(tu)</span>':''}</span><span class="pill ${m.role==='owner'?'ok':''}">${m.role==='owner'?'Titolare':'Collaboratore'}</span>${m.email===me?'<span></span><span></span>':`<button class="btn sm ghost" data-pw="${esc(m.email)}" data-role="${m.role}">Nuova password</button><button class="btn sm ghost" data-rm="${esc(m.email)}" aria-label="Togli ${esc(m.email)}">×</button>`}</div>`).join('');
      $$('#mList [data-pw]').forEach(b=>b.onclick=async()=>{const pw=genPass();if(!confirmBox('Creare una password provvisoria nuova per '+b.dataset.pw+'? Quella vecchia smette di funzionare.'))return;try{await S.setAccess(b.dataset.pw,pw,b.dataset.role);credBox(b.dataset.pw,pw,st.tenant.name)}catch(e){alert(e.message||e)}});
      $$('#mList [data-rm]').forEach(b=>b.onclick=async()=>{if(!confirmBox('Togliere l\'accesso a '+b.dataset.rm+'?'))return;try{await S.removeMember(b.dataset.rm);toast('ok','Accesso tolto');draw()}catch(e){alert(e.message||e)}})}
      catch(e){$('#mList').innerHTML='<p class="muted">Non riesco a leggere la lista.</p>'}};draw();
    $('#mGen').onclick=()=>{$('#mPass').value=genPass()};
    $('#mAdd').addEventListener('submit',async e=>{e.preventDefault();const em=$('#mEmail').value.trim().toLowerCase(),pw=$('#mPass').value.trim();
      try{await S.setAccess(em,pw,$('#mRole').value);$('#mEmail').value='';$('#mPass').value=genPass();credBox(em,pw,st.tenant.name);draw()}
      catch(err){alert(/autorizzato/i.test(err.message||'')?'Solo il titolare può aggiungere persone.':(err.message||err))}})}
  $('#csv2').onclick=exportCSV;
  if($('#starter'))$('#starter').onclick=async()=>{const d=PR.seed(t.type,S.uid);await S.bulk('resources',d.resources.map(({id,...r})=>r));await S.bulk('services',d.services.map(({id,...r})=>r));await loadAll();toast('ok','Fatto: ora puoi modificarli qui sotto');vSet()};
  if($('#out'))$('#out').onclick=async()=>{await S.signOut();location.reload()};
  if($('#reseed'))$('#reseed').onclick=async()=>{if(!confirmBox('Sostituire tutti i dati con quelli di esempio?'))return;await setupType(t.type,t.name,true);await loadAll();toast('ok','Dati di esempio caricati');vSet()};
  if($('#clean'))$('#clean').onclick=async()=>{if(!confirmBox('Cancellare prenotazioni, ordini, chiamate e clienti? Restano solo '+p.res.toLowerCase()+' e '+p.svc.toLowerCase()+'.'))return;await setupType(t.type,t.name,false);await loadAll();toast('ok','Dati cancellati');vSet()};
}

/* ---------- credenziali da consegnare ---------- */
function credText(email,pass,name){return `Accesso ad Auvryz Desk${name?' – '+name:''}\nIndirizzo: https://auvryzstudio.github.io/desk/\nEmail: ${email}\nPassword provvisoria: ${pass}\nAl primo accesso ti chiederà di sceglierne una tua.`}
function credBox(email,pass,name){const txt=credText(email,pass,name);
  modal('Accesso pronto',`<p class="muted" style="margin-top:0">Manda questi dati alla persona, su WhatsApp o di persona. La password non si potrà più rivedere: se la perde, ne crei una nuova.</p>
    <div class="code" style="white-space:pre-wrap">${esc(txt)}</div>
    <div class="m-act"><button class="btn" id="cbCopy">Copia</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Manda su WhatsApp</a><span class="sp"></span><button class="btn pri" data-close>Fatto</button></div>`);
  $('#cbCopy').onclick=()=>copy(txt);}
function showCred(){let c=null;try{c=JSON.parse(sessionStorage.getItem('auvryz-desk-cred')||'null');sessionStorage.removeItem('auvryz-desk-cred')}catch{}if(c)credBox(c.email,c.pass,c.name)}

/* ---------- pannello team Auvryz ---------- */
async function vTeam(){
  $('#sub').textContent='Tutti i locali che gestite e chi può entrare';
  topActions(`<a class="btn" href="../preventivi/" target="_blank" rel="noopener">Preventivi</a><button class="btn pri" id="tNew">${ICON.plus}Nuovo locale</button>`);$('#tNew').onclick=()=>cloudOnboarding(false);
  $('#view').innerHTML='<div class="card"><div class="card-b"><p class="muted">Carico…</p></div></div>';
  let L=[];try{L=await S.teamLocali()}catch(e){$('#view').innerHTML='<div class="card"><div class="card-b"><p>Non riesco a leggere i locali: '+esc(e.message||e)+'</p></div></div>';return}
  if(st.page!=='team')return;
  const base=new URL('./',location.href).href;
  $('#view').innerHTML=`<div class="card"><div class="card-h"><h3>Locali (${L.length})</h3></div><div class="card-b team-list">${L.map(t=>{const pr=P[t.type]||P.parrucchiere;return `<div class="tl ${t.id===st.tenant.id?'on':''}">
    <div class="tl-h"><span class="biz-ic">${pr.icon}</span><div><b>${esc(t.name)}</b><small>${pr.label} · dal ${new Date(t.created_at).toLocaleDateString('it-IT')}</small></div><span class="sp"></span>
      <span class="pill ${t.booking_enabled?'ok':''}">Prenotazioni online: ${t.booking_enabled?'attive':'spente'}</span><span class="pill ${t.ai_enabled?'ok':'warn'}">AI: ${t.ai_enabled?'attiva':'da collegare'}</span></div>
    <div class="tl-p">${(t.persone||[]).map(m=>`<span class="chip">${esc(m.email)} · ${m.role==='owner'?'titolare':'collaboratore'}</span>`).join('')}</div>
    <div class="tl-a">${t.id===st.tenant.id?'<span class="muted">Stai lavorando qui</span>':`<button class="btn sm" data-open="${t.id}">Apri</button>`}<button class="btn sm" data-acc="${t.id}" data-name="${esc(t.name)}">Crea accesso</button>${t.slug&&t.booking_enabled?`<a class="btn sm ghost" target="_blank" rel="noopener" href="${base}prenota.html?l=${encodeURIComponent(t.slug)}">Pagina prenotazioni</a>`:''}</div></div>`}).join('')||'<p>Nessun locale. Crea il primo con «Nuovo locale».</p>'}</div></div>
  <div class="card"><div class="card-h"><h3>Nuovo cliente: i passaggi</h3></div><div class="card-b"><ol class="steps">
    <li><b>Nuovo locale</b>: nome, settore, email del titolare e password provvisoria.</li>
    <li><b>Impostazioni</b>: telefono, indirizzo, orari, operatori o tavoli, servizi con prezzi.</li>
    <li><b>Prenotazione online</b>: scegli l'indirizzo della pagina, attivala e metti il link su sito, Instagram e Google.</li>
    <li><b>Stampa</b>: collega la stampante termica e fai la stampa di prova.</li>
    <li>Manda al titolare i dati di accesso con «Manda su WhatsApp».</li>
    <li><b>Agente AI al telefono</b>: si collega a parte (numero, voce e codice segreto del locale).</li></ol></div></div>`;
  $$('[data-open]').forEach(b=>b.onclick=()=>{S.choose(b.dataset.open);location.hash='oggi';location.reload()});
  $$('[data-acc]').forEach(b=>b.onclick=()=>{const tid=b.dataset.acc,nm=b.dataset.name;
    modal('Crea accesso – '+esc(nm),`<form class="form" id="taF"><label>Email<input type="email" id="taE" required placeholder="titolare@email.it"></label>
      <label>Ruolo<select id="taR"><option value="owner">Titolare</option><option value="staff">Collaboratore</option></select></label>
      <label class="full">Password provvisoria<span class="pw"><input type="text" id="taP" minlength="8" required value="${genPass()}" autocomplete="off"><button type="button" class="pw-eye" id="taG">Nuova</button></span></label>
      <p class="login-msg err full" id="taErr" role="alert"></p><div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Crea accesso</button></div></form>`);
    $('#taG').onclick=()=>{$('#taP').value=genPass()};
    $('#taF').addEventListener('submit',async e=>{e.preventDefault();const em=$('#taE').value.trim().toLowerCase(),pw=$('#taP').value.trim();
      try{await S.setAccess(em,pw,$('#taR').value,tid);credBox(em,pw,nm)}catch(err){$('#taErr').textContent=err.message||String(err)}})});
}
const CFG=()=>window.AUVRYZ||{};
const slugify=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'il-mio-locale';
const calUrl=t=>(CFG().supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/desk-ai/calendar/'+t.cal_token;
function copy(txt){(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast('ok','Link copiato'),()=>prompt('Copia il link:',txt))}

/* ---------- CALENDARIO (.ics) ---------- */
const icsEsc=s=>String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
const icsDate=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function icsFor(list){const p=prof();const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Auvryz Desk//IT','CALSCALE:GREGORIAN','X-WR-CALNAME:'+icsEsc(st.tenant.name)];
  list.forEach(b=>{const s=new Date(b.start),e=new Date(s.getTime()+b.minutes*60000),r=byId('resources',b.resource_id),sv=byId('services',b.service_id);
    L.push('BEGIN:VEVENT','UID:'+b.id+'@auvryz-desk','DTSTAMP:'+icsDate(new Date()),'DTSTART:'+icsDate(s),'DTEND:'+icsDate(e),'SUMMARY:'+icsEsc(b.name+' · '+(p.kind==='staff'?(sv?.name||'Appuntamento'):persone(b.people||0))),'LOCATION:'+icsEsc(r?.name||''),'DESCRIPTION:'+icsEsc([b.phone?'Tel. '+b.phone:'',b.notes||''].filter(Boolean).join('\n')),'END:VEVENT')});
  L.push('END:VCALENDAR');return L.join('\r\n')}
function downloadIcs(list,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([icsFor(list)],{type:'text/calendar'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

/* ---------- STAMPA ---------- */
function printTicket(html,a4){
  const el=$('#print');el.innerHTML=a4?`<div class="a4">${html}</div>`:`<div class="tk" style="--pw:${st.tenant.print_width==='58'?'48mm':'72mm'}">${html}</div>`;
  setTimeout(()=>window.print(),50);
}
const tkHead=()=>`<h1>${esc(st.tenant.name)}</h1><p class="c">${esc(st.tenant.address||'')}${st.tenant.phone?'<br>Tel. '+esc(st.tenant.phone):''}</p><hr>`;
function printOrder(o,kind){
  if(!o)return;
  if(kind==='cucina'){printTicket(`<p class="c q">COMANDA CUCINA</p><p class="c big">#${o.number}</p><p class="c q">${o.kind==='consegna'?'CONSEGNA':'ASPORTO'} · ORE ${hhmm(o.time)}</p><hr>
    <table>${o.items.map(i=>`<tr><td class="q" style="width:12mm">${i.qty}×</td><td class="q">${esc(i.name)}</td></tr>`).join('')}</table>${o.notes?`<hr><p class="q">NOTE: ${esc(o.notes)}</p>`:''}<hr>
    <p>${esc(o.name)}${o.phone?' · '+esc(o.phone):''}${o.address?'<br>'+esc(o.address):''}</p><p>Arrivato: ${hhmm(o.created_at||new Date())} · ${(SRC[o.source]||[o.source])[0]}</p>`);return}
  printTicket(`${tkHead()}<p class="c q">ORDINE #${o.number}</p><p class="c">${o.kind==='consegna'?'Consegna':'Asporto'} · ${shortDate(o.time)} ore ${hhmm(o.time)}</p><hr>
    <table>${o.items.map(i=>`<tr><td>${i.qty}× ${esc(i.name)}</td><td class="r">${money(i.qty*i.price)}</td></tr>`).join('')}</table><hr>
    <table><tr><td class="tot">TOTALE</td><td class="r tot">${money(o.total)}</td></tr></table><hr><p>${esc(o.name)}${o.address?'<br>'+esc(o.address):''}</p>
    <p class="c">Documento non fiscale<br>Grazie e buon appetito!</p>`);
}
function printBooking(b){const p=prof(),r=byId('resources',b.resource_id),s=byId('services',b.service_id);
  printTicket(`${tkHead()}<p class="c q">${p.book.toUpperCase()}</p><p class="c big">${hhmm(b.start)}</p><p class="c">${longDate(b.start)}</p><hr>
    <table><tr><td>Nome</td><td class="r q">${esc(b.name)}</td></tr>${p.people?`<tr><td>Persone</td><td class="r q">${b.people}</td></tr>`:`<tr><td>Servizio</td><td class="r">${esc(s?.name||'')}</td></tr>`}<tr><td>${p.resOne}</td><td class="r">${esc(r?.name||'')}</td></tr>${b.phone?`<tr><td>Tel.</td><td class="r">${esc(b.phone)}</td></tr>`:''}</table>
    ${b.notes?`<hr><p class="q">NOTE: ${esc(b.notes)}</p>`:''}<hr><p class="c">Documento non fiscale</p>`)}
function printDay(d){const p=prof();const list=D('bookings').filter(b=>dayKey(b.start)===dayKey(d)&&b.status!=='annullata').sort((a,b)=>a.start.localeCompare(b.start));
  printTicket(`<h2 style="margin:0">${esc(st.tenant.name)}: ${p.people?'prenotazioni':'appuntamenti'} di ${longDate(d)}</h2><p>${list.length} in totale${p.people?' · '+list.reduce((a,b)=>a+(b.people||0),0)+' coperti':''}</p>
    <table><thead><tr><th>Ora</th><th>Cliente</th><th>${p.people?'Persone':'Servizio'}</th><th>${p.resOne}</th><th>Telefono</th><th>Note</th></tr></thead><tbody>${list.map(b=>`<tr><td>${hhmm(b.start)}</td><td>${esc(b.name)}</td><td>${p.people?b.people:esc(byId('services',b.service_id)?.name||'')}</td><td>${esc(byId('resources',b.resource_id)?.name||'')}</td><td>${esc(b.phone||'')}</td><td>${esc(b.notes||'')}</td></tr>`).join('')}</tbody></table>`,true)}

/* ---------- interfaccia ---------- */
let lastFocus=null;
function modal(title,body,opt={}){lastFocus=document.activeElement;const m=$('#modal');$('#mTitle').innerHTML=title;$('#mBody').innerHTML=body;m.hidden=false;m.dataset.locked=opt.locked?'1':'';
  $('.modal-card .x').hidden=!!opt.locked;$$('#modal [data-close]').forEach(b=>b.onclick=()=>closeModal());
  setTimeout(()=>{const f=m.querySelector('input:not([type=hidden]),select,textarea,button:not(.x)');f&&f.focus()},30)}
function closeModal(keep){$('#modal').hidden=true;if(!keep&&lastFocus&&lastFocus.focus)lastFocus.focus()}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&!$('#modal').dataset.locked)closeModal()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').hidden&&!$('#modal').dataset.locked)closeModal()});
function confirmBox(msg){return window.confirm(msg)}
function toast(kind,title,text='',btn,fn){const t=document.createElement('div');t.className='toast';
  t.innerHTML=`<span class="ic" style="background:${kind==='ai'?'var(--ai)':kind==='ord'?'var(--bad)':'var(--ok)'}">${kind==='ai'?'✦':kind==='ord'?'🧾':'✓'}</span><div><b>${title}</b>${text?`<span>${text}</span>`:''}</div>${btn?`<button>${btn}</button>`:''}`;
  if(btn)t.querySelector('button').onclick=()=>{fn();t.remove()};$('#toasts').appendChild(t);if(kind!=='ok')ding();setTimeout(()=>t.remove(),kind==='ok'?3500:9000)}
function ding(){try{const A=new (window.AudioContext||window.webkitAudioContext)();[880,1320].forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain();o.frequency.value=f;o.connect(g);g.connect(A.destination);const t=A.currentTime+i*.14;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.25);o.start(t);o.stop(t+.3)});setTimeout(()=>A.close(),900)}catch{}}

boot();
})();
