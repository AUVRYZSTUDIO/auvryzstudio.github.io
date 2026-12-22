/* Auvryz: modello di contratto e firma su schermo (usato dall'app e dalla pagina di firma) */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>(Math.round((+n||0)*100)/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const fmt=d=>d?new Date(d).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'}):'____';
const fmtT=d=>new Date(d).toLocaleString('it-IT',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});

/* clausole di partenza: {segnaposto} si compilano dai dati del contratto */
const CLAUSOLE=[
 {id:'oggetto',titolo:'Oggetto',testo:'Il Fornitore si impegna a realizzare e fornire al Cliente i servizi elencati all\'articolo «Servizi e corrispettivi», alle condizioni di questo contratto. Il Cliente dichiara di aver visto e approvato la demo gratuita preparata dal Fornitore.'},
 {id:'servizi',titolo:'Servizi e corrispettivi',auto:'servizi'},
 {id:'tempi',titolo:'Tempi di consegna',testo:'Il lavoro una tantum viene consegnato entro {giorni} giorni lavorativi da quando il Cliente ha pagato l\'acconto e fornito tutto il materiale richiesto (testi, foto, orari, servizi). I ritardi del Cliente nel fornire il materiale spostano la consegna della stessa durata. Sono comprese due tornate di correzioni.'},
 {id:'cliente',titolo:'Obblighi del Cliente',testo:'Il Cliente fornisce informazioni corrette e aggiornate e garantisce di avere i diritti su testi, foto, loghi e marchi che consegna, tenendo indenne il Fornitore da pretese di terzi. Custodisce le proprie password e dà accesso ai servizi solo ai propri collaboratori.'},
 {id:'pagamenti',titolo:'Pagamenti',auto:'pagamenti'},
 {id:'durata',titolo:'Durata, rinnovo e disdetta degli abbonamenti',vessatoria:true,testo:'I servizi in abbonamento decorrono dal {inizio}{minimo} e si rinnovano automaticamente di mese in mese. Ciascuna parte può disdirli con comunicazione scritta (email o WhatsApp) e un preavviso di {preavviso} giorni; il servizio resta attivo fino alla fine del periodo già pagato. Il Fornitore può aggiornare i canoni con un preavviso di 30 giorni: il Cliente che non accetta può disdire senza costi prima dell\'aumento.'},
 {id:'ritardi',titolo:'Ritardi nei pagamenti e sospensione',vessatoria:true,testo:'In caso di ritardo il Fornitore invia un promemoria e, dopo 10 giorni, un sollecito scritto con un nuovo termine di 7 giorni. Scaduto anche questo termine, il Fornitore può sospendere i servizi in abbonamento e le modifiche al sito fino al pagamento, conservando i dati. Dopo 60 giorni di ritardo il Fornitore può risolvere il contratto ai sensi dell\'art. 1456 c.c. e chiedere quanto dovuto, oltre agli interessi di mora nella misura di legge e alle spese di recupero.'},
 {id:'proprieta',titolo:'Proprietà e licenze',testo:'A pagamento completato, testi, immagini e grafica realizzati appositamente per il Cliente diventano del Cliente. Fino al saldo, anche in caso di pagamento a rate, restano del Fornitore. Componenti, modelli e codice riutilizzabili restano del Fornitore, che ne concede l\'uso per il sito del Cliente. Auvryz Desk e l\'assistente AI sono servizi in abbonamento: il Cliente li usa finché paga il canone e i dati inseriti restano suoi. Il Fornitore può citare il sito tra i propri lavori, salvo diversa richiesta del Cliente.'},
 {id:'ai',titolo:'Assistente AI al telefono',testo:'L\'assistente dichiara all\'inizio di ogni chiamata di essere un assistente virtuale, come previsto dall\'art. 50 del Regolamento UE 2024/1689 (AI Act). Il Cliente controlla prenotazioni e ordini registrati nel Desk e resta responsabile del rapporto con i propri clienti. Il pacchetto comprende le chiamate indicate all\'articolo «Servizi e corrispettivi»; oltre il pacchetto il Fornitore avvisa il Cliente prima di applicare costi aggiuntivi.',solo:'ai'},
 {id:'dati',titolo:'Dati personali',testo:'Per i dati dei clienti del locale trattati con Auvryz Desk e con l\'assistente AI il Cliente è titolare del trattamento e nomina il Fornitore responsabile del trattamento ai sensi dell\'art. 28 GDPR, alle condizioni dell\'Accordo sul trattamento dei dati pubblicato su auvryzstudio.github.io/dati-clienti.html, che fa parte di questo contratto. I dati del Cliente come referente sono trattati secondo l\'informativa privacy del Fornitore.'},
 {id:'responsabilita',titolo:'Limitazione di responsabilità',vessatoria:true,testo:'Il Fornitore non garantisce risultati commerciali (posizioni su Google, visite, prenotazioni, clienti) e non risponde di interruzioni dovute a fornitori terzi, reti o forza maggiore. Salvo dolo o colpa grave, la responsabilità complessiva del Fornitore è limitata a quanto pagato dal Cliente negli ultimi 12 mesi per il servizio interessato, con esclusione dei mancati guadagni e dei danni indiretti.'},
 {id:'foro',titolo:'Legge applicabile e foro competente',vessatoria:true,testo:'Il contratto è regolato dalla legge italiana. Le parti cercano prima un accordo amichevole; in mancanza, per ogni controversia è competente in via esclusiva il foro di {foro}.'},
 {id:'finali',titolo:'Disposizioni finali',testo:'Fanno parte del contratto il preventivo {preventivo} e le Condizioni generali di servizio versione 1.0 pubblicate su auvryzstudio.github.io/condizioni.html; in caso di contrasto prevale questo contratto. Le modifiche valgono solo se concordate per iscritto, anche via email. Le parti accettano che il contratto sia firmato con firma elettronica.'}
];

