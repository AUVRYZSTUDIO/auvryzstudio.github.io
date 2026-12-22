/* Auvryz Preventivi: calcoli e documento del preventivo (usato dall'app e dalla pagina per il cliente) */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>(Math.round((+n||0)*100)/100).toLocaleString('it-IT',{style:'currency',currency:'EUR',minimumFractionDigits:(Math.round(n)===+n?0:2)});
const round=(n,step)=>step>0?Math.round(n/step)*step:Math.round(n*100)/100;

/* prezzo unitario di una riga: manuale, oppure ore × tariffa, oppure prezzo fisso */
function unitPrice(r,s){
  if(r.manuale&&r.prezzo!=null)return +r.prezzo;
  if(r.prezzoCalc!=null)return +r.prezzoCalc; // prezzo bloccato al salvataggio: non cambia se poi cambia il listino
  if(r.prezzoFisso!=null)return +r.prezzoFisso;
  return round((+r.ore||0)*(+s.tariffa||0),s.arrotonda||0);
}
function totals(q,s){
  const o=q.opzioni||{};const t={una:0,mese:0,anno:0,ore:0};
  (q.righe||[]).forEach(r=>{const imp=unitPrice(r,s)*(+r.qta||0);r._imp=imp;r._unit=unitPrice(r,s);
    if(r.tipo==='mese')t.mese+=imp;else if(r.tipo==='anno')t.anno+=imp;else{t.una+=imp;t.ore+=(+r.ore||0)*(+r.qta||0)}});
  t.lordo=t.una;
  t.urgenza=o.urgenza?round(t.una*(+o.urgenza)/100,1):0;
  t.sconto=o.sconto?round((t.una+t.urgenza)*(+o.sconto)/100,1):0;
  t.una=t.una+t.urgenza-t.sconto;
  t.scontoMese=o.scontoMese?round(t.mese*(+o.scontoMese)/100,0.5):0;t.mese-=t.scontoMese;
  const iva=+(o.iva??s.iva??0);t.iva=iva;
  t.unaIva=t.una*(1+iva/100);t.meseIva=t.mese*(1+iva/100);t.annoIva=t.anno*(1+iva/100);
  const prova=Math.min(12,+(o.prova||0));t.prova=prova;
  t.primoAnno=t.unaIva+t.meseIva*(12-prova)+t.annoIva;
  t.rate=Math.max(1,+(o.rate||1));t.rata=t.rate>1?Math.round(t.unaIva/t.rate*100)/100:0;
  t.acconto=round(t.unaIva*(+(o.acconto??s.acconto??0))/100,1);
  t.giorni=Math.max(1,Math.ceil(t.ore/(+s.orePerGiorno||4)))+(t.ore?2:0); // +2 giorni per demo e revisione
  return t;
}
/* calcolatore chiamate AI: costo interno e prezzo consigliato al mese */
function aiPrice(calls,durata,ai){
  const minuti=Math.round(calls*durata);
  const costo=minuti*(+ai.costoMinuto||0)+(+ai.numeroMese||0);
  let prezzo=costo*(1+(+ai.margine||0)/100);
  prezzo=Math.max(+ai.minimo||0,Math.ceil(prezzo/5)*5);
  return {minuti,costo:Math.round(costo*100)/100,prezzo,margine:Math.round((prezzo-costo)*100)/100};
}
const fmtDate=d=>new Date(d||Date.now()).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'});

