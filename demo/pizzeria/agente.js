// Fuoco Pizzeria — assistente (simulato) e portale ordini condiviso
// In un sito vero questa parte è sostituita da un vero agente AI (chat o voce)
// collegato a un database. Qui tutto gira nel browser, per far vedere come funziona.
(function () {
  // ---------- Portale: archivio degli ordini ----------
  // Con Supabase configurato (config.js) gli ordini vanno nel database e arrivano
  // in tempo reale su qualsiasi dispositivo. Senza, restano in questo browser.
  const KEY = 'fuoco-portale';
  const CFG = (typeof window !== 'undefined' && window.AUVRYZ) || {};
  const ONLINE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  let bc = null;
  try { if (typeof document !== 'undefined') bc = new BroadcastChannel('fuoco-portale'); } catch { }
  const listeners = [];
  const notify = () => listeners.forEach(fn => { try { fn(); } catch { } });
  const localAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const localSave = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { } bc && bc.postMessage('update'); };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const fromRow = r => ({ id: r.id, at: Date.parse(r.creato_il), type: r.tipo, source: r.origine, name: r.nome, people: r.persone, time: r.orario, items: r.pizze || [], mode: r.modalita, address: r.indirizzo, total: +r.totale || 0, transcript: r.trascrizione || [], status: r.stato });
  const toRow = r => ({ id: r.id, tipo: r.type, origine: r.source, nome: (r.name || '').slice(0, 60) || null, persone: r.people || null, orario: r.time || null, pizze: r.items || [], modalita: r.mode || null, indirizzo: r.address ? String(r.address).slice(0, 160) : null, totale: r.total || 0, trascrizione: (r.transcript || []).slice(0, 40) });

  let sb = null, cache = [], readyP = null;
  const SELF = (document.currentScript && document.currentScript.src) || ([...document.scripts].find(x => /agente\.js/.test(x.src)) || {}).src || '';
  const loadLib = () => new Promise((ok, ko) => {
    if (window.supabase) return ok();
    const sc = document.createElement('script');
    sc.src = new URL('../../assets/vendor/supabase.js', SELF || location.href).href;
    sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc);
  });
  const ready = () => readyP || (readyP = (async () => {
    if (!ONLINE) { cache = localAll(); return; }
    try {
      await loadLib();
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      const { data, error } = await sb.from('demo_ordini').select('*').order('creato_il', { ascending: false }).limit(100);
      if (error) throw error;
      cache = data.map(fromRow);
      sb.channel('demo-ordini').on('postgres_changes', { event: '*', schema: 'public', table: 'demo_ordini' }, p => {
        if (p.eventType === 'INSERT' && !cache.some(x => x.id === p.new.id)) cache.unshift(fromRow(p.new));
        if (p.eventType === 'UPDATE') { const i = cache.findIndex(x => x.id === p.new.id); if (i >= 0) cache[i] = fromRow(p.new); }
        notify();
      }).subscribe();
    } catch (e) {
      console.warn('Supabase non raggiungibile, uso il browser', e);
      sb = null; cache = localAll();
    }
  })());

  const Portale = {
    get online() { return !!sb; },
    ready,
    all() { return sb ? cache : (ONLINE && readyP === null) ? [] : localAll(); },
    async add(rec) {
      await ready();
      rec.id = uid(); rec.at = Date.now(); rec.status = 'nuovo';
      if (sb) {
        cache.unshift(rec); notify();
        const { error } = await sb.from('demo_ordini').insert(toRow(rec));
        if (error) console.warn('Salvataggio non riuscito', error);
      } else {
        const list = localAll(); list.unshift(rec); localSave(list); notify();
      }
      return rec;
    },
    async setStatus(id, status) {
      if (sb) {
        const r = cache.find(x => x.id === id); if (r) r.status = status; notify();
        await sb.from('demo_ordini').update({ stato: status }).eq('id', id);
      } else {
        const list = localAll(), r = list.find(x => x.id === id); if (r) { r.status = status; localSave(list); notify(); }
      }
    },
    clear() { if (!sb) { localSave([]); notify(); } },
    onChange(fn) {
      listeners.push(fn);
      bc && bc.addEventListener('message', fn);
      addEventListener('storage', e => { if (e.key === KEY) fn(); });
    }
  };

  // ---------- Menù ----------
  const MENU = [
    { n: 'Margherita', p: 7, re: /margherit[ae]/ },
    { n: 'Marinara ricca', p: 7, re: /marinar[ae]/ },
    { n: 'Diavola', p: 9, re: /diavol[ae]/ },
    { n: 'Capricciosa', p: 10, re: /capricc?ios[ae]/ },
    { n: 'Ricotta e spinaci', p: 9, re: /ricotta|spinaci/ },
    { n: 'Salsiccia e cipolla', p: 10, re: /salsiccia|cipolla/ },
    { n: 'Fuoco', p: 11, re: /\bfuoco\b|nduja/ },
    { n: 'Pomodorini e basilico', p: 9, re: /pomodorini|basilico/ }
  ];
  const NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12 };
  const numOf = w => w == null ? null : (/^\d+$/.test(w) ? +w : NUM[w] ?? null);
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s:.,']/g, ' ');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const NW = '(\\d+|un|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)';

  // ---------- Lettura di quello che dice il cliente ----------
  function parse(text) {
    const t = ' ' + norm(text) + ' ';
    const out = {};
    if (/prenot|tavol|\bposto\b|coperti|mangiare da voi|venire a cena/.test(t)) out.intent = 'prenotazione';
    if (/ordin|asporto|domicilio|consegn|da portar via|ritir/.test(t)) out.intent = 'ordine';
    if (/asporto|ritir|passo a prend|vengo a prend|da portar via/.test(t)) out.mode = 'ritiro';
    if (/domicilio|consegn|portate|portarmi|a casa/.test(t)) out.mode = 'consegna';

    // pizze con quantità
    const items = [];
    for (const m of MENU) {
      const re = new RegExp(NW + '?\\s*(?:pizze?\\s+)?(?:' + m.re.source + ')');
      const hit = t.match(re);
      if (hit) items.push({ n: m.n, p: m.p, q: numOf(hit[1]) || 1 });
    }
    if (items.length) { out.items = items; out.intent = out.intent || 'ordine'; }

    // persone
    let pm = t.match(new RegExp(NW + '\\s*(persone|persona|posti|coperti|adulti)'))
      || t.match(new RegExp('siamo (?:in )?' + NW))
      || t.match(new RegExp('tavolo (?:per|da) ' + NW));
    if (pm) out.people = numOf(pm[1]);

    // orario
    const tm = t.match(/(?:alle|per le|verso le|ore)\s+(\d{1,2})(?:\s*[:.,]\s*(\d{2})|\s+e\s+(mezza|mezzo|un quarto|quarto|\d{1,2}))?/)
      || t.match(/\b(\d{1,2})[:.](\d{2})\b/);
    if (tm) {
      let h = +tm[1], m = tm[2] ? +tm[2] : 0;
      if (tm[3]) m = /mezz/.test(tm[3]) ? 30 : /quarto/.test(tm[3]) ? 15 : +tm[3];
      if (h < 12) h += 12;
      if (h >= 17 && h <= 24 && m < 60) out.time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    // nome
    const nm = text.match(/(?:a nome(?: di)?|mi chiamo|sono)\s+([A-Za-zÀ-ÿ']{2,})/i);
    if (nm && !/^(in|qui|io|di)$/i.test(nm[1])) out.name = cap(nm[1].toLowerCase());

    // indirizzo
    const am = text.match(/((?:via|viale|piazza|corso|vicolo|largo)\s+[^,.!?]+(?:\s*,?\s*\d+[a-z]?)?)/i);
    if (am) out.address = am[1].trim().replace(/\s+/g, ' ');

    if (/^\s*(si|sì|si si|ok|okay|va bene|confermo|conferma|perfetto|esatto|giusto|certo|d'accordo)\b/.test(norm(text).trim()) || /\b(confermo|va benissimo)\b/.test(t)) out.yes = true;
    if (/^\s*(no|non|aspetta|cambia|sbagliato)\b/.test(norm(text).trim())) out.no = true;
    if (/\borari\b|siete aperti|chiudete|aprite/.test(t)) out.faq = 'orari';
    else if (/dove siete|indirizzo vostro|dove vi trovo|parcheggio/.test(t)) out.faq = 'dove';
    else if (/glutine|celiac/.test(t)) out.faq = 'glutine';
    else if (/menu|cosa avete|che pizze/.test(t)) out.faq = 'menu';
    return out;
  }

  // ---------- Una conversazione ----------
  class Session {
    constructor(source) {
      this.source = source;
      this.s = { intent: null, people: null, time: null, name: null, items: [], mode: null, address: null };
      this.asking = null;
      this.confirming = false;
      this.done = false;
      this.log = [];
    }
    greet() {
      const g = this.source === 'Telefono'
        ? 'Pizzeria Fuoco, buonasera! Sono l\'assistente automatico della pizzeria. Vuoi prenotare un tavolo o ordinare delle pizze?'
        : 'Ciao! Sono l\'assistente di Fuoco Pizzeria. Posso prenotarti un tavolo o prendere un ordine. Cosa ti serve?';
      this.log.push(['ai', g]);
      return g;
    }
    total() { return this.s.items.reduce((a, i) => a + i.p * i.q, 0) + (this.s.mode === 'consegna' && this.s.items.length ? 2.5 : 0); }
    itemsText() { return this.s.items.map(i => `${i.q} ${i.n}`).join(', '); }
    missing() {
      const s = this.s;
      if (!s.intent) return 'intent';
      if (s.intent === 'prenotazione') {
        if (!s.people) return 'people';
        if (!s.time) return 'time';
        if (!s.name) return 'name';
      } else {
        if (!s.items.length) return 'items';
        if (!s.mode) return 'mode';
        if (s.mode === 'consegna' && !s.address) return 'address';
        if (!s.time) return 'time';
        if (!s.name) return 'name';
      }
      return null;
    }
    question(k) {
      const s = this.s;
      return {
        intent: 'Vuoi prenotare un tavolo o ordinare delle pizze?',
        people: 'Perfetto. Per quante persone?',
        time: s.intent === 'prenotazione' ? 'A che ora volete venire? Siamo aperti dalle 18:30.' : (s.mode === 'consegna' ? 'Per che ora te le portiamo?' : 'A che ora passi a ritirarle?'),
        name: 'A che nome segno?',
        items: 'Cosa ti preparo? Per esempio due margherite e una diavola.',
        mode: 'Passi tu a ritirarle o te le portiamo a casa?',
        address: 'A che indirizzo le portiamo?'
      }[k];
    }
    summary() {
      const s = this.s;
      if (s.intent === 'prenotazione') return `Riepilogo: tavolo per ${s.people} ${s.people === 1 ? 'persona' : 'persone'} stasera alle ${s.time}, a nome ${s.name}. Confermo?`;
      const tot = this.total().toFixed(2).replace('.', ',').replace(',00', '');
      return `Riepilogo: ${this.itemsText()}, ${s.mode === 'consegna' ? 'consegna in ' + s.address : 'da ritirare'} alle ${s.time}, a nome ${s.name}. Totale ${tot} euro. Confermo?`;
    }
    reply(text) {
      this.log.push(['cliente', text]);
      const say = r => { this.log.push(['ai', r]); return r; };
      if (this.done) return say('La tua richiesta è già registrata. Buona serata!');
      const p = parse(text);

      if (this.confirming) {
        if (p.yes) return say(this.finish());
        this.confirming = false;
        if (p.no) {
          const n = norm(text), s0 = this.s;
          let f = /orari|\bora\b|\btardi\b|\bprima\b/.test(n) ? 'time' : /nome/.test(n) ? 'name' : /person|post/.test(n) ? 'people' : /indirizz/.test(n) ? 'address' : /pizz|ordine/.test(n) ? 'items' : null;
          const changed = ['time', 'name', 'people', 'address', 'items'].some(k => p[k] && (k !== 'items' || p.items.length));
          if (f && !changed) {
            if (f === 'items') s0.items = []; else s0[f] = null;
            this.asking = f;
            return say('Nessun problema. ' + this.question(f));
          }
          if (!changed) return say('Nessun problema. Dimmi cosa vuoi cambiare: orario, nome, persone o pizze.');
        }
      }

      // risposte libere quando stiamo chiedendo qualcosa di preciso
      if (this.asking === 'name' && !p.name) {
        const w = text.trim().split(/\s+/).filter(x => !/^(a|nome|di|e|il|la|è)$/i.test(x));
        if (w[0] && /^[A-Za-zÀ-ÿ']{2,}$/.test(w[0])) p.name = cap(w[0].toLowerCase());
      }
      if (this.asking === 'address' && !p.address && text.trim().length > 4) p.address = text.trim();
      if (this.asking === 'people' && !p.people) { const n = norm(text).match(new RegExp(NW)); if (n) p.people = numOf(n[1]); }
      if (this.asking === 'time' && !p.time) {
        const n = norm(text).match(/(\d{1,2})(?:\s*[:.]\s*(\d{2})|\s+e\s+(mezza|un quarto|\d{1,2}))?/);
        if (n) { let h = +n[1], m = n[2] ? +n[2] : 0; if (n[3]) m = /mezza/.test(n[3]) ? 30 : /quarto/.test(n[3]) ? 15 : +n[3]; if (h < 12) h += 12; if (h >= 17 && h <= 24) p.time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
      }

      // unisco quello che ho capito
      const s = this.s;
      if (p.intent && !s.intent) s.intent = p.intent;
      if (p.intent === 'ordine' && p.items) s.intent = 'ordine';
      for (const k of ['people', 'time', 'name', 'mode', 'address']) if (p[k]) s[k] = p[k];
      if (p.items) {
        for (const it of p.items) {
          const ex = s.items.find(x => x.n === it.n);
          ex ? ex.q = it.q : s.items.push(it);
        }
      }

      let pre = '';
      if (p.faq === 'orari') pre = 'Siamo aperti dal martedì alla domenica, dalle 18:30 alle 23, il venerdì e il sabato fino a mezzanotte. ';
      if (p.faq === 'dove') pre = 'Siamo in Via del Forno 21, con il ritiro al bancone senza fila. ';
      if (p.faq === 'glutine') pre = 'Sì, tutte le pizze si possono fare con impasto senza glutine, con 2 euro in più. ';
      if (p.faq === 'menu') pre = 'Abbiamo margherita, marinara, diavola, capricciosa, ricotta e spinaci, salsiccia e cipolla, pomodorini e basilico e la nostra Fuoco con nduja. ';

      const miss = this.missing();
      if (miss) {
        this.asking = miss;
        let ack = '';
        if (p.items && s.intent === 'ordine') ack = `Ok, ${this.itemsText()}. `;
        else if (p.people && miss !== 'people') ack = `Ok, ${s.people} ${s.people === 1 ? 'persona' : 'persone'}. `;
        else if (p.name && miss !== 'name') ack = `Grazie ${s.name}. `;
        if (!pre && !ack && !Object.keys(p).length) return say('Scusa, non ho capito bene. ' + this.question(miss));
        return say(pre + ack + this.question(miss));
      }
      this.asking = null;
      this.confirming = true;
      return say(pre + this.summary());
    }
    finish() {
      const s = this.s;
      this.done = true;
      const rec = this.record = ({
        type: s.intent, source: this.source, name: s.name, people: s.people, time: s.time,
        items: s.items, mode: s.mode, address: s.address, total: s.intent === 'ordine' ? this.total() : 0,
        transcript: this.log.slice()
      });
      Portale.add(rec);
      return s.intent === 'prenotazione'
        ? `Fatto, ${s.name}! Il tavolo è prenotato per le ${s.time}. Ti arriva un messaggio di conferma. A stasera!`
        : `Fatto, ${s.name}! L'ordine è passato in cucina e sarà pronto per le ${s.time}. Ti arriva un messaggio di conferma. Buona serata!`;
    }
    hints() {
      if (this.done) return [];
      if (this.confirming) return ['Sì, confermo', 'No, cambia orario'];
      return ({
        null: ['Vorrei prenotare un tavolo', 'Vorrei ordinare due margherite da asporto', 'Fino a che ora siete aperti?'],
        intent: ['Vorrei prenotare un tavolo', 'Vorrei ordinare delle pizze'],
        people: ['Siamo in 4', 'Per 2 persone'],
        time: ['Alle 20:30', 'Verso le 9 e mezza'],
        name: ['A nome Marco', 'Giulia'],
        items: ['Due margherite e una diavola', 'Una capricciosa'],
        mode: ['Passo io a ritirarle', 'Portatemele a casa'],
        address: ['Via Roma 12']
      })[this.asking] || [];
    }
  }

  window.Fuoco = { Portale, Session, parse, MENU };
})();
