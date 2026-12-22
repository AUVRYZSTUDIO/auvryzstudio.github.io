/* Auvryz Desk: tipi di attività e dati di esempio */
(function(){
'use strict';
const H=(a,b)=>[a,b];
// orari: 0=domenica ... 6=sabato. Ogni giorno: lista di fasce [inizio,fine] in "HH:MM"
const P={
  parrucchiere:{label:'Parrucchiere',icon:'✂',res:'Operatori',resOne:'Operatore',kind:'staff',svc:'Servizi',book:'Appuntamento',people:false,orders:false,slot:15,
    hours:{0:[],1:[],2:[H('09:00','19:00')],3:[H('09:00','19:00')],4:[H('09:00','20:00')],5:[H('09:00','20:00')],6:[H('08:30','18:00')]},
    resources:[['Giulia','#e2557b'],['Sara','#7c5cff'],['Marco','#1f9d8b']],
    services:[['Piega',30,22,'Donna'],['Taglio e piega',60,45,'Donna'],['Colore',90,65,'Colore'],['Meches / balayage',150,120,'Colore'],['Taglio uomo',30,20,'Uomo'],['Trattamento ricostruzione',45,35,'Trattamenti']]},
  estetista:{label:'Centro estetico',icon:'✿',res:'Operatrici',resOne:'Operatrice',kind:'staff',svc:'Trattamenti',book:'Appuntamento',people:false,orders:false,slot:15,
    hours:{0:[],1:[H('14:00','19:30')],2:[H('09:00','19:30')],3:[H('09:00','19:30')],4:[H('09:00','21:00')],5:[H('09:00','19:30')],6:[H('09:00','17:00')]},
    resources:[['Elena','#d9468f'],['Chiara','#e08a2e'],['Cabina massaggi','#3a86ff']],
    services:[['Manicure semipermanente',45,28,'Mani e piedi'],['Pedicure estetico',50,35,'Mani e piedi'],['Pulizia viso',60,50,'Viso'],['Ceretta gambe intere',40,30,'Epilazione'],['Massaggio rilassante',50,55,'Corpo'],['Laminazione ciglia',60,55,'Viso']]},
  barbiere:{label:'Barbiere',icon:'✂',res:'Barbieri',resOne:'Barbiere',kind:'staff',svc:'Servizi',book:'Appuntamento',people:false,orders:false,slot:15,
    hours:{0:[],1:[],2:[H('09:00','19:00')],3:[H('09:00','19:00')],4:[H('09:00','20:00')],5:[H('09:00','20:00')],6:[H('08:30','18:00')]},
    resources:[['Marco','#c8a24a'],['Luca','#4f7cff']],
    services:[['Taglio classico',30,20,'Taglio'],['Taglio e barba',50,30,'Taglio'],['Barba',20,15,'Barba'],['Rasatura tradizionale',30,22,'Barba'],['Taglio bambino',20,15,'Taglio']]},
  ristorante:{label:'Ristorante',icon:'🍽',res:'Tavoli',resOne:'Tavolo',kind:'table',svc:'Menù',book:'Prenotazione',people:true,orders:true,slot:30,stay:90,
    hours:{0:[H('12:30','15:00')],1:[],2:[H('12:30','14:30'),H('19:30','22:30')],3:[H('12:30','14:30'),H('19:30','22:30')],4:[H('12:30','14:30'),H('19:30','22:30')],5:[H('12:30','14:30'),H('19:30','23:00')],6:[H('12:30','15:00'),H('19:30','23:00')]},
    resources:[['Tavolo 1',2],['Tavolo 2',2],['Tavolo 3',4],['Tavolo 4',4],['Tavolo 5',4],['Tavolo 6',6],['Tavolo 7',8],['Dehors 1',4]],
    services:[['Tagliatelle al ragù',0,14,'Primi'],['Risotto ai funghi',0,16,'Primi'],['Tagliata di manzo',0,22,'Secondi'],['Filetto di branzino',0,20,'Secondi'],['Tiramisù',0,7,'Dolci'],['Calice di vino',0,6,'Bevande']]},
  pizzeria:{label:'Pizzeria',icon:'🍕',res:'Tavoli',resOne:'Tavolo',kind:'table',svc:'Menù',book:'Prenotazione',people:true,orders:true,slot:30,stay:75,
    hours:{0:[H('18:00','23:00')],1:[],2:[H('18:30','23:00')],3:[H('18:30','23:00')],4:[H('18:30','23:00')],5:[H('18:30','24:00')],6:[H('18:00','24:00')]},
    resources:[['Tavolo 1',2],['Tavolo 2',4],['Tavolo 3',4],['Tavolo 4',4],['Tavolo 5',6],['Tavolo 6',6],['Tavolo 7',8],['Bancone',2]],
    services:[['Margherita',0,7,'Rosse'],['Marinara',0,6,'Rosse'],['Diavola',0,9,'Rosse'],['Capricciosa',0,10,'Rosse'],['Quattro formaggi',0,10,'Bianche'],['Fuoco (nduja)',0,11,'Speciali'],['Bibita',0,3,'Bevande'],['Birra artigianale',0,5,'Bevande']]}
};
const NAMES=['Giulia Rossi','Marco Bianchi','Sara Conti','Luca Ferrari','Elena Romano','Andrea Galli','Chiara Costa','Matteo Fontana','Francesca Greco','Davide Marino','Alessia Ricci','Simone Moretti','Martina Gallo','Federico Lombardi','Valentina Barbieri','Lorenzo Rinaldi','Giorgia Caruso','Riccardo Ferri','Noemi Testa','Paolo Mancini'];
const pad=n=>String(n).padStart(2,'0');
const tmin=s=>{const [h,m]=s.split(':').map(Number);return h*60+m};
const at=(day,min)=>{const d=new Date(day);d.setHours(0,0,0,0);d.setMinutes(min);return d.toISOString()};

function seed(type,uid){
  const p=P[type],rnd=(()=>{let s=42;return()=>(s=(s*16807)%2147483647)/2147483647})(),pick=a=>a[Math.floor(rnd()*a.length)];
  const resources=p.resources.map(([n,x],i)=>p.kind==='staff'?{id:uid(),name:n,kind:'staff',color:x,seats:null,sort:i}:{id:uid(),name:n,kind:'table',seats:x,color:null,sort:i});
  const services=p.services.map(([n,m,pr,c],i)=>({id:uid(),name:n,minutes:m||null,price:pr,category:c,sort:i}));
  const customers=NAMES.map((n,i)=>({id:uid(),name:n,phone:'+39 3'+pad(20+i)+' '+String(1000000+Math.floor(rnd()*8999999)).slice(0,7),notes:i%7===0?(p.orders?'Allergia alle noci':'Preferisce Giulia'):'',created_at:new Date(Date.now()-86400000*(30+i*3)).toISOString()}));
  const bookings=[],calls=[],orders=[];
  const today=new Date();today.setHours(0,0,0,0);
  for(let d=-21;d<=7;d++){
    const day=new Date(today);day.setDate(day.getDate()+d);
    const fasce=p.hours[day.getDay()];if(!fasce.length)continue;
    resources.forEach(r=>{
      fasce.forEach(([a,b])=>{
        let t=tmin(a);const end=tmin(b);
        while(t<end-30){
          if(rnd()<(p.kind==='staff'?.55:.45)){
            const s=p.kind==='staff'?pick(services):null;const mins=p.kind==='staff'?s.minutes:p.stay;
            if(t+mins>end)break;
            const c=pick(customers);const src=rnd()<.42?'ai':rnd()<.5?'sito':rnd()<.6?'telefono':'banco';
            const past=d<0||(d===0&&t<new Date().getHours()*60);
            const st=past?(rnd()<.06?'no-show':'completata'):'confermata';
            const people=p.people?Math.max(1,Math.min(r.seats||2,Math.round(1+rnd()*(r.seats||2)))):null;
            const b={id:uid(),customer_id:c.id,name:c.name,phone:c.phone,resource_id:r.id,service_id:s?s.id:null,start:at(day,t),minutes:mins,people,status:st,source:src,notes:'',price:s?s.price:null,created_at:at(day,t-60*24)};
            bookings.push(b);
            if(src==='ai'){
              let callAt=new Date(new Date(b.start).getTime()-86400000*(1+Math.floor(rnd()*3))-3600000*rnd()*5);if(callAt>new Date())callAt=new Date(Date.now()-60000*(30+Math.floor(rnd()*9000)));
              calls.push(callRow(uid,p,type,b,c,s,r,callAt));
              b.call_id=calls[calls.length-1].id;
            }
            t+=mins+(p.kind==='staff'?(rnd()<.5?0:15):p.stay);
          }else t+=p.slot*2;
        }
      });
    });
    // chiamate solo informative / perse
    for(let k=0;k<2;k++){if(rnd()<.6){const c=pick(customers);const ca=new Date(day);ca.setHours(10+Math.floor(rnd()*9),Math.floor(rnd()*60));if(ca>new Date())continue;
      const info=rnd()<.75;calls.push({id:uid(),at:ca.toISOString(),name:c.name,phone:c.phone,duration:info?25+Math.floor(rnd()*40):0,outcome:info?'informazioni':'persa',
        summary:info?'Ha chiesto orari e indirizzo. Nessuna prenotazione.':'Chiamata chiusa prima della risposta.',
        transcript:info?[['ai',`Buongiorno, ${'qui è '}il servizio clienti. Come posso aiutarti?`],['cliente','Volevo sapere a che ora siete aperti oggi.'],['ai','Oggi siamo aperti '+fasce.map(f=>f.join('–')).join(' e ')+'. Vuoi prenotare?'],['cliente','No grazie, passo io.'],['ai','Perfetto, a presto!']]:[],booking_id:null,order_id:null,created_at:ca.toISOString()})}}
    // ordini (pizzeria / ristorante)
    if(p.orders){const n=type==='pizzeria'?6+Math.floor(rnd()*10):Math.floor(rnd()*4);
      for(let k=0;k<n;k++){const c=pick(customers);const f=fasce[fasce.length-1];const t=tmin(f[0])+Math.floor(rnd()*(tmin(f[1])-tmin(f[0])-30));
        const items=[];const ni=1+Math.floor(rnd()*4);for(let j=0;j<ni;j++){const s=pick(services);const ex=items.find(x=>x.name===s.name);ex?ex.qty++:items.push({name:s.name,qty:1,price:s.price})}
        const total=items.reduce((a,x)=>a+x.qty*x.price,0);const kind=rnd()<.6?'asporto':'consegna';const src=rnd()<.5?'ai':rnd()<.6?'sito':'telefono';
        const when=at(day,t);const past=new Date(when)<new Date();
        const o={id:uid(),number:0,name:c.name,phone:c.phone,customer_id:c.id,items,total,kind,address:kind==='consegna'?'Via Roma '+(1+Math.floor(rnd()*80)):'',time:when,status:past?'consegnato':(d===0?pick(['nuovo','in preparazione','pronto']):'nuovo'),source:src,notes:rnd()<.2?'Senza cipolla':'',paid:past,created_at:new Date(new Date(when).getTime()-3600000).toISOString()};
        orders.push(o);
        if(src==='ai'){let ca=new Date(new Date(when).getTime()-1800000-rnd()*3600000);if(ca>new Date())ca=new Date(Date.now()-60000*(3+Math.floor(rnd()*600)));calls.push(orderCall(uid,o,c,ca));o.call_id=calls[calls.length-1].id}
      }}
  }
  orders.sort((a,b)=>a.created_at.localeCompare(b.created_at)).forEach((o,i)=>o.number=i+1);
  return {resources,services,customers,bookings,calls,orders};
}
const fmtT=iso=>{const d=new Date(iso);return pad(d.getHours())+':'+pad(d.getMinutes())};
const fmtD=iso=>new Date(iso).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
function callRow(uid,p,type,b,c,s,r,callAt){
  const first=c.name.split(' ')[0];
  const tr=p.kind==='staff'?[
    ['ai','Buongiorno! Sono l\'assistente del salone. Come posso aiutarti?'],
    ['cliente',`Ciao, vorrei prenotare ${s.name.toLowerCase()} per ${fmtD(b.start)}.`],
    ['ai',`Certo. Hai una preferenza per l'operatore?`],
    ['cliente',`Se c'è, con ${r.name}.`],
    ['ai',`${r.name} è libera alle ${fmtT(b.start)}. Va bene?`.replace('libera',/a$/.test(r.name)?'libera':'libero')],
    ['cliente','Perfetto.'],
    ['ai','A che nome prenoto?'],['cliente',c.name],
    ['ai',`Fatto, ${first}: ${s.name.toLowerCase()} ${fmtD(b.start)} alle ${fmtT(b.start)} con ${r.name}. Ti mando un promemoria il giorno prima. A presto!`]
  ]:[
    ['ai','Buonasera! Sono l\'assistente del locale. Vuoi prenotare un tavolo?'],
    ['cliente',`Sì, per ${b.people} persone, ${fmtD(b.start)}.`],
    ['ai','A che ora preferisci?'],['cliente',`Verso le ${fmtT(b.start)}.`],
    ['ai',`Alle ${fmtT(b.start)} ho un tavolo per ${b.people}. A che nome?`],['cliente',c.name],
    ['ai',`Perfetto ${first}, tavolo per ${b.people} ${fmtD(b.start)} alle ${fmtT(b.start)}. Ti arriva un messaggio di conferma. A presto!`]
  ];
  return {id:uid(),at:callAt.toISOString(),name:c.name,phone:c.phone,duration:45+Math.floor(Math.random()*60),outcome:'prenotazione',
    summary:p.kind==='staff'?`Prenotato ${s.name.toLowerCase()} con ${r.name} per ${fmtD(b.start)} alle ${fmtT(b.start)}.`:`Prenotato tavolo per ${b.people} per ${fmtD(b.start)} alle ${fmtT(b.start)}.`,
    transcript:tr,booking_id:b.id,order_id:null,created_at:callAt.toISOString()};
}
function orderCall(uid,o,c,ca){
  const list=o.items.map(x=>`${x.qty} ${x.name.toLowerCase()}`).join(', ');
  return {id:uid(),at:ca.toISOString(),name:c.name,phone:c.phone,duration:50+Math.floor(Math.random()*50),outcome:'ordine',
    summary:`Ordine ${o.kind}: ${list}. Totale ${o.total} €, ore ${fmtT(o.time)}.`,
    transcript:[['ai','Buonasera! Vuoi ordinare d\'asporto o a domicilio?'],['cliente',o.kind==='consegna'?'A domicilio.':'Passo io a ritirare.'],['ai','Cosa ti preparo?'],['cliente',list.charAt(0).toUpperCase()+list.slice(1)+'.'],
      ['ai',`Per che ora?`],['cliente',`Per le ${fmtT(o.time)}.`],['ai','A che nome?'],['cliente',c.name],['ai',`Riepilogo: ${list}, ${o.kind} alle ${fmtT(o.time)}. Totale ${o.total} euro. Confermo?`],['cliente','Sì, grazie.'],['ai','Fatto! L\'ordine è già in cucina. Buona serata!']],
    booking_id:null,order_id:o.id,created_at:ca.toISOString()};
}
window.DeskProfili={P,seed,tmin,pad};
})();