function render(q,s,opt={}){
  const t=opt.totali||totals(q,s),c=q.cliente||{},o=q.opzioni||{},st=s.studio||{};
  const groups=[['una','Lavoro da fare (si paga una volta)'],['mese','Ogni mese'],['anno','Ogni anno']];
  const iva=t.iva?` + IVA ${t.iva}%`:'';
  const rows=tipo=>(q.righe||[]).filter(r=>(r.tipo||'una')===tipo);
  const table=(tipo,title)=>{const L=rows(tipo);if(!L.length)return'';
    return `<h3>${title}</h3><table class="pd-t"><thead><tr><th>Voce</th><th class="n">Q.tà</th><th class="n">Prezzo</th><th class="n">Totale</th></tr></thead><tbody>${L.map(r=>`<tr><td><b>${esc(r.nome)}</b>${r.desc?`<small>${esc(r.desc)}</small>`:''}</td><td class="n">${(+r.qta||0).toLocaleString('it-IT')}${r.unita&&!/^a corpo$/.test(r.unita)?` <span>${esc(r.unita)}</span>`:''}</td><td class="n">${eur(r._unit??unitPrice(r,s))}</td><td class="n">${eur(r._imp??unitPrice(r,s)*(+r.qta||0))}</td></tr>`).join('')}</tbody></table>`};
  const valid=new Date(new Date(q.data||q.created_at||Date.now()).getTime()+(+(o.validita??s.validita??30))*864e5);
  return `<article class="pdoc">
  <header class="pd-h"><div class="pd-brand"><img src="${opt.base||'../'}assets/emblem.jpg" alt="" width="44" height="44"><div><b>${esc(st.nome||'Auvryz Studio')}</b><span>${[st.intestatario,st.cf?'C.F./P.IVA '+st.cf:'',st.indirizzo,st.sito,st.email,st.telefono].filter(Boolean).map(esc).join('<br>')}</span></div></div>
    <div class="pd-num"><span>Preventivo</span><b>n. ${esc(q.numero||'bozza')}</b><span>${fmtDate(q.data||q.created_at)}</span></div></header>
  <section class="pd-to"><span>Per</span><b>${esc(c.attivita||'Nome attività')}</b>${[c.referente,c.citta,c.telefono,c.email].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}</section>
  ${o.intro?`<p class="pd-intro">${esc(o.intro)}</p>`:''}
  ${groups.map(([k,tl])=>table(k,tl)).join('')}
  <section class="pd-sum">
    ${t.urgenza?`<div><span>Consegna urgente (+${o.urgenza}%)</span><b>${eur(t.urgenza)}</b></div>`:''}
    ${t.sconto?`<div class="ok"><span>Sconto ${o.sconto}%</span><b>− ${eur(t.sconto)}</b></div>`:''}
    ${t.scontoMese?`<div class="ok"><span>Sconto sui canoni ${o.scontoMese}%</span><b>− ${eur(t.scontoMese)} al mese</b></div>`:''}
    <div class="big"><span>Totale una tantum${iva}</span><b>${eur(t.una)}</b></div>
    ${t.mese?`<div class="big"><span>Ogni mese${iva}</span><b>${eur(t.mese)}</b></div>`:''}
    ${t.anno?`<div><span>Ogni anno${iva}</span><b>${eur(t.anno)}</b></div>`:''}
    ${t.prova&&t.mese?`<div class="ok"><span>Prova gratuita</span><b>${t.prova} ${t.prova===1?'mese':'mesi'} senza canone</b></div>`:''}
    ${t.rate>1&&t.una?`<div><span>In ${t.rate} rate mensili</span><b>${eur(t.rata)} al mese</b></div>`:''}
    ${(t.mese||t.anno)&&t.una?`<div class="muted"><span>Totale primo anno${t.iva?' IVA inclusa':''}</span><b>${eur(t.primoAnno)}</b></div>`:''}
  </section>
  <section class="pd-info">
    <div><b>Tempi</b><span>${t.ore?`Circa ${t.giorni} giorni lavorativi dal tuo ok, demo compresa.`:'Da concordare.'}</span></div>
    <div><b>Pagamento</b><span>${!t.una?'':t.rate>1?`${t.rate} rate mensili da ${eur(t.rata)}, la prima quando approvi la demo.`:t.acconto?`Acconto ${eur(t.acconto)} quando approvi la demo, il resto alla consegna.`:'Alla consegna.'}${t.mese?` Canoni in anticipo ogni mese${t.prova?`, ${t.prova===1?'il primo mese è gratis':`i primi ${t.prova} mesi sono gratis`}`:''}; si disdicono con 30 giorni di preavviso.`:''}${st.pagamenti?' '+esc(st.pagamenti):''}</span></div>
    <div><b>Validità</b><span>Fino al ${fmtDate(valid)}.</span></div>
  </section>
  ${q.note?`<section class="pd-note"><b>Note</b><p>${esc(q.note).replace(/\n/g,'<br>')}</p></section>`:''}
  <footer class="pd-f">${esc(st.nota||'')}<small>Accettando il preventivo accetti le <a href="https://auvryzstudio.github.io/condizioni.html" target="_blank" rel="noopener">Condizioni generali di servizio</a>${(q.righe||[]).some(r=>/desk|ai_|prenota/.test(r.voce||''))?' e l\'<a href="https://auvryzstudio.github.io/dati-clienti.html" target="_blank" rel="noopener">Accordo sul trattamento dei dati</a>':''}.</small></footer>
</article>`;
}
window.PrevDoc={esc,eur,round,unitPrice,totals,aiPrice,render,fmtDate};
})();
