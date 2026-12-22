/* Auvryz: pagina di firma del contratto per il cliente */
(async function(){
'use strict';
const CD=window.ContrDoc,esc=CD.esc,CFG=window.AUVRYZ||{},$=s=>document.querySelector(s);
const tok=new URLSearchParams(location.search).get('t')||'';
const fail=m=>{$('#vw').innerHTML='<div class="card" style="max-width:520px;margin:60px auto;text-align:center"><h1 style="font-size:20px">Contratto non disponibile</h1><p class="muted">'+m+'</p></div>'};
if(tok.length<32)return fail('Il link non è completo. Controlla di averlo copiato tutto.');
const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:false}});
let {data:c,error}=await sb.rpc('contr_pubblico',{p_token:tok});
if(error||!c)return fail('Il link è scaduto o il contratto è stato annullato. Chiedi un link nuovo a chi te l\'ha mandato.');
const draw=()=>{
  document.title='Contratto '+c.numero+' · '+(c.cliente?.ragione||'');
  const vess=CD.attive(c).map((x,i)=>x.vessatoria?'art. '+(i+1):null).filter(Boolean);
  $('#vw').innerHTML=(c.stato==='firmato'?`<div class="ok-box">Contratto firmato da ${esc(c.firma_cliente?.nome||'')}. Puoi scaricarne una copia in PDF.</div>`:'')+CD.render(c,c.studio,{base:'../'})+
   (c.stato==='firmato'?`<div class="sign noprint"><button class="btn pri" id="pr">Scarica PDF</button></div>`:
   `<form class="sign" id="sf"><h2>Firma il contratto</h2><p class="muted" style="margin:0">Leggi tutto il testo qui sopra. Poi scrivi il tuo nome e firma nel riquadro con il dito o con il mouse.</p>
    <div class="form"><label>Nome e cognome<input id="sN" required maxlength="80" autocomplete="name" value="${esc(c.cliente?.referente||'')}"></label><label>In qualità di<input id="sQ" maxlength="80" value="${esc(c.cliente?.carica||'')}"></label></div>
    <div class="padbox"><canvas id="sC"></canvas><button type="button" class="btn sm ghost" id="sX">Cancella</button></div>
    <label class="chk"><input type="checkbox" id="s1" required> <span>Ho letto il contratto e lo accetto, insieme alle <a href="../condizioni.html" target="_blank" rel="noopener">Condizioni generali di servizio</a> e all'<a href="../dati-clienti.html" target="_blank" rel="noopener">Accordo sul trattamento dei dati</a>.</span></label>
    ${vess.length?`<label class="chk"><input type="checkbox" id="s2" required> <span>Ai sensi degli artt. 1341 e 1342 c.c. approvo specificamente: ${vess.join(', ')} (rinnovo e disdetta, sospensione per mancato pagamento, limitazione di responsabilità, foro competente).</span></label>`:''}
    <p class="msg err" id="sE" role="alert"></p>
    <div class="m-act"><button class="btn" type="button" id="pr">Scarica PDF</button><span class="sp"></span><button class="btn pri" type="submit">Firma il contratto</button></div></form>`);
  $('#pr').onclick=async()=>{const b=$('#pr');b.disabled=true;b.textContent='Preparo il PDF…';try{await Salva.pdf($('.cdoc'),'Contratto '+c.numero+' '+(c.cliente?.ragione||''))}catch(e){print()}finally{b.disabled=false;b.textContent='Scarica PDF'}};
  if(c.stato==='firmato')return;
  const P=CD.pad($('#sC'));$('#sX').onclick=()=>P.clear();
  $('#sf').onsubmit=async e=>{e.preventDefault();if(P.empty()){$('#sE').textContent='Disegna la tua firma nel riquadro.';return}
    const b=e.submitter;b.disabled=true;$('#sE').textContent='';
    const {data:ok,error:er}=await sb.rpc('contr_firma',{p_token:tok,p_nome:$('#sN').value.trim(),p_carica:$('#sQ').value.trim(),p_firma:P.png(),p_vessatorie:vess.length?$('#s2').checked:true,p_agente:navigator.userAgent});
    if(er||!ok){b.disabled=false;$('#sE').textContent=er?er.message:'Il contratto non è più da firmare. Ricarica la pagina.';return}
    ({data:c}=await sb.rpc('contr_pubblico',{p_token:tok}));draw();scrollTo(0,0)};
};
draw();
})();
