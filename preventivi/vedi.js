/* Auvryz Preventivi: pagina per il cliente */
(async function(){
'use strict';
const {render,esc}=window.PrevDoc,CFG=window.AUVRYZ||{};
const $=s=>document.querySelector(s);
const tok=new URLSearchParams(location.search).get('t')||'';
const fail=m=>{$('#vw').innerHTML='<div class="card" style="max-width:520px;margin:60px auto;text-align:center"><h1 style="font-size:20px">Preventivo non disponibile</h1><p class="muted">'+m+'</p></div>'};
if(tok.length<32)return fail('Il link non è completo. Controlla di averlo copiato tutto.');
const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:false}});
const {data,error}=await sb.rpc('prev_pubblico',{p_token:tok});
if(error||!data)return fail('Il link è scaduto o è stato disattivato. Chiedi un link nuovo a chi te l\'ha mandato.');
const S={studio:data.studio||{nome:'Auvryz Studio'},tariffa:0,arrotonda:0,orePerGiorno:4,acconto:data.opzioni?.acconto||0,validita:data.opzioni?.validita||30,iva:data.opzioni?.iva||0};
// i prezzi arrivano già calcolati: li fisso sulle righe
const q={numero:data.numero,stato:data.stato,cliente:data.cliente,righe:(data.righe||[]).map(r=>({...r,manuale:true,prezzo:r.prezzoCalc??(r.manuale?r.prezzo:r.prezzoFisso)??0})),opzioni:data.opzioni||{},note:data.note,data:data.data};
const draw=()=>{
  const t=window.PrevDoc.totals(q,S);t.ore=data.totali?.giorni?1:0;t.giorni=data.totali?.giorni||0;
  document.title='Preventivo '+data.numero+' · '+(data.cliente?.attivita||'');
  $('#vw').innerHTML=(q.stato==='accettato'?`<div class="ok-box">Preventivo accettato${data.opzioni?.accettato_da?' da '+esc(data.opzioni.accettato_da):''}. Ti contattiamo a breve per la demo.</div>`:'')+render(q,S,{totali:t,base:'../'});
  const bar=$('#vbar');bar.hidden=false;
  bar.innerHTML=q.stato==='accettato'?'<p>Grazie! Ci sentiamo presto.</p><button class="btn" id="pr">Scarica PDF</button>'
    :q.stato==='rifiutato'?'<p>Questo preventivo non è più valido. Scrivici per uno nuovo.</p>'
    :'<p>Ti convince?</p><button class="btn" id="pr">Scarica PDF</button><button class="btn pri" id="acc">Accetto il preventivo</button>';
  if($('#pr'))$('#pr').onclick=async()=>{const b=$('#pr');b.disabled=true;b.textContent='Preparo il PDF…';try{await Salva.pdf($('.pdoc'),'Preventivo '+data.numero+' '+(data.cliente?.attivita||''))}catch(e){print()}finally{b.disabled=false;b.textContent='Scarica PDF'}};
  if($('#acc'))$('#acc').onclick=()=>{$('#modal').hidden=false;$('#accN').focus()};
};
draw();
document.addEventListener('click',e=>{if(e.target.closest('[data-close]')||e.target.id==='modal')$('#modal').hidden=true});
$('#accF').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;
  let {data:ok,error}=await sb.rpc('prev_accetta',{p_token:tok,p_nome:$('#accN').value.trim(),p_condizioni:'condizioni 1.0'});
  if(error&&/function|schema/i.test(error.message||''))({data:ok,error}=await sb.rpc('prev_accetta',{p_token:tok,p_nome:$('#accN').value.trim()}));
  if(error||!ok){b.disabled=false;alert('Non è andato a buon fine. Riprova o scrivici su WhatsApp.');return}
  q.stato='accettato';data.opzioni=Object.assign(data.opzioni||{},{accettato_da:$('#accN').value.trim()});$('#modal').hidden=true;draw()};
})();
