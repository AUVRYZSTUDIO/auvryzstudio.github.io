/* Auvryz Preventivi: app del team */
(function(){
'use strict';
const {esc,eur,unitPrice,totals,aiPrice,render,fmtDate}=window.PrevDoc;
const CFG=window.AUVRYZ||{};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=o=>JSON.parse(JSON.stringify(o));
const STATI={bozza:'Bozza',inviato:'Inviato',accettato:'Accettato',rifiutato:'Rifiutato'};
const SETTORI=['Parrucchiere','Centro estetico','Barbiere','Ristorante','Pizzeria','Bar','Negozio','Negozio di telefonia','Gioielleria','Palestra','Officina','Altro'];
let sb,user,me={ruolo:'admin',provvigione:0},S=clone(window.PREV_DEFAULT),list=[],cur=null,dirty=false;
const isAdmin=()=>me.ruolo==='admin';
const DESK_TIPI={parrucchiere:'Parrucchiere',estetista:'Centro estetico',barbiere:'Barbiere',ristorante:'Ristorante',pizzeria:'Pizzeria'};

/* ---------- avvio ---------- */
async function boot(){
  sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return showLogin();
  user=session.user;
  const {data:team}=await sb.rpc('desk_sono_team');
  if(!team)return showLogin('Questo account non fa parte del team Auvryz.');
  try{const {data:io,error:eio}=await sb.rpc('team_io');if(!eio&&io)me=io}catch{}
  $$('.only-admin').forEach(a=>a.hidden=!isAdmin());
  $('#login').hidden=true;$('#app').hidden=false;$('#who').innerHTML=`${esc(me.nome||user.email)} · ${isAdmin()?'amministratore':'venditore'} · <button class="linkbtn" id="out">Esci</button>`;
  $('#out').onclick=async()=>{await sb.auth.signOut();location.reload()};
  const {data:imp}=await sb.from('prev_impostazioni').select('data').eq('id',1).maybeSingle();
  if(imp&&imp.data&&imp.data.categorie)S=Object.assign(clone(window.PREV_DEFAULT),imp.data);
  await loadList();
  addEventListener('hashchange',route);route();
  addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
}
function showLogin(msg){
  $('#login').hidden=false;$('#app').hidden=true;
  if(msg){$('#lMsg').textContent=msg;$('#lMsg').className='msg err'}
  try{$('#lEmail').value=localStorage.getItem('auvryz-desk-email')||''}catch{}
  $('#loginForm').onsubmit=async e=>{e.preventDefault();$('#lGo').disabled=true;$('#lMsg').textContent='Accesso…';$('#lMsg').className='msg';
    const {error}=await sb.auth.signInWithPassword({email:$('#lEmail').value.trim().toLowerCase(),password:$('#lPass').value});
    if(error){$('#lGo').disabled=false;$('#lMsg').className='msg err';$('#lMsg').textContent=/invalid/i.test(error.message)?'Email o password sbagliate.':error.message;return}
    location.reload()};
}
async function loadList(){const {data,error}=await sb.from('preventivi').select('*').order('created_at',{ascending:false}).limit(500);if(error)return toast('Errore: '+error.message,'err');list=data||[]}

/* ---------- navigazione ---------- */
function route(){
  closeModal();
  const h=(location.hash||'#elenco').slice(1);const [v,id]=h.split('/');
  if(dirty&&ccur&&!(v==='contratto')){if(!confirm('Il contratto ha modifiche non salvate. Uscire lo stesso?')){history.replaceState(null,'',ccur.id?'#contratto/'+ccur.id:'#contratto/nuovo');return}dirty=false}
  if(dirty&&cur&&!(v==='modifica'&&id===cur.id)&&!(v==='nuovo'&&!cur.id)){if(!confirm('Ci sono modifiche non salvate. Uscire lo stesso?')){history.replaceState(null,'',cur.id?'#modifica/'+cur.id:'#nuovo');return}dirty=false}
  $$('.tabs a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.v===v||(v==='modifica'&&a.dataset.v==='nuovo')||(v==='contratto'&&a.dataset.v==='contratti')));
  if(v==='nuovo'){if(!cur||cur.id||!dirty)cur=newQuote();editor()}
  else if(v==='modifica'){const q=list.find(x=>x.id===id);if(!q){location.hash='elenco';return}if(!cur||cur.id!==id){cur=clone(q)}editor()}
  else if(v==='listino')vListino();
  else if(v==='admin'&&isAdmin())vAdmin();
  else if(v==='contratti')vContratti();
  else if(v==='contratto')vContratto(id);
  else vElenco();
  scrollTo(0,0);
}
function newQuote(){return {id:null,numero:null,stato:'bozza',cliente:{},righe:[],opzioni:{sconto:0,urgenza:0,scontoMese:0,iva:S.iva,acconto:S.acconto,validita:S.validita,intro:'Ecco la proposta per il tuo locale. Prima di pagare qualsiasi cosa ti facciamo vedere la demo funzionante.'},note:'',condiviso:false}}

/* ---------- elenco ---------- */
function vElenco(){
  const f={q:'',stato:''};
  const draw=()=>{const L=list.filter(p=>(!f.stato||p.stato===f.stato)&&(!f.q||JSON.stringify(p.cliente).toLowerCase().includes(f.q)||String(p.numero).includes(f.q)));
    const acc=list.filter(p=>p.stato==='accettato');
    $('#kpi').innerHTML=`<div><span>Preventivi</span><b>${list.length}</b></div><div><span>In attesa</span><b>${list.filter(p=>p.stato==='inviato').length}</b></div><div><span>Accettati</span><b>${acc.length}</b></div><div><span>Incasso accettati</span><b>${eur(acc.reduce((a,p)=>a+(+p.totali?.una||0),0))}</b><small>+ ${eur(acc.reduce((a,p)=>a+(+p.totali?.mese||0),0))} al mese</small></div>`;
    $('#lst').innerHTML=L.length?L.map(p=>`<a class="row" href="#modifica/${p.id}"><span class="num">${esc(p.numero)}</span><span class="cl"><b>${esc(p.cliente?.attivita||'Senza nome')}</b><small>${esc([p.cliente?.settore,p.cliente?.citta].filter(Boolean).join(' · '))} · ${fmtDate(p.created_at)}${isAdmin()&&p.creato_da&&p.creato_da!==user.email?' · di '+esc(p.creato_da.split('@')[0]):''}</small></span><span class="tot"><b>${eur(p.totali?.una||0)}</b>${p.totali?.mese?`<small>+ ${eur(p.totali.mese)}/mese</small>`:''}</span><span class="st st-${p.stato}">${STATI[p.stato]}</span></a>`).join(''):`<div class="empty"><p>${list.length?'Nessun preventivo con questi filtri.':'Ancora nessun preventivo.'}</p><a class="btn pri" href="#nuovo">Fai il primo preventivo</a></div>`};
  $('#view').innerHTML=`<div class="head"><div><h1>Preventivi</h1><p class="muted">${isAdmin()?'Tutti i preventivi del team, salvati online.':'I tuoi preventivi, salvati online.'}</p></div><a class="btn pri" href="#nuovo">+ Nuovo preventivo</a></div>
    <div class="kpi" id="kpi"></div>
    <div class="filters"><input type="search" id="fq" placeholder="Cerca per nome, città o numero" aria-label="Cerca"><select id="fs" aria-label="Stato"><option value="">Tutti gli stati</option>${Object.entries(STATI).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
    <div class="list" id="lst"></div>`;
  $('#fq').oninput=e=>{f.q=e.target.value.trim().toLowerCase();draw()};$('#fs').onchange=e=>{f.stato=e.target.value;draw()};draw();
}

/* ---------- editor ---------- */
const allVoci=()=>S.categorie.flatMap(c=>c.voci.map(v=>({...v,cat:c.nome})));
function addVoce(id,qta=1){const v=allVoci().find(x=>x.id===id);if(!v)return;
  const ex=cur.righe.find(r=>r.voce===id&&!r.manuale);
  if(ex&&!['pagina','lingua','video','formazione','catalogo'].includes(id)){ex.qta=(+ex.qta||0)+qta;return}
  if(ex){ex.qta=(+ex.qta||0)+qta;return}
  cur.righe.push({id:uid(),voce:v.id,nome:v.nome,desc:v.desc,unita:v.unita,qta,ore:v.ore??null,prezzoFisso:v.prezzo??null,tipo:v.tipo||'una'})}
function editor(){
  const c=cur.cliente,o=cur.opzioni;
  $('#view').innerHTML=`<div class="head"><div><h1>${cur.numero?'Preventivo '+esc(cur.numero):'Nuovo preventivo'}</h1><p class="muted">${cur.id?'Ultima modifica '+fmtDate(cur.updated_at):'Scegli le voci: prezzi e tempi si calcolano da soli.'}</p></div>
    <div class="acts"><select id="eSt" aria-label="Stato">${Object.entries(STATI).map(([k,v])=>`<option value="${k}" ${cur.stato===k?'selected':''}>${v}</option>`).join('')}</select>
    ${cur.id?'<button class="btn ghost" id="eDel">Elimina</button><button class="btn" id="eDup">Duplica</button>':''}${cur.id&&cur.stato==='accettato'?`<button class="btn" id="eContr">Contratto</button>`:''}${cur.id&&cur.stato==='accettato'?`<button class="btn" id="eDesk">${cur.opzioni.desk_tenant?'Attivato nel Desk ✓':'Attiva nel Desk'}</button>`:''}<button class="btn" id="ePdf">Scarica PDF</button><button class="btn ghost" id="ePrint">Stampa</button><button class="btn" id="eShare">Link per il cliente</button><button class="btn pri" id="eSave">Salva</button></div></div>
  <div class="ed">
   <div class="ed-l">
    <section class="card"><h2>1. Cliente</h2><div class="form">
      <label>Nome attività<input id="cA" value="${esc(c.attivita||'')}" placeholder="Es. Pizzeria Da Gino"></label>
      <label>Settore<input id="cS" list="settori" value="${esc(c.settore||'')}" placeholder="Scegli o scrivi"><datalist id="settori">${SETTORI.map(x=>`<option value="${x}">`).join('')}</datalist></label>
      <label>Referente<input id="cR" value="${esc(c.referente||'')}" placeholder="Nome e cognome"></label>
      <label>Città<input id="cC" value="${esc(c.citta||'')}"></label>
      <label>Telefono<input id="cT" type="tel" value="${esc(c.telefono||'')}"></label>
      <label>Email<input id="cE" type="email" value="${esc(c.email||'')}"></label></div></section>

    <section class="card"><h2>2. Pacchetti veloci</h2><p class="muted">Aggiungono in un colpo le voci più usate. Poi togli o aggiungi quello che serve.</p>
      <div class="chips">${S.pacchetti.map(p=>`<button class="chip" data-pk="${p.id}">+ ${esc(p.nome)}</button>`).join('')}</div></section>

    <section class="card"><h2>3. Voci dal listino</h2><div class="cats">${S.categorie.map(cat=>`<details ${cat.id==='sito'?'open':''}><summary>${esc(cat.nome)}<span>${cat.voci.length}</span></summary>${cat.voci.map(v=>`<div class="voce"><div><b>${esc(v.nome)}</b><small>${esc(v.desc)}</small></div><span class="vp">${v.prezzo!=null?eur(v.prezzo)+(v.tipo==='mese'?'/mese':v.tipo==='anno'?'/anno':''):`${(v.ore+'').replace('.',',')} h · ${eur(unitPrice({ore:v.ore},S))}`}</span><button class="btn sm" data-add="${v.id}" aria-label="Aggiungi ${esc(v.nome)}">+</button></div>`).join('')}</details>`).join('')}</div>
      <button class="btn ghost sm" id="eFree" style="margin-top:10px">+ Voce libera</button></section>

    <section class="card ai"><h2>4. Assistente AI al telefono: chiamate al mese</h2>
      <div class="form">
        <label class="full">Chiamate al mese: <b id="aiN"></b><input type="range" id="aiCalls" min="50" max="2000" step="50" value="${o.aiCalls||300}"></label>
        <div class="full chips">${[100,300,600,1000,1500].map(n=>`<button class="chip" data-calls="${n}">${n}</button>`).join('')}</div>
        <label>Durata media (minuti)<input type="number" id="aiDur" min="0.5" step="0.5" value="${o.aiDur||S.ai.durataMedia}"></label>
        <label>Prezzo al mese<input type="number" id="aiPrice" min="0" step="1" placeholder="consigliato"></label></div>
      <div class="aibox" id="aiBox"></div>
      <button class="btn pri" id="aiAdd">Aggiungi al preventivo</button></section>

    <section class="card"><h2>5. Righe del preventivo</h2><div id="rows"></div></section>

    <section class="card"><h2>6. Sconti e condizioni</h2><div class="form">
      <label>Sconto una tantum %<input type="number" id="oSc" min="0" max="100" value="${o.sconto||0}"></label>
      <label>Sconto canoni mensili %<input type="number" id="oScM" min="0" max="100" value="${o.scontoMese||0}"></label>
      <label>Urgenza (aumento %)<input type="number" id="oUr" min="0" max="100" value="${o.urgenza||0}"></label>
      <label>Acconto %<input type="number" id="oAc" min="0" max="100" value="${o.acconto??S.acconto}"></label>
      <label>Pagamento del lavoro<select id="oRa"><option value="1" ${(o.rate||1)==1?'selected':''}>Acconto + saldo</option>${[2,3,4,6].map(n=>`<option value="${n}" ${o.rate==n?'selected':''}>${n} rate mensili</option>`).join('')}</select></label>
      <label>Prova gratuita dei canoni<select id="oPr">${[0,1,2,3].map(n=>`<option value="${n}" ${(o.prova||0)==n?'selected':''}>${n?n+(n===1?' mese':' mesi'):'Nessuna'}</option>`).join('')}</select></label>
      <label>Validità (giorni)<input type="number" id="oVa" min="1" value="${o.validita??S.validita}"></label>
      <label>IVA % <small>(0 = non indicata)</small><input type="number" id="oIva" min="0" max="30" value="${o.iva??S.iva}"></label>
      <label class="full">Frase iniziale<textarea id="oIn" rows="2">${esc(o.intro||'')}</textarea></label>
      <label class="full">Note per il cliente<textarea id="oNo" rows="3" placeholder="Es. foto fornite dal cliente, stampante non inclusa…">${esc(cur.note||'')}</textarea></label></div></section>
   </div>
   <aside class="ed-r"><div class="sticky">
     <div class="int" id="int"></div>
     <div class="paper" id="paper"></div>
   </div></aside>
  </div>`;
  const bind=(sel,fn)=>{const el=$(sel);el.addEventListener('input',()=>{fn(el.value);dirty=true;refresh()})};
  bind('#cA',v=>c.attivita=v);bind('#cS',v=>c.settore=v);bind('#cR',v=>c.referente=v);bind('#cC',v=>c.citta=v);bind('#cT',v=>c.telefono=v);bind('#cE',v=>c.email=v);
  bind('#oSc',v=>o.sconto=+v);bind('#oRa',v=>o.rate=+v);bind('#oPr',v=>o.prova=+v);bind('#oScM',v=>o.scontoMese=+v);bind('#oUr',v=>o.urgenza=+v);bind('#oAc',v=>o.acconto=+v);bind('#oVa',v=>o.validita=+v);bind('#oIva',v=>o.iva=+v);bind('#oIn',v=>o.intro=v);bind('#oNo',v=>cur.note=v);
  $('#eSt').onchange=e=>{cur.stato=e.target.value;dirty=true};
  $$('[data-pk]').forEach(b=>b.onclick=()=>{const p=S.pacchetti.find(x=>x.id===b.dataset.pk);p.voci.forEach(id=>{if(!cur.righe.some(r=>r.voce===id))addVoce(id)});dirty=true;refresh();toast('Aggiunto: '+p.nome)});
  $$('[data-add]').forEach(b=>b.onclick=()=>{addVoce(b.dataset.add);dirty=true;refresh();b.classList.add('done');setTimeout(()=>b.classList.remove('done'),600)});
  $('#eFree').onclick=()=>{cur.righe.push({id:uid(),voce:null,nome:'Voce libera',desc:'',unita:'a corpo',qta:1,ore:1,prezzoFisso:null,tipo:'una'});dirty=true;refresh()};
  // AI
  const aiCalc=()=>{const n=+$('#aiCalls').value,d=+$('#aiDur').value||S.ai.durataMedia;o.aiCalls=n;o.aiDur=d;const r=aiPrice(n,d,S.ai);const pr=+$('#aiPrice').value||r.prezzo;$('#aiN').textContent=n;
    $('#aiBox').innerHTML=`<div><span>Minuti stimati</span><b>${r.minuti.toLocaleString('it-IT')}</b></div><div><span>Costo per noi</span><b>${eur(r.costo)}</b></div><div><span>Prezzo consigliato</span><b>${eur(r.prezzo)}</b></div><div class="${pr-r.costo<0?'bad':'ok'}"><span>Guadagno al mese</span><b>${eur(pr-r.costo)}</b></div>`;return {n,d,r,pr}};
  ['#aiCalls','#aiDur','#aiPrice'].forEach(s=>$(s).addEventListener('input',aiCalc));
  $$('[data-calls]').forEach(b=>b.onclick=()=>{$('#aiCalls').value=b.dataset.calls;aiCalc()});aiCalc();
  $('#aiAdd').onclick=()=>{const {n,d,r,pr}=aiCalc();cur.righe=cur.righe.filter(x=>x.voce!=='ai_canone');
    cur.righe.push({id:uid(),voce:'ai_canone',nome:`Assistente AI al telefono – fino a ${n} chiamate al mese`,desc:`Risponde 24 ore su 24, prenota e prende ordini. Circa ${r.minuti.toLocaleString('it-IT')} minuti di conversazione al mese inclusi.`,unita:'mese',qta:1,ore:null,prezzoFisso:pr,tipo:'mese',costo:r.costo});
    if(!cur.righe.some(x=>x.voce==='ai_setup'))addVoce('ai_setup');dirty=true;refresh();toast('Canone AI aggiunto')};
  if($('#eDesk'))$('#eDesk').onclick=attivaDesk;
  if($('#eContr'))$('#eContr').onclick=async()=>{await loadContr();const ex=clist.find(c=>c.preventivo_id===cur.id&&c.stato!=='annullato');if(ex){location.hash='contratto/'+ex.id;return}ccur=contrDaPreventivo(list.find(p=>p.id===cur.id)||cur);location.hash='contratto/nuovo'};
  $('#eSave').onclick=save;$('#ePrint').onclick=printDoc;$('#ePdf').onclick=()=>pdfDi(()=>{totals(cur,S);return render(cur,S)},'Preventivo '+(cur.numero||'bozza')+' '+(cur.cliente.attivita||''),'#ePdf');$('#eShare').onclick=share;
  if($('#eDel'))$('#eDel').onclick=async()=>{if(!confirm('Eliminare il preventivo '+cur.numero+'? Il link del cliente smette di funzionare.'))return;const {error}=await sb.from('preventivi').delete().eq('id',cur.id);if(error)return toast(error.message,'err');dirty=false;cur=null;await loadList();location.hash='elenco';toast('Preventivo eliminato')};
  if($('#eDup'))$('#eDup').onclick=()=>{const q=clone(cur);q.id=null;q.numero=null;q.stato='bozza';q.condiviso=false;delete q.token;cur=q;dirty=true;history.replaceState(null,'','#nuovo');editor();toast('Copia creata: ricordati di salvarla')};
  refresh();
}
function refresh(){
  const t=totals(cur,S);
  $('#rows').innerHTML=cur.righe.length?`<div class="rh"><span>Voce</span><span>Q.tà</span><span>Ore</span><span>Prezzo</span><span>Tipo</span><span></span></div>`+cur.righe.map(r=>`<div class="rr" data-id="${r.id}">
    <div class="rn"><input value="${esc(r.nome)}" data-f="nome" aria-label="Nome voce"><textarea rows="1" data-f="desc" aria-label="Descrizione" placeholder="Descrizione per il cliente">${esc(r.desc||'')}</textarea></div>
    <input type="number" min="0" step="0.5" value="${r.qta}" data-f="qta" aria-label="Quantità">
    <input type="number" min="0" step="0.5" value="${r.ore??''}" data-f="ore" aria-label="Ore per unità" ${r.prezzoFisso!=null||r.manuale?'disabled title="Prezzo fisso"':''}>
    <div class="rp"><input type="number" min="0" step="1" value="${r._unit}" data-f="prezzo" aria-label="Prezzo unitario" class="${r.manuale?'man':''}"><small>${eur(r._imp)}</small></div>
    <select data-f="tipo" aria-label="Tipo"><option value="una" ${r.tipo==='una'?'selected':''}>una volta</option><option value="mese" ${r.tipo==='mese'?'selected':''}>al mese</option><option value="anno" ${r.tipo==='anno'?'selected':''}>all'anno</option></select>
    <button class="btn sm ghost" data-del aria-label="Togli">×</button></div>`).join(''):'<p class="muted">Aggiungi voci dal listino o un pacchetto veloce.</p>';
  $$('#rows .rr').forEach(row=>{const r=cur.righe.find(x=>x.id===row.dataset.id);
    row.querySelectorAll('[data-f]').forEach(el=>el.addEventListener('change',()=>{const f=el.dataset.f;
      if(f==='prezzo'){r.manuale=true;r.prezzo=+el.value}else if(f==='qta'||f==='ore')r[f]=+el.value;else r[f]=el.value;
      if(f==='ore'){r.manuale=false;r.prezzo=null;delete r.prezzoCalc}dirty=true;refresh()}));
    row.querySelector('[data-del]').onclick=()=>{cur.righe=cur.righe.filter(x=>x!==r);dirty=true;refresh()}});
  const aiCost=cur.righe.filter(r=>r.costo).reduce((a,r)=>a+r.costo*(+r.qta||1),0);
  cur.totali={una:t.una,mese:t.mese,anno:t.anno,primoAnno:t.primoAnno,giorni:t.ore?t.giorni:null,interno:{ore:t.ore,costoAi:aiCost}};
  $('#int').innerHTML=`<b>Solo per noi</b><div><span>Ore di lavoro</span><b>${(Math.round(t.ore*10)/10).toLocaleString('it-IT')} h</b></div><div><span>Consegna stimata</span><b>${t.ore?t.giorni+' giorni':'—'}</b></div><div><span>Guadagno orario</span><b>${t.ore?eur(t.una/t.ore)+'/h':'—'}</b></div>${aiCost?`<div><span>Costo AI al mese</span><b>${eur(aiCost)}</b></div>`:''}`;
  $('#paper').innerHTML=render(cur,S,{totali:t});
}
const clean=righe=>righe.map(r=>{const x={...r,prezzoCalc:r._unit};Object.keys(x).forEach(k=>k[0]==='_'&&delete x[k]);return x});
async function save(){
  const b=$('#eSave');b.disabled=true;b.textContent='Salvo…';
  try{
    if(!cur.cliente.attivita){toast('Scrivi almeno il nome dell\'attività','err');return}
    totals(cur,S);
    const row={stato:cur.stato,cliente:cur.cliente,righe:clean(cur.righe),opzioni:cur.opzioni,totali:cur.totali,note:cur.note,updated_at:new Date().toISOString()};
    let res;
    if(cur.id)res=await sb.from('preventivi').update(row).eq('id',cur.id).select().single();
    else{const {data:num,error:e1}=await sb.rpc('prev_nuovo_numero');if(e1)throw e1;res=await sb.from('preventivi').insert({...row,numero:num,creato_da:user.email}).select().single()}
    if(res.error)throw res.error;
    cur=clone(res.data);dirty=false;await loadList();toast('Preventivo '+cur.numero+' salvato');
    history.replaceState(null,'','#modifica/'+cur.id);editor();
  }catch(e){toast('Non salvato: '+(e.message||e),'err')}
  finally{if(b.isConnected){b.disabled=false;b.textContent='Salva'}}
}
function printDoc(){
  totals(cur,S);$('#printArea').innerHTML=render(cur,S);
  const old=document.title;document.title='Preventivo '+(cur.numero||'bozza')+' - '+(cur.cliente.attivita||'');
  setTimeout(()=>{print();document.title=old},150);
}
async function share(){
  if(!cur.id||dirty){await save();if(!cur.id||dirty)return}
  if(!cur.condiviso){const {data,error}=await sb.from('preventivi').update({condiviso:true,stato:cur.stato==='bozza'?'inviato':cur.stato}).eq('id',cur.id).select().single();if(error)return toast(error.message,'err');cur=clone(data);await loadList();$('#eSt').value=cur.stato}
  const url=new URL('vedi.html?t='+cur.token,location.href).href;
  const txt=`Ciao${cur.cliente.referente?' '+cur.cliente.referente.split(' ')[0]:''}! Ecco il preventivo per ${cur.cliente.attivita}: ${url}\nSe hai domande scrivimi pure. Ricorda che prima di pagare ti facciamo vedere la demo.`;
  const wa='https://wa.me/'+String(cur.cliente.telefono||'').replace(/\D/g,'').replace(/^(3\d{8,9})$/,'39$1')+'?text='+encodeURIComponent(txt);
  modal('Link per il cliente',`<p class="muted" style="margin-top:0">Il cliente vede il preventivo (senza ore e costi interni) e può accettarlo con un tocco. Lo stato qui si aggiorna da solo.</p>
    <div class="code">${esc(url)}</div>
    <div class="m-act"><button class="btn" id="shC">Copia link</button><a class="btn" target="_blank" rel="noopener" href="${esc(url)}">Apri</a><a class="btn pri" target="_blank" rel="noopener" href="${esc(wa)}">Manda su WhatsApp</a><span class="sp"></span><button class="btn ghost" id="shOff">Disattiva link</button></div>`);
  $('#shC').onclick=()=>Salva.copia(url).then(ok=>ok&&toast('Link copiato'));
  $('#shOff').onclick=async()=>{const {error}=await sb.from('preventivi').update({condiviso:false}).eq('id',cur.id);if(error)return toast(error.message,'err');cur.condiviso=false;await loadList();closeModal();toast('Link disattivato')};
}

/* ---------- listino e tempario ---------- */
function vListino(){
  const L=clone(S);
  const draw=()=>{$('#view').innerHTML=`<div class="head"><div><h1>Listino e tempario</h1><p class="muted">Ore previste per ogni lavoro e prezzi fissi dei canoni. Vale per i preventivi nuovi; quelli già fatti non cambiano.</p></div><div class="acts">${isAdmin()?'<button class="btn" id="lReset">Ripristina valori iniziali</button><button class="btn pri" id="lSave">Salva listino</button>':'<span class="muted">Solo un amministratore può modificarlo</span>'}</div></div>
    <section class="card"><h2>Regole generali</h2><div class="form f4">
      <label>Tariffa oraria (€)<input type="number" min="0" data-g="tariffa" value="${L.tariffa}"></label>
      <label>Ore di lavoro al giorno<input type="number" min="1" data-g="orePerGiorno" value="${L.orePerGiorno}"></label>
      <label>Arrotonda prezzi a (€)<input type="number" min="0" data-g="arrotonda" value="${L.arrotonda}"></label>
      <label>Acconto %<input type="number" min="0" max="100" data-g="acconto" value="${L.acconto}"></label>
      <label>Validità (giorni)<input type="number" min="1" data-g="validita" value="${L.validita}"></label>
      <label>IVA % predefinita<input type="number" min="0" data-g="iva" value="${L.iva}"></label></div></section>
    <section class="card"><h2>Chiamate AI</h2><p class="muted">Costo al minuto = voce AI + linea telefonica. Controlla i prezzi del fornitore ogni tanto.</p><div class="form f4">
      <label>Costo al minuto (€)<input type="number" step="0.01" min="0" data-a="costoMinuto" value="${L.ai.costoMinuto}"></label>
      <label>Numero di telefono al mese (€)<input type="number" step="0.5" min="0" data-a="numeroMese" value="${L.ai.numeroMese}"></label>
      <label>Ricarico %<input type="number" min="0" data-a="margine" value="${L.ai.margine}"></label>
      <label>Canone minimo (€)<input type="number" min="0" data-a="minimo" value="${L.ai.minimo}"></label>
      <label>Durata media chiamata (min)<input type="number" step="0.5" min="0.5" data-a="durataMedia" value="${L.ai.durataMedia}"></label></div></section>
    <section class="card"><h2>Dati dello studio sul preventivo</h2><div class="form">
      <label>Nome<input data-s="nome" value="${esc(L.studio.nome)}"></label><label>Sito<input data-s="sito" value="${esc(L.studio.sito)}"></label>
      <label>Email<input data-s="email" value="${esc(L.studio.email)}"></label><label>Telefono<input data-s="telefono" value="${esc(L.studio.telefono||'')}"></label>
      <label>Intestatario (nome e cognome o ditta)<input data-s="intestatario" value="${esc(L.studio.intestatario||'')}" placeholder="Chi firma ricevute e fatture"></label><label>Codice fiscale o P.IVA<input data-s="cf" value="${esc(L.studio.cf||'')}"></label>
      <label class="full">Indirizzo<input data-s="indirizzo" value="${esc(L.studio.indirizzo||'')}"></label>
      <label class="full">Come pagare (si vede sul preventivo)<input data-s="pagamenti" value="${esc(L.studio.pagamenti||'')}" placeholder="Es. Bonifico su IBAN IT00…, carta o PayPal"></label>
      <label class="full">Frase in fondo al preventivo<textarea data-s="nota" rows="2">${esc(L.studio.nota)}</textarea></label></div></section>
    ${L.categorie.map((c,ci)=>`<section class="card"><h2>${esc(c.nome)}</h2><div class="lt"><div class="lh"><span>Voce e descrizione</span><span>Unità</span><span>Ore</span><span>Prezzo fisso</span><span>Tipo</span><span>Prezzo</span><span></span></div>${c.voci.map((v,vi)=>`<div class="lr" data-c="${ci}" data-i="${vi}">
      <div class="rn"><input value="${esc(v.nome)}" data-v="nome" aria-label="Nome"><textarea rows="1" data-v="desc" aria-label="Descrizione">${esc(v.desc)}</textarea></div>
      <input value="${esc(v.unita)}" data-v="unita" aria-label="Unità">
      <input type="number" step="0.5" min="0" value="${v.ore??''}" data-v="ore" aria-label="Ore" placeholder="—">
      <input type="number" step="1" min="0" value="${v.prezzo??''}" data-v="prezzo" aria-label="Prezzo fisso" placeholder="—">
      <select data-v="tipo" aria-label="Tipo"><option value="una" ${v.tipo==='una'?'selected':''}>una volta</option><option value="mese" ${v.tipo==='mese'?'selected':''}>al mese</option><option value="anno" ${v.tipo==='anno'?'selected':''}>all'anno</option></select>
      <span class="vp">${v.prezzo!=null&&v.prezzo!==''?eur(v.prezzo):eur(unitPrice({ore:v.ore},L))}</span>
      <button class="btn sm ghost" data-vdel aria-label="Elimina voce">×</button></div>`).join('')}</div><button class="btn sm ghost" data-vadd="${ci}">+ Aggiungi voce</button></section>`).join('')}`;
    if(!isAdmin()){$$('#view input,#view textarea,#view select,#view [data-vdel],#view [data-vadd]').forEach(i=>i.disabled=true);return}
    $$('[data-g]').forEach(i=>i.onchange=()=>{L[i.dataset.g]=+i.value;draw()});
    $$('[data-a]').forEach(i=>i.onchange=()=>{L.ai[i.dataset.a]=+i.value});
    $$('[data-s]').forEach(i=>i.onchange=()=>{L.studio[i.dataset.s]=i.value});
    $$('.lr').forEach(r=>{const v=L.categorie[r.dataset.c].voci[r.dataset.i];r.querySelectorAll('[data-v]').forEach(i=>i.onchange=()=>{const f=i.dataset.v;
      if(f==='ore'||f==='prezzo')v[f]=i.value===''?null:+i.value;else v[f]=i.value;if(f==='prezzo'&&v.prezzo!=null)v.ore=null;draw()});
      r.querySelector('[data-vdel]').onclick=()=>{if(confirm('Eliminare «'+v.nome+'» dal listino?')){L.categorie[r.dataset.c].voci.splice(r.dataset.i,1);draw()}}});
    $$('[data-vadd]').forEach(b=>b.onclick=()=>{L.categorie[b.dataset.vadd].voci.push({id:'v'+Date.now().toString(36),nome:'Nuova voce',desc:'',unita:'a corpo',ore:1,tipo:'una'});draw()});
    $('#lReset').onclick=()=>{if(confirm('Rimettere tutti i valori iniziali? Le tue modifiche al listino si perdono quando salvi.')){Object.assign(L,clone(window.PREV_DEFAULT));draw()}};
    $('#lSave').onclick=async()=>{const {error}=await sb.from('prev_impostazioni').upsert({id:1,data:L,updated_at:new Date().toISOString(),updated_by:user.email});if(error)return toast('Non salvato: '+error.message,'err');S=clone(L);toast('Listino salvato')};
  };draw();
}


/* ---------- attiva il cliente nel Desk ---------- */
const genPass=()=>{const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';const a=new Uint32Array(10);crypto.getRandomValues(a);return [...a].map(x=>c[x%c.length]).join('').replace(/^(.{5})/,'$1-')};
function guessTipo(settore){const t=String(settore||'').toLowerCase();if(/pizz/.test(t))return'pizzeria';if(/ristor|osteria|trattoria|bar/.test(t))return'ristorante';if(/barb/.test(t))return'barbiere';if(/estet|beauty|nail|unghie/.test(t))return'estetista';return'parrucchiere'}
function credBox(title,txt){modal(title,`<p class="muted" style="margin-top:0">Manda questi dati alla persona, su WhatsApp o di persona. La password non si potrà più rivedere: se la perde, ne crei una nuova.</p><div class="code" style="white-space:pre-wrap">${esc(txt)}</div>
  <div class="m-act"><button class="btn" id="cbC">Copia</button><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Manda su WhatsApp</a><span class="sp"></span><button class="btn ghost" data-close>Fatto</button></div>`);
  $('#cbC').onclick=()=>Salva.copia(txt).then(ok=>ok&&toast('Copiato'))}
function attivaDesk(){
  if(cur.opzioni.desk_tenant){toast('Questo cliente è già attivo nel Desk');window.open('../desk/#team','_blank');return}
  const c=cur.cliente;
  modal('Attiva nel Desk',`<form class="form" id="adF"><label class="full">Nome del locale<input id="adN" required value="${esc(c.attivita||'')}"></label>
    <label>Tipo di locale<select id="adT">${Object.entries(DESK_TIPI).map(([k,v])=>`<option value="${k}" ${guessTipo(c.settore)===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Email del titolare<input type="email" id="adE" required value="${esc(c.email||'')}"></label>
    <label class="full">Password provvisoria<input id="adP" minlength="8" required value="${genPass()}"></label>
    <p class="msg err full" id="adErr" role="alert"></p>
    <div class="full m-act"><span class="sp"></span><button class="btn pri" type="submit">Crea il locale</button></div></form>`);
  $('#adF').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;$('#adErr').textContent='';
    try{const {data:tid,error:e1}=await sb.rpc('desk_crea_locale',{p_name:$('#adN').value.trim(),p_type:$('#adT').value,p_owner_email:null});if(e1)throw e1;
      const em=$('#adE').value.trim().toLowerCase(),pw=$('#adP').value.trim();
      const {error:e2}=await sb.rpc('desk_imposta_accesso',{p_tenant:tid,p_email:em,p_password:pw,p_role:'owner'});if(e2)throw e2;
      cur.opzioni.desk_tenant=tid;await sb.from('preventivi').update({opzioni:cur.opzioni}).eq('id',cur.id);await loadList();
      credBox('Locale creato nel Desk',`Accesso ad Auvryz Desk – ${$('#adN').value.trim()}\nIndirizzo: https://auvryzstudio.github.io/desk/\nEmail: ${em}\nPassword provvisoria: ${pw}\nAl primo accesso ti chiederà di sceglierne una tua.`);
      editor()}
    catch(err){b.disabled=false;$('#adErr').textContent=err.message||String(err)}};
}

/* ---------- admin: collaboratori ---------- */
async function vAdmin(){
  $('#view').innerHTML='<div class="head"><div><h1>Collaboratori</h1><p class="muted">Chi può fare preventivi, con quale ruolo e quanto ha venduto.</p></div><button class="btn pri" id="aNew">+ Aggiungi collaboratore</button></div><div class="card"><p class="muted">Carico…</p></div>';
  $('#aNew').onclick=()=>editColl(null);
  const {data:L,error}=await sb.rpc('team_lista');
  if(error){$('#view .card').innerHTML='<p>Non riesco a leggere i collaboratori: '+esc(error.message)+'</p><p class="muted">Se hai appena aggiornato il database, ricarica la pagina.</p>';return}
  const tot=L.reduce((a,x)=>({inc:a.inc+(+x.incasso||0),can:a.can+(+x.canoni||0),prov:a.prov+(+x.incasso||0)*(+x.provvigione||0)/100}),{inc:0,can:0,prov:0});
  $('#view').innerHTML=`<div class="head"><div><h1>Collaboratori</h1><p class="muted">Chi può fare preventivi, con quale ruolo e quanto ha venduto.</p></div><button class="btn pri" id="aNew">+ Aggiungi collaboratore</button></div>
   <div class="kpi"><div><span>Collaboratori attivi</span><b>${L.filter(x=>x.attivo).length}</b></div><div><span>Venduto (una tantum)</span><b>${eur(tot.inc)}</b></div><div><span>Canoni venduti</span><b>${eur(tot.can)}</b><small>al mese</small></div><div><span>Provvigioni maturate</span><b>${eur(tot.prov)}</b><small>sul lavoro una tantum</small></div></div>
   <div class="list">${L.map(x=>`<div class="row coll ${x.attivo?'':'off'}"><span class="cl"><b>${esc(x.nome||x.email.split('@')[0])}</b><small>${esc(x.email)}${x.ultimo_accesso?' · ultimo accesso '+fmtDate(x.ultimo_accesso):' · mai entrato'}</small></span>
     <span class="st ${x.ruolo==='admin'?'st-accettato':''}">${x.ruolo==='admin'?'Amministratore':'Venditore'}${x.attivo?'':' · sospeso'}</span>
     <span class="tot"><b>${x.accettati}/${x.preventivi}</b><small>accettati</small></span>
     <span class="tot"><b>${eur(x.incasso)}</b><small>+ ${eur(x.canoni)}/mese</small></span>
     <span class="tot"><b>${eur((+x.incasso||0)*(+x.provvigione||0)/100)}</b><small>provvigione ${x.provvigione}%</small></span>
     <span class="ra"><button class="btn sm" data-ed="${esc(x.email)}">Modifica</button>${x.email===user.email?'':`<button class="btn sm ghost" data-pw="${esc(x.email)}">Nuova password</button>`}</span></div>`).join('')}</div>
   <div class="card" style="margin-top:14px"><h2>Ruoli</h2><p class="muted" style="margin:0"><b>Amministratore</b>: vede tutti i preventivi, cambia il listino e gestisce i collaboratori. <b>Venditore</b>: vede e fa solo i suoi preventivi, usa il listino senza poterlo cambiare. Un collaboratore sospeso non può più entrare, ma i suoi preventivi restano.</p></div>`;
  $('#aNew').onclick=()=>editColl(null);
  $$('[data-ed]').forEach(b=>b.onclick=()=>editColl(L.find(x=>x.email===b.dataset.ed)));
  $$('[data-pw]').forEach(b=>b.onclick=async()=>{const x=L.find(y=>y.email===b.dataset.pw),pw=genPass();if(!confirm('Creare una password provvisoria nuova per '+x.email+'?'))return;
    const {error}=await sb.rpc('team_salva',{p_email:x.email,p_nome:x.nome,p_ruolo:x.ruolo,p_provvigione:x.provvigione,p_attivo:x.attivo,p_password:pw});if(error)return toast(error.message,'err');credBox('Nuova password',credTeam(x.email,pw))});
}
const credTeam=(em,pw)=>`Accesso Auvryz Studio\nPreventivi: https://auvryzstudio.github.io/preventivi/\nDesk: https://auvryzstudio.github.io/desk/\nEmail: ${em}\nPassword provvisoria: ${pw}\nAl primo accesso dal Desk ti chiederà di sceglierne una tua. Il manuale te lo mandiamo a parte.`;
function editColl(x){
  const n=!x;x=x||{email:'',nome:'',ruolo:'venditore',provvigione:10,attivo:true};
  modal(n?'Nuovo collaboratore':'Modifica '+(x.nome||x.email),`<form class="form" id="cF"><label>Nome<input id="cN" value="${esc(x.nome||'')}" placeholder="Nome e cognome"></label>
    <label>Email<input type="email" id="cE" required value="${esc(x.email)}" ${n?'':'readonly'}></label>
    <label>Ruolo<select id="cR"><option value="venditore" ${x.ruolo==='venditore'?'selected':''}>Venditore</option><option value="admin" ${x.ruolo==='admin'?'selected':''}>Amministratore</option></select></label>
    <label>Provvigione % sul lavoro venduto<input type="number" id="cP" min="0" max="100" step="0.5" value="${x.provvigione}"></label>
    ${n?`<label class="full">Password provvisoria<input id="cW" minlength="8" required value="${genPass()}"></label>`:`<label class="chk full"><input type="checkbox" id="cA" ${x.attivo?'checked':''} style="width:auto;min-height:0"> Attivo (se lo togli non può più entrare)</label>`}
    <p class="msg err full" id="cErr" role="alert"></p>
    <div class="full m-act">${n||x.email===user.email?'':'<button class="btn ghost" type="button" id="cDel">Togli dal team</button>'}<span class="sp"></span><button class="btn pri" type="submit">${n?'Aggiungi':'Salva'}</button></div></form>`);
  $('#cF').onsubmit=async e=>{e.preventDefault();const em=$('#cE').value.trim().toLowerCase(),pw=n?$('#cW').value.trim():null;
    const {error}=await sb.rpc('team_salva',{p_email:em,p_nome:$('#cN').value.trim(),p_ruolo:$('#cR').value,p_provvigione:+$('#cP').value||0,p_attivo:n?true:$('#cA').checked,p_password:pw});
    if(error){$('#cErr').textContent=error.message;return}
    if(n)credBox('Collaboratore aggiunto',credTeam(em,pw));else{closeModal();toast('Salvato')}vAdmin()};
  if($('#cDel'))$('#cDel').onclick=async()=>{if(!confirm('Togliere '+x.email+' dal team? Non potrà più fare preventivi. I suoi preventivi restano.'))return;const {error}=await sb.rpc('team_togli',{p_email:x.email});if(error)return toast(error.message,'err');closeModal();toast('Tolto dal team');vAdmin()};
}


/* ---------- contratti ---------- */
const CD=window.ContrDoc;let clist=[],ccur=null;
const CSTATI={bozza:'Bozza',inviato:'Da firmare',firmato:'Firmato',annullato:'Annullato'};
async function loadContr(){const {data,error}=await sb.from('contratti').select('*').order('created_at',{ascending:false}).limit(500);if(error){toast('Contratti: '+error.message,'err');clist=[];return}clist=data||[]}
function contrDaPreventivo(p){const c=p?p.cliente||{}:{};const t=p?p.totali||{}:{};const o=p?p.opzioni||{}:{};
  return {id:null,numero:null,stato:'bozza',preventivo_id:p?p.id:null,
    cliente:{ragione:c.attivita||'',referente:c.referente||'',email:c.email||'',telefono:c.telefono||'',sede:c.citta||'',carica:'Titolare'},
    dati:{preventivo:p?p.numero:'',fornitore:{...S.studio},servizi:p?(p.righe||[]).map(r=>({voce:r.voce,nome:r.nome,desc:r.desc,qta:r.qta,tipo:r.tipo||'una',prezzo:r.prezzoCalc??(r.manuale?r.prezzo:r.prezzoFisso)??0})):[],
      una:t.una||0,mese:t.mese||0,anno:t.anno||0,iva:o.iva||0,sconto:o.sconto||0,rate:o.rate||1,acconto:o.acconto??S.acconto,prova:o.prova||0,giorni:t.giorni||15,
      preavviso:30,minimo:0,foro:'',luogo:'',inizio:'',metodi:S.studio.pagamenti||'',note:''},
    clausole:CD.CLAUSOLE.map(k=>({...k,on:true})),condiviso:false}}
async function vContratti(){
  await loadContr();
  const acc=list.filter(p=>p.stato==='accettato'&&!clist.some(c=>c.preventivo_id===p.id));
  $('#view').innerHTML=`<div class="head"><div><h1>Contratti</h1><p class="muted">Contratti con i clienti, firmati online con il dito o il mouse.</p></div><button class="btn pri" id="kNew">+ Nuovo contratto</button></div>
    ${acc.length?`<div class="card"><h2>Preventivi accettati senza contratto</h2><div class="chips">${acc.map(p=>`<button class="chip" data-fromp="${p.id}">${esc(p.numero)} · ${esc(p.cliente?.attivita||'')}</button>`).join('')}</div></div>`:''}
    ${clist.length?`<div class="filters"><input type="search" id="kq" placeholder="Cerca per cliente, numero o preventivo" aria-label="Cerca contratti"><select id="ks" aria-label="Stato"><option value="">Tutti gli stati</option>${Object.entries(CSTATI).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>`:''}
    <div class="list" id="klist">${clist.length?clist.map(c=>`<a class="row" href="#contratto/${c.id}"><span class="num">${esc(c.numero)}</span><span class="cl"><b>${esc(c.cliente?.ragione||'Senza nome')}</b><small>${c.dati?.preventivo?'Preventivo '+esc(c.dati.preventivo)+' · ':''}${fmtDate(c.created_at)}${c.firma_cliente?' · firmato da '+esc(c.firma_cliente.nome):''}</small></span><span class="tot"><b>${eur(c.dati?.una||0)}</b>${c.dati?.mese?`<small>+ ${eur(c.dati.mese)}/mese</small>`:''}</span><span class="st st-${c.stato==='firmato'?'accettato':c.stato==='inviato'?'inviato':c.stato==='annullato'?'rifiutato':'bozza'}">${CSTATI[c.stato]}</span></a>`).join(''):'<div class="empty"><p>Ancora nessun contratto. Si parte di solito da un preventivo accettato.</p></div>'}</div>`;
  $('#kNew').onclick=()=>{ccur=contrDaPreventivo(null);location.hash='contratto/nuovo'};
  const kf=()=>{const q=($('#kq')?.value||'').trim().toLowerCase(),st=$('#ks')?.value||'';
    $$('#klist .row').forEach((a,i)=>{const c=clist[i];const txt=(c.numero+' '+JSON.stringify(c.cliente||{})+' '+(c.dati?.preventivo||'')).toLowerCase();a.hidden=!((!q||txt.includes(q))&&(!st||c.stato===st))})};
  if($('#kq')){$('#kq').oninput=kf;$('#ks').onchange=kf}
  $$('[data-fromp]').forEach(b=>b.onclick=()=>{ccur=contrDaPreventivo(list.find(p=>p.id===b.dataset.fromp));location.hash='contratto/nuovo'});
}
async function vContratto(id){
  if(id!=='nuovo'){if(!clist.length)await loadContr();const c=clist.find(x=>x.id===id);if(!c){location.hash='contratti';return}if(!ccur||ccur.id!==id)ccur=clone(c)}
  else if(!ccur||ccur.id)ccur=contrDaPreventivo(null);
  const c=ccur,k=c.cliente,d=c.dati,lock=c.stato==='firmato'||c.stato==='annullato';
  $('#view').innerHTML=`<div class="head"><div><h1>${c.numero?'Contratto '+esc(c.numero):'Nuovo contratto'}</h1><p class="muted">${lock?'Contratto '+CSTATI[c.stato].toLowerCase()+': non si può più modificare.':'Controlla i dati, scegli le clausole, firma e manda il link al cliente.'}</p></div>
    <div class="acts">${c.id&&!lock?'<button class="btn ghost" id="kAnn">Annulla contratto</button>':''}${c.id?'<button class="btn ghost" id="kDup">Duplica</button>':''}<button class="btn" id="kPdf">Scarica PDF</button><button class="btn ghost" id="kPrint">Stampa</button>${c.id&&!lock?'<button class="btn" id="kSign">'+(c.firma_fornitore?'Firmato da noi ✓':'Firma come fornitore')+'</button><button class="btn" id="kShare">Link per la firma</button>':''}${lock?'':'<button class="btn pri" id="kSave">Salva</button>'}</div></div>
  <div class="ed"><div class="ed-l">
   <section class="card"><h2>1. Cliente</h2><div class="form">
    <label>Ragione sociale o nome attività<input data-k="ragione" value="${esc(k.ragione||'')}"></label><label>Partita IVA<input data-k="piva" value="${esc(k.piva||'')}"></label>
    <label>Codice fiscale<input data-k="cf" value="${esc(k.cf||'')}"></label><label>Sede (indirizzo completo)<input data-k="sede" value="${esc(k.sede||'')}"></label>
    <label>Chi firma<input data-k="referente" value="${esc(k.referente||'')}" placeholder="Nome e cognome"></label><label>In qualità di<input data-k="carica" value="${esc(k.carica||'')}" placeholder="Titolare, legale rappresentante…"></label>
    <label>Email<input data-k="email" type="email" value="${esc(k.email||'')}"></label><label>PEC<input data-k="pec" value="${esc(k.pec||'')}"></label></div></section>
   <section class="card"><h2>Fornitore</h2><p class="muted">Chi firma per Auvryz Studio. Di base sono i dati di Listino → Dati dello studio.</p><div class="form">
    <label>Intestatario (nome e cognome o ditta)<input data-f="intestatario" value="${esc(d.fornitore?.intestatario||'')}"></label><label>Codice fiscale o P.IVA<input data-f="cf" value="${esc(d.fornitore?.cf||'')}"></label>
    <label class="full">Indirizzo<input data-f="indirizzo" value="${esc(d.fornitore?.indirizzo||'')}"></label></div></section>
   <section class="card"><h2>2. Condizioni economiche e durata</h2><p class="muted">${d.preventivo?'Presi dal preventivo '+esc(d.preventivo)+'.':'Nessun preventivo collegato: compila a mano.'}</p><div class="form f4">
    <label>Una tantum (€)<input type="number" data-d="una" value="${d.una||0}"></label><label>Ogni mese (€)<input type="number" data-d="mese" value="${d.mese||0}"></label><label>Ogni anno (€)<input type="number" data-d="anno" value="${d.anno||0}"></label>
    <label>Acconto %<input type="number" data-d="acconto" value="${d.acconto||0}"></label><label>Rate<input type="number" min="1" max="12" data-d="rate" value="${d.rate||1}"></label><label>Mesi di prova<input type="number" min="0" max="6" data-d="prova" value="${d.prova||0}"></label>
    <label>Consegna (giorni lav.)<input type="number" data-d="giorni" value="${d.giorni||15}"></label><label>Preavviso disdetta (giorni)<input type="number" data-d="preavviso" value="${d.preavviso||30}"></label><label>Durata minima (mesi, 0 = nessuna)<input type="number" min="0" data-d="minimo" value="${d.minimo||0}"></label>
    <label>Inizio abbonamenti<input type="date" data-d="inizio" value="${esc(d.inizio||'')}"></label><label>Luogo di firma<input data-d="luogo" value="${esc(d.luogo||'')}" placeholder="Città"></label><label>Foro competente<input data-d="foro" value="${esc(d.foro||'')}" placeholder="Città del fornitore"></label>
    <label class="full">Metodi di pagamento<input data-d="metodi" value="${esc(d.metodi||'')}" placeholder="Bonifico su IBAN …"></label>
    <label class="full">Accordi particolari<textarea data-d="note" rows="2" placeholder="Es. foto fornite dal cliente; stampante non inclusa">${esc(d.note||'')}</textarea></label></div>
    ${d.servizi&&d.servizi.length?`<p class="muted" style="margin:10px 0 0">${d.servizi.length} servizi dal preventivo, mostrati nell'articolo «Servizi e corrispettivi».</p>`:''}</section>
   <section class="card"><h2>3. Clausole</h2><p class="muted">Togli quelle che non servono o modifica il testo. Quelle con * vanno approvate a parte dal cliente (artt. 1341-1342 c.c.).</p><div class="cls">${c.clausole.map((x,i)=>`<details class="cl-i"><summary><label class="chk"><input type="checkbox" data-con="${i}" ${x.on!==false?'checked':''} style="width:auto;min-height:0"> ${esc(x.titolo)}${x.vessatoria?' *':''}${x.solo==='ai'?' <small>(solo con assistente AI)</small>':''}</label></summary>${x.auto?'<p class="muted">Si compila da solo con i dati qui sopra.</p>':`<textarea data-ctx="${i}" rows="5">${esc(x.testo)}</textarea>`}</details>`).join('')}</div>
    <p class="muted" style="font-size:12.5px;margin:10px 0 0">Segnaposto che si compilano da soli: {giorni} {preavviso} {foro} {inizio} {minimo} {preventivo}</p></section>
  </div><aside class="ed-r"><div class="sticky"><div class="paper" id="cpaper"></div></div></aside></div>`;
  const draw=()=>{$('#cpaper').innerHTML=CD.render(c,S.studio)};draw();
  if(lock){$$('#view .ed-l input,#view .ed-l textarea,#view .ed-l select').forEach(i=>i.disabled=true)}
  else{
    $$('[data-k]').forEach(i=>i.oninput=()=>{k[i.dataset.k]=i.value;dirty=true;draw()});
    $$('[data-f]').forEach(i=>i.oninput=()=>{d.fornitore=d.fornitore||{...S.studio};d.fornitore[i.dataset.f]=i.value;dirty=true;draw()});
    $$('[data-d]').forEach(i=>i.oninput=()=>{d[i.dataset.d]=i.type==='number'?+i.value:i.value;dirty=true;draw()});
    $$('[data-con]').forEach(i=>i.onchange=()=>{c.clausole[i.dataset.con].on=i.checked;dirty=true;draw()});
    $$('[data-ctx]').forEach(i=>i.oninput=()=>{c.clausole[i.dataset.ctx].testo=i.value;dirty=true;draw()});
    $('#kSave').onclick=saveContr;
  }
  $('#kPrint').onclick=()=>{$('#printArea').innerHTML=CD.render(c,S.studio);const old=document.title;document.title='Contratto '+(c.numero||'')+' - '+(k.ragione||'');setTimeout(()=>{print();document.title=old},150)};
  $('#kPdf').onclick=()=>pdfDi(()=>CD.render(c,S.studio),'Contratto '+(c.numero||'bozza')+' '+(k.ragione||''),'#kPdf');
  if($('#kSign'))$('#kSign').onclick=firmaFornitore;
  if($('#kDup'))$('#kDup').onclick=()=>{const n=clone(c);Object.assign(n,{id:null,numero:null,stato:'bozza',condiviso:false,firma_fornitore:null,firma_cliente:null,token:undefined});delete n.token;n.dati.fornitore={...S.studio,...(n.dati.fornitore||{})};ccur=n;dirty=true;history.replaceState(null,'','#contratto/nuovo');vContratto('nuovo');toast('Copia creata: controlla i dati e salva')};
  if($('#kShare'))$('#kShare').onclick=shareContr;
  if($('#kAnn'))$('#kAnn').onclick=async()=>{if(!confirm('Annullare il contratto '+c.numero+'? Il link per la firma smette di funzionare.'))return;const {error}=await sb.from('contratti').update({stato:'annullato',condiviso:false}).eq('id',c.id);if(error)return toast(error.message,'err');dirty=false;await loadContr();ccur=null;location.hash='contratti'};
}
function contrCheck(c){const k=c.cliente,miss=[];if(!k.ragione)miss.push('nome dell\'attività');if(!k.referente)miss.push('chi firma');if(!k.piva&&!k.cf)miss.push('partita IVA o codice fiscale del cliente');if(!c.dati.foro)miss.push('foro competente');if(!(c.dati.fornitore||S.studio).intestatario)miss.push('intestatario dello studio (Listino → Dati dello studio)');return miss}
async function saveContr(){const c=ccur;if(!c.cliente.ragione)return toast('Scrivi almeno il nome dell\'attività','err');
  const row={preventivo_id:c.preventivo_id,stato:c.stato,cliente:c.cliente,dati:c.dati,clausole:c.clausole,updated_at:new Date().toISOString()};
  let res;if(c.id)res=await sb.from('contratti').update(row).eq('id',c.id).select().single();
  else{const {data:num,error:e1}=await sb.rpc('contr_nuovo_numero');if(e1)return toast(e1.message,'err');res=await sb.from('contratti').insert({...row,numero:num,creato_da:user.email}).select().single()}
  if(res.error)return toast('Non salvato: '+res.error.message,'err');ccur=clone(res.data);dirty=false;await loadContr();toast('Contratto '+ccur.numero+' salvato');history.replaceState(null,'','#contratto/'+ccur.id);vContratto(ccur.id)}
function firmaFornitore(){
  if(dirty)return toast('Prima salva le modifiche','err');
  const miss=contrCheck(ccur);if(miss.length)return modal('Mancano dei dati',`<p>Prima di firmare completa: <b>${miss.map(esc).join(', ')}</b>.</p><div class="m-act"><span class="sp"></span><button class="btn pri" data-close>Ok</button></div>`);
  modal('Firma come fornitore',`<form id="ffF" style="display:grid;gap:10px"><label>Nome di chi firma<input id="ffN" required value="${esc(ccur.dati.fornitore?.intestatario||me.nome||'')}"></label>
    <div class="padbox"><canvas id="ffC"></canvas><button type="button" class="btn sm ghost" id="ffX">Cancella</button></div><p class="muted" style="margin:0;font-size:12.5px">Firma con il dito o con il mouse nel riquadro.</p>
    <div class="m-act"><span class="sp"></span><button class="btn pri" type="submit">Firma</button></div></form>`);
  const P=CD.pad($('#ffC'));$('#ffX').onclick=()=>P.clear();
  $('#ffF').onsubmit=async e=>{e.preventDefault();if(P.empty())return toast('Disegna la firma','err');
    const f={nome:$('#ffN').value.trim(),firma:P.png(),quando:new Date().toISOString(),da:user.email};
    const {data,error}=await sb.from('contratti').update({firma_fornitore:f,updated_at:new Date().toISOString()}).eq('id',ccur.id).select().single();if(error)return toast(error.message,'err');
    ccur=clone(data);await loadContr();closeModal();toast('Firmato');vContratto(ccur.id)};
}
async function shareContr(){
  if(dirty)return toast('Prima salva le modifiche','err');
  const miss=contrCheck(ccur);if(miss.length)return modal('Mancano dei dati',`<p>Prima di mandarlo completa: <b>${miss.map(esc).join(', ')}</b>.</p><div class="m-act"><span class="sp"></span><button class="btn pri" data-close>Ok</button></div>`);
  if(!ccur.firma_fornitore&&!confirm('Non hai ancora firmato come fornitore. Mandarlo lo stesso?'))return;
  if(!ccur.condiviso||ccur.stato==='bozza'){const {data,error}=await sb.from('contratti').update({condiviso:true,stato:'inviato'}).eq('id',ccur.id).select().single();if(error)return toast(error.message,'err');ccur=clone(data);await loadContr()}
  const url=new URL('firma.html?t='+ccur.token,location.href).href,k=ccur.cliente;
  const txt=`Ciao${k.referente?' '+k.referente.split(' ')[0]:''}! Ecco il contratto per ${k.ragione}: lo leggi e lo firmi dal telefono con il dito, in un minuto.\n${url}`;
  const wa='https://wa.me/'+String(k.telefono||'').replace(/\D/g,'').replace(/^(3\d{8,9})$/,'39$1')+'?text='+encodeURIComponent(txt);
  modal('Link per la firma',`<p class="muted" style="margin-top:0">Il cliente legge il contratto, approva le clausole con * e firma sullo schermo. Quando firma, qui lo stato diventa «Firmato».</p><div class="code">${esc(url)}</div>
    <div class="m-act"><button class="btn" id="ksC">Copia link</button><a class="btn" target="_blank" rel="noopener" href="${esc(url)}">Apri</a><a class="btn pri" target="_blank" rel="noopener" href="${esc(wa)}">Manda su WhatsApp</a></div>`);
  $('#ksC').onclick=()=>Salva.copia(url).then(ok=>ok&&toast('Link copiato'));vContratto(ccur.id)
}

/* ---------- utilità ---------- */
async function pdfDi(html,nome,btn){const b=$(btn);const t=b?b.textContent:'';if(b){b.disabled=true;b.textContent='Preparo il PDF…'}
  try{const box=document.createElement('div');box.innerHTML=html();const r=await Salva.pdf(box.firstElementChild,nome);if(r==='scaricato')toast('PDF scaricato')}
  catch(e){console.error(e);toast('PDF non riuscito: uso la stampa','err');setTimeout(()=>print(),300)}
  finally{if(b&&b.isConnected){b.disabled=false;b.textContent=t}}}
function modal(t,html){$('#mT').textContent=t;$('#mB').innerHTML=html;$('#modal').hidden=false}
function closeModal(){$('#modal').hidden=true}
document.addEventListener('click',e=>{if(e.target.closest('[data-close]')||e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
function toast(msg,kind){const t=document.createElement('div');t.className='toast '+(kind||'');t.textContent=msg;$('#toasts').appendChild(t);setTimeout(()=>t.remove(),3500)}

if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
boot().catch(e=>{console.error(e);document.body.innerHTML='<p style="padding:30px">Non riesco a collegarmi. Ricarica la pagina.</p>'});
})();
