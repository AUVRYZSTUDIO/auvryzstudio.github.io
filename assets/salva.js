/* Auvryz: salvare file e PDF in modo che funzioni anche su telefono e nei browser dentro le app
   (Gmail, Instagram, WhatsApp), dove window.print() e i download a volte non fanno niente. */
(function(){
'use strict';
const base=(()=>{const s=document.currentScript&&document.currentScript.src;return s?s.replace(/salva\.js.*$/,''):'/assets/'})();
const load=src=>new Promise((ok,ko)=>{if(document.querySelector('script[data-src="'+src+'"]'))return ok();const s=document.createElement('script');s.src=base+src;s.dataset.src=src;s.onload=ok;s.onerror=()=>ko(new Error('Non riesco a caricare '+src));document.head.appendChild(s)});
const mobile=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform));

async function salvaFile(blob,nome){
  const file=new File([blob],nome,{type:blob.type});
  if(mobile()&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:nome});return 'condiviso'}catch(e){if(e&&e.name==='AbortError')return 'annullato'}
  }
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=nome;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
  // alcuni browser dentro le app ignorano "download": apro il file in una scheda, da lì si salva o si stampa
  if(!('download' in HTMLAnchorElement.prototype))window.open(url,'_blank');
  setTimeout(()=>URL.revokeObjectURL(url),60000);return 'scaricato';
}

/* Trasforma un elemento (preventivo, contratto) in un PDF A4 con pagine tagliate tra un blocco e l'altro */
async function salvaPDF(el,nome,opt={}){
  await load('vendor/html2canvas.min.js');await load('vendor/jspdf.umd.min.js');
  const W=794; // larghezza A4 a 96 dpi
  const box=document.createElement('div');box.style.cssText='position:fixed;left:-10000px;top:0;width:'+W+'px;background:#fff;z-index:-1';
  const cl=el.cloneNode(true);cl.style.cssText+=';box-shadow:none;margin:0;max-width:none;width:'+W+'px;border-radius:0';
  box.appendChild(cl);document.body.appendChild(box);
  await Promise.all([...cl.querySelectorAll('img')].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));
  if(document.fonts&&document.fonts.ready)await document.fonts.ready;
  try{
    const top0=cl.getBoundingClientRect().top;
    const tagli=[...cl.querySelectorAll(opt.blocchi||'tr,section,h3,p,li,.cd-art,.pd-sum>div,.cd-firme,footer')].map(n=>{const r=n.getBoundingClientRect();return {t:r.top-top0,b:r.bottom-top0}});
    const scala=Math.min(2,window.devicePixelRatio>1?2:1.6);
    const canvas=await window.html2canvas(cl,{scale:scala,backgroundColor:'#fff',useCORS:true,logging:false,windowWidth:W});
    const {jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});
    const margine=12,mmPx=(210-2*margine)/W,H=cl.scrollHeight,pxPag=(297-2*margine)/mmPx;
    let y=0,pag=0;
    while(y<H-2){
      let fine=Math.min(H,y+pxPag);
      if(fine<H){const ok=tagli.filter(t=>t.t>y+40&&t.t<=fine&&t.b>fine).map(t=>t.t);if(ok.length)fine=Math.min(...ok);}
      const h=fine-y;const c=document.createElement('canvas');c.width=canvas.width;c.height=Math.ceil(h*scala);
      c.getContext('2d').drawImage(canvas,0,Math.floor(y*scala),canvas.width,c.height,0,0,canvas.width,c.height);
      if(pag)pdf.addPage();
      pdf.addImage(c.toDataURL('image/jpeg',0.92),'JPEG',margine,margine,210-2*margine,h*mmPx,undefined,'FAST');
      y=fine;pag++;if(pag>40)break;
    }
    return await salvaFile(pdf.output('blob'),nome.replace(/[^\w\s.\-àèéìòù]/gi,'').replace(/\s+/g,' ').trim()+'.pdf');
  }finally{box.remove()}
}
async function copia(txt){
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(txt);return true}}catch{}
  try{const t=document.createElement('textarea');t.value=txt;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();const ok=document.execCommand('copy');t.remove();if(ok)return true}catch{}
  window.prompt('Copia il testo:',txt);return false;
}
window.Salva={file:salvaFile,pdf:salvaPDF,copia};
})();