function compila(t,d,q){const pv=d.preventivo?'n. '+d.preventivo:'allegato, se presente';
  return t.replace(/\{giorni\}/g,esc(d.giorni||15)).replace(/\{preavviso\}/g,esc(d.preavviso||30)).replace(/\{foro\}/g,esc(d.foro||'________'))
    .replace(/\{inizio\}/g,d.inizio?fmt(d.inizio):'giorno di consegna').replace(/\{minimo\}/g,+d.minimo>0?`, con una durata minima di ${esc(d.minimo)} mesi`:'')
    .replace(/\{preventivo\}/g,esc(pv))}
function servizi(d){const L=d.servizi||[];if(!L.length)return '<p>Da completare.</p>';
  const g=(tipo,tl)=>{const R=L.filter(r=>(r.tipo||'una')===tipo);if(!R.length)return'';return `<tr class="cg"><td colspan="3">${tl}</td></tr>`+R.map(r=>`<tr><td><b>${esc(r.nome)}</b>${r.desc?`<small>${esc(r.desc)}</small>`:''}</td><td class="n">${esc(r.qta||1)}</td><td class="n">${eur((+r.prezzo||0)*(+r.qta||1))}${tipo==='mese'?'/mese':tipo==='anno'?'/anno':''}</td></tr>`).join('')};
  const iva=+d.iva?` + IVA ${d.iva}%`:'';
  return `<table class="cd-t"><thead><tr><th>Servizio</th><th class="n">Q.tà</th><th class="n">Importo</th></tr></thead><tbody>${g('una','Lavoro una tantum')}${g('mese','Abbonamenti mensili')}${g('anno','Canoni annuali')}</tbody></table>
   <p class="cd-sum">Totale una tantum <b>${eur(d.una)}</b>${iva}${+d.mese?` · ogni mese <b>${eur(d.mese)}</b>${iva}`:''}${+d.anno?` · ogni anno <b>${eur(d.anno)}</b>`:''}${+d.sconto?` · sconto già applicato ${esc(d.sconto)}%`:''}</p>`}
