/* Auvryz Preventivi: listino e tempario di partenza.
   Sono valori di esempio: si cambiano tutti dalla scheda «Listino» e restano salvati nel database. */
window.PREV_DEFAULT={
  versione:1,
  tariffa:30,            // € all'ora per il lavoro una tantum
  orePerGiorno:4,        // ore di lavoro al giorno su un progetto, per stimare i tempi di consegna
  iva:0,                 // % (0 = nessuna IVA indicata)
  validita:30,           // giorni di validità del preventivo
  acconto:30,            // % di acconto all'accettazione
  arrotonda:5,           // arrotonda i prezzi a multipli di 5 €
  ai:{costoMinuto:0.12, numeroMese:3, margine:100, minimo:39, durataMedia:2.5},
  studio:{nome:'Auvryz Studio',email:'auvryzstudio@gmail.com',telefono:'',sito:'auvryzstudio.github.io',
    nota:'Preventivo gratuito e senza impegno. Prima ti facciamo vedere la demo del tuo sito: se ti piace lo prendi, altrimenti non paghi niente.'},
  categorie:[
    {id:'sito',nome:'Sito web',voci:[
      {id:'onepage',nome:'Sito vetrina (una pagina)',desc:'Pagina unica con presentazione, servizi, foto, orari, mappa e contatti. Ottimizzato per il telefono.',unita:'a corpo',ore:10,tipo:'una'},
      {id:'pagina',nome:'Pagina in più',desc:'Pagina dedicata (es. menu, servizi, chi siamo, lavora con noi).',unita:'pagina',ore:3,tipo:'una'},
      {id:'menu',nome:'Menu o listino digitale',desc:'Menu o listino prezzi consultabile dal telefono, con QR da mettere sui tavoli o al banco.',unita:'a corpo',ore:3,tipo:'una'},
      {id:'galleria',nome:'Galleria foto',desc:'Galleria di foto del locale e dei lavori, ottimizzate per caricarsi veloci.',unita:'a corpo',ore:1.5,tipo:'una'},
      {id:'contatti',nome:'Pulsanti WhatsApp, chiamata e modulo contatti',desc:'Barra fissa sul telefono con Chiama e WhatsApp, modulo richieste con avviso via email.',unita:'a corpo',ore:1,tipo:'una'},
      {id:'catalogo',nome:'Catalogo prodotti',desc:'Schede prodotto con foto, prezzo e richiesta via WhatsApp (fino a 20 prodotti).',unita:'20 prodotti',ore:4,tipo:'una'},
      {id:'lingua',nome:'Lingua in più',desc:'Traduzione e versione del sito in un\'altra lingua.',unita:'lingua',ore:4,tipo:'una'},
      {id:'testi',nome:'Testi scritti da noi',desc:'Scriviamo noi i testi del sito, chiari e pensati per farti trovare su Google.',unita:'a corpo',ore:3,tipo:'una'},
      {id:'dominio',nome:'Dominio .it',desc:'Indirizzo del sito (es. tuolocale.it), rinnovo annuale.',unita:'anno',prezzo:20,tipo:'anno'},
      {id:'hosting',nome:'Hosting, aggiornamenti e assistenza',desc:'Sito sempre online, piccole modifiche (orari, prezzi, foto) e assistenza su WhatsApp.',unita:'mese',prezzo:15,tipo:'mese'}]},
    {id:'google',nome:'Google e recensioni',voci:[
      {id:'seo',nome:'SEO locale e scheda Google',desc:'Sistemiamo la scheda Google Maps (foto, orari, categorie, link) e il sito per le ricerche in zona.',unita:'a corpo',ore:3,tipo:'una'},
      {id:'recensioni',nome:'Kit recensioni Google',desc:'QR da mettere al banco, cartello stampabile e sezione recensioni vere sul sito.',unita:'a corpo',ore:2,tipo:'una'}]},
    {id:'desk',nome:'Auvryz Desk (gestionale)',voci:[
      {id:'desk_setup',nome:'Attivazione Auvryz Desk',desc:'Portale con agenda, clienti, ordini e statistiche, configurato con orari, servizi e operatori o tavoli.',unita:'a corpo',ore:3,tipo:'una'},
      {id:'prenota',nome:'Prenotazione online',desc:'Pagina dove i clienti prenotano da soli negli orari liberi veri, collegata al sito, a Instagram e a Google.',unita:'a corpo',ore:2,tipo:'una'},
      {id:'stampante',nome:'Collegamento stampante termica',desc:'Comande e prenotazioni stampate in automatico (stampante non inclusa).',unita:'a corpo',ore:1,tipo:'una'},
      {id:'formazione',nome:'Formazione in negozio',desc:'Ti spieghiamo come si usa, a te e ai collaboratori.',unita:'ora',ore:1,tipo:'una'},
      {id:'desk_canone',nome:'Canone Auvryz Desk',desc:'Uso del portale per tutto il locale, accessi per i collaboratori, backup e aggiornamenti.',unita:'mese',prezzo:29,tipo:'mese'}]},
    {id:'ai',nome:'Assistente AI al telefono',voci:[
      {id:'ai_setup',nome:'Configurazione assistente AI',desc:'Voce italiana naturale, regole del locale, prova delle telefonate e collegamento all\'agenda.',unita:'a corpo',ore:6,tipo:'una'},
      {id:'ai_numero',nome:'Deviazione del numero del locale',desc:'Quando sei occupato o chiuso la chiamata passa all\'assistente.',unita:'a corpo',ore:1,tipo:'una'}]},
    {id:'social',nome:'Social e contenuti',voci:[
      {id:'video',nome:'Video per TikTok e Reels',desc:'Video verticale montato con musica, testi ed effetti.',unita:'video',ore:1.5,tipo:'una'},
      {id:'foto',nome:'Servizio foto in negozio',desc:'Foto del locale, del personale e dei lavori, sistemate per sito e social.',unita:'a corpo',ore:3,tipo:'una'},
      {id:'logo',nome:'Logo o restyling del logo',desc:'Logo semplice in più versioni (chiaro, scuro, icona).',unita:'a corpo',ore:4,tipo:'una'},
      {id:'social_mese',nome:'Gestione social',desc:'8 contenuti al mese tra post e video, con testi e hashtag.',unita:'mese',prezzo:150,tipo:'mese'}]}
  ],
  pacchetti:[
    {id:'vetrina',nome:'Sito vetrina',voci:['onepage','contatti','galleria','seo','dominio','hosting']},
    {id:'prenota',nome:'Sito + prenotazioni',voci:['onepage','contatti','galleria','seo','recensioni','desk_setup','prenota','dominio','hosting','desk_canone']},
    {id:'ristorante',nome:'Ristorante / pizzeria completo',voci:['onepage','menu','contatti','galleria','seo','recensioni','desk_setup','prenota','stampante','dominio','hosting','desk_canone']},
    {id:'ai',nome:'Desk + telefono AI',voci:['desk_setup','prenota','formazione','ai_setup','ai_numero','desk_canone']}
  ]
};
