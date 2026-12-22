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
let sb,user,S=clone(window.PREV_DEFAULT),list=[],cur=null,dirty=false;

/* ---------- avvio ---------- */
async function boot(){
  sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return showLogin();
  user=session.user;
  const {data:team}=await sb.rpc('desk_sono_team');
  if(!team)return showLogin('Questo account non fa parte del team Auvryz.');
  $('#login').hidden=true;$('#app').hidden=false;$('#who').innerHTML=`${esc(user.email)} · <button class="linkbtn" id="out">Esci</button>`;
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
  const h=(location.hash||'#elenco').slice(1);const [v,id]=h.split('/');
  if(dirty&&cur&&!(v==='modifica'&&id===cur.id)&&!(v==='nuovo'&&!cur.id)){if(!confirm('Ci sono modifiche non salvate. Uscire lo stesso?')){history.replaceState(null,'',cur.id?'#modifica/'+cur.id:'#nuovo');return}dirty=false}
  $$('.tabs a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.v===v||(v==='modifica'&&a.dataset.v==='nuovo')));
  if(v==='nuovo'){if(!cur||cur.id||!dirty)cur=newQuote();editor()}
  else if(v==='modifica'){const q=list.find(x=>x.id===id);if(!q){location.hash='elenco';return}if(!cur||cur.id!==id){cur=clone(q)}editor()}
  else if(v==='listino')vListino();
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
    $('#lst').innerHTML=L.length?L.map(p=>`<a class="row" href="#modifica/${p.id}"><span class="num">${esc(p.numero)}</span><span class="cl"><b>${esc(p.cliente?.attivita||'Senza nome')}</b><small>${esc([p.cliente?.settore,p.cliente?.citta].filter(Boolean).join(' · '))} · ${fmtDate(p.created_at)}</small></span><span class="tot"><b>${eur(p.totali?.una||0)}</b>${p.totali?.mese?`<small>+ ${eur(p.totali.mese)}/mese</small>`:''}</span><span class="st st-${p.stato}">${STATI[p.stato]}</span></a>`).join(''):`<div class="empty"><p>${list.length?'Nessun preventivo con questi filtri.':'Ancora nessun preventivo.'}</p><a class="btn pri" href="#nuovo">Fai il primo preventivo</a></div>`};
  $('#view').innerHTML=`<div class="head"><div><h1>Preventivi</h1><p class="muted">Tutti i preventivi del team, salvati online.</p></div><a class="btn pri" href="#nuovo">+ Nuovo preventivo</a></div>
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
    ${cur.id?'<button class="btn ghost" id="eDel">Elimina</button><button class="btn" id="eDup">Duplica</button>':''}<button class="btn" id="ePrint">PDF / Stampa</button><button class="btn" id="eShare">Link per il cliente</button><button class="btn pri" id="eSave">Salva</button></div></div>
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
  bind('#oSc',v=>o.sconto=+v);bind('#oScM',v=>o.scontoMese=+v);bind('#oUr',v=>o.urgenza=+v);bind('#oAc',v=>o.acconto=+v);bind('#oVa',v=>o.validita=+v);bind('#oIva',v=>o.iva=+v);bind('#oIn',v=>o.intro=v);bind('#oNo',v=>cur.note=v);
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
  $('#eSave').onclick=save;$('#ePrint').onclick=printDoc;$('#eShare').onclick=share;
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
      if(f==='ore'){r.manuale=false;r.prezzo=null}dirty=true;refresh()}));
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
  $('#shC').onclick=()=>navigator.clipboard.writeText(url).then(()=>toast('Link copiato'));
  $('#shOff').onclick=async()=>{const {error}=await sb.from('preventivi').update({condiviso:false}).eq('id',cur.id);if(error)return toast(error.message,'err');cur.condiviso=false;await loadList();closeModal();toast('Link disattivato')};
}

/* ---------- listino e tempario ---------- */
function vListino(){
  const L=clone(S);
  const draw=()=>{$('#view').innerHTML=`<div class="head"><div><h1>Listino e tempario</h1><p class="muted">Ore previste per ogni lavoro e prezzi fissi dei canoni. Vale per i preventivi nuovi; quelli già fatti non cambiano.</p></div><div class="acts"><button class="btn" id="lReset">Ripristina valori iniziali</button><button class="btn pri" id="lSave">Salva listino</button></div></div>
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
      <label class="full">Frase in fondo al preventivo<textarea data-s="nota" rows="2">${esc(L.studio.nota)}</textarea></label></div></section>
    ${L.categorie.map((c,ci)=>`<section class="card"><h2>${esc(c.nome)}</h2><div class="lt"><div class="lh"><span>Voce e descrizione</span><span>Unità</span><span>Ore</span><span>Prezzo fisso</span><span>Tipo</span><span>Prezzo</span><span></span></div>${c.voci.map((v,vi)=>`<div class="lr" data-c="${ci}" data-i="${vi}">
      <div class="rn"><input value="${esc(v.nome)}" data-v="nome" aria-label="Nome"><textarea rows="1" data-v="desc" aria-label="Descrizione">${esc(v.desc)}</textarea></div>
      <input value="${esc(v.unita)}" data-v="unita" aria-label="Unità">
      <input type="number" step="0.5" min="0" value="${v.ore??''}" data-v="ore" aria-label="Ore" placeholder="—">
      <input type="number" step="1" min="0" value="${v.prezzo??''}" data-v="prezzo" aria-label="Prezzo fisso" placeholder="—">
      <select data-v="tipo" aria-label="Tipo"><option value="una" ${v.tipo==='una'?'selected':''}>una volta</option><option value="mese" ${v.tipo==='mese'?'selected':''}>al mese</option><option value="anno" ${v.tipo==='anno'?'selected':''}>all'anno</option></select>
      <span class="vp">${v.prezzo!=null&&v.prezzo!==''?eur(v.prezzo):eur(unitPrice({ore:v.ore},L))}</span>
      <button class="btn sm ghost" data-vdel aria-label="Elimina voce">×</button></div>`).join('')}</div><button class="btn sm ghost" data-vadd="${ci}">+ Aggiungi voce</button></section>`).join('')}`;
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

/* ---------- utilità ---------- */
function modal(t,html){$('#mT').textContent=t;$('#mB').innerHTML=html;$('#modal').hidden=false}
function closeModal(){$('#modal').hidden=true}
document.addEventListener('click',e=>{if(e.target.closest('[data-close]')||e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
function toast(msg,kind){const t=document.createElement('div');t.className='toast '+(kind||'');t.textContent=msg;$('#toasts').appendChild(t);setTimeout(()=>t.remove(),3500)}

boot().catch(e=>{console.error(e);document.body.innerHTML='<p style="padding:30px">Non riesco a collegarmi. Ricarica la pagina.</p>'});
})();