function pagamenti(d){const p=[];const una=+d.una||0;
  if(una){if(+d.rate>1)p.push(`Il lavoro una tantum di ${eur(una)} si paga in ${esc(d.rate)} rate mensili da ${eur(una/d.rate)}, la prima alla firma.`);
    else if(+d.acconto)p.push(`Acconto del ${esc(d.acconto)}% (${eur(una*d.acconto/100)}) alla firma, saldo alla consegna.`);else p.push(`Il lavoro una tantum si paga alla consegna.`)}
  if(+d.mese)p.push(`I canoni mensili si pagano in anticipo entro il giorno 5 di ogni mese${+d.prova?`; i primi ${esc(d.prova)} ${+d.prova===1?'mese è':'mesi sono'} di prova gratuita, al termine dei quali l'abbonamento prosegue salvo disdetta scritta prima della fine della prova`:''}.`);
  if(+d.anno)p.push('I canoni annuali si pagano in anticipo alla scadenza annuale.');
  p.push(d.metodi?`Metodi di pagamento: ${esc(d.metodi)}.`:'Il pagamento avviene con bonifico o altro metodo concordato per iscritto.');
  p.push('Per ogni pagamento il Fornitore rilascia ricevuta o fattura secondo il proprio regime fiscale.');
  return '<p>'+p.join(' ')+'</p>'}
function attive(c){const ai=(c.dati?.servizi||[]).some(r=>/ai_|assistente ai/i.test((r.voce||'')+' '+(r.nome||'')));
  return (c.clausole&&c.clausole.length?c.clausole:CLAUSOLE).filter(k=>k.on!==false&&(k.solo!=='ai'||ai))}
function firmaBox(f,chi){return f?`<div class="cd-f"><img src="${esc(f.firma)}" alt="Firma di ${esc(f.nome)}"><span>${esc(f.nome)}${f.carica?', '+esc(f.carica):''}</span><small>Firmato il ${fmtT(f.quando)}</small></div>`:`<div class="cd-f vuota"><span>${chi}</span><small>Da firmare</small></div>`}

function render(c,studio,opt={}){
  const d=c.dati||{},k=c.cliente||{},f=d.fornitore||studio||{};const A=attive(c);
  const vess=A.map((x,i)=>x.vessatoria?(i+1):null).filter(Boolean);
  return `<article class="cdoc">
  <header class="cd-h"><img src="${opt.base||'../'}assets/emblem.jpg" alt="" width="40" height="40"><div><span>Contratto di fornitura di servizi digitali</span><b>n. ${esc(c.numero||'bozza')}</b></div></header>
  <section class="cd-parti"><p><b>Tra</b> ${esc(f.intestatario||'________')}${f.cf?`, C.F./P.IVA ${esc(f.cf)}`:''}${f.indirizzo?`, ${esc(f.indirizzo)}`:''}, che opera con il nome «${esc(f.nome||'Auvryz Studio')}», email ${esc(f.email||'')} (il «Fornitore»)</p>
  <p><b>e</b> ${esc(k.ragione||'________')}${k.piva?`, P.IVA ${esc(k.piva)}`:''}${k.cf?`, C.F. ${esc(k.cf)}`:''}${k.sede?`, con sede in ${esc(k.sede)}`:''}, rappresentata da ${esc(k.referente||'________')}${k.carica?` in qualità di ${esc(k.carica)}`:''}${k.email?`, email ${esc(k.email)}`:''}${k.pec?`, PEC ${esc(k.pec)}`:''} (il «Cliente»)</p>
  <p>si conviene quanto segue.</p></section>
  ${A.map((x,i)=>`<section class="cd-art"><h3>Art. ${i+1} · ${esc(x.titolo)}${x.vessatoria?' <i>*</i>':''}</h3>${x.auto==='servizi'?servizi(d):x.auto==='pagamenti'?pagamenti(d):`<p>${compila(esc(x.testo),d)}</p>`}</section>`).join('')}
  ${d.note?`<section class="cd-art"><h3>Accordi particolari</h3><p>${esc(d.note).replace(/\n/g,'<br>')}</p></section>`:''}
  <p class="cd-luogo">${esc(d.luogo||'________')}, ${fmt(c.firma_cliente?.quando||d.data||Date.now())}</p>
  <section class="cd-firme"><div><b>Il Fornitore</b>${firmaBox(c.firma_fornitore,'Fornitore')}</div><div><b>Il Cliente</b>${firmaBox(c.firma_cliente,'Cliente')}</div></section>
  ${vess.length?`<section class="cd-vess"><p>Ai sensi degli artt. 1341 e 1342 del codice civile il Cliente dichiara di approvare specificamente gli articoli contrassegnati con *: ${vess.map(n=>'art. '+n).join(', ')}.</p><div class="cd-firme one"><div><b>Il Cliente</b>${c.firma_cliente&&c.firma_cliente.vessatorie?firmaBox(c.firma_cliente,'Cliente'):firmaBox(null,'Cliente')}</div></div></section>`:''}
  ${c.firma_cliente?`<footer class="cd-foot">Firmato con firma elettronica dal Cliente il ${fmtT(c.firma_cliente.quando)}. Impronta del testo (SHA-256): ${esc(c.firma_cliente.impronta||'')}</footer>`:''}
</article>`}

/* firma su schermo: restituisce {clear, empty, png} */
function pad(canvas){const ctx=canvas.getContext('2d');let down=false,drawn=false,last=null;
  const fit=()=>{const r=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;const img=drawn?canvas.toDataURL():null;canvas.width=r.width*dpr;canvas.height=r.height*dpr;ctx.scale(dpr,dpr);ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#14161b';if(img){const im=new Image();im.onload=()=>ctx.drawImage(im,0,0,r.width,r.height);im.src=img}};
  const pos=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  canvas.addEventListener('pointerdown',e=>{down=true;last=pos(e);canvas.setPointerCapture?.(e.pointerId);e.preventDefault()});
  canvas.addEventListener('pointermove',e=>{if(!down)return;const p=pos(e);ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...p);ctx.stroke();last=p;drawn=true;e.preventDefault()});
  ['pointerup','pointerleave','pointercancel'].forEach(t=>canvas.addEventListener(t,()=>{down=false}));
  canvas.style.touchAction='none';fit();addEventListener('resize',fit);
  return {clear(){ctx.clearRect(0,0,canvas.width,canvas.height);drawn=false},empty:()=>!drawn,png(){
    const o=document.createElement('canvas');o.width=600;o.height=Math.round(600*canvas.height/canvas.width);const x=o.getContext('2d');x.drawImage(canvas,0,0,o.width,o.height);return o.toDataURL('image/png')}}}
window.ContrDoc={CLAUSOLE,render,pad,attive,esc,eur,fmt};
})();
