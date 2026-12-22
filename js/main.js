// Auvryz Studio — script del sito
{
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer:fine)').matches;
  const wide = matchMedia('(min-width: 901px)');

  // ---------- Menu ----------
  const navBtn = $('#navbtn'), navLinks = $('#navlinks'), top = $('#top');
  const closeNav = () => { navLinks.classList.remove('open'); navBtn.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; };
  navBtn.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  });
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', closeNav));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });

  // ---------- Effetti legati allo scroll ----------
  const prog = $('#prog'), stage = $('#stage'), hero = $('#hero');
  const onScroll = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    top.classList.toggle('sc', y > 10);
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (!calm) {
      // il logo si allontana e sfuma scorrendo, come nelle pagine prodotto
      const k = Math.min(1, y / (hero.offsetHeight * .8));
      stage.style.transform = `translateY(${k * -60}px) scale(${1 + k * .25})`;
      stage.style.opacity = String(1 - k * .9);
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Cielo stellato ----------
  const cv = $('#stars'), ctx = cv.getContext('2d');
  let W = 0, H = 0, stars = [], shoot = null, heroOn = true, mx = 0, my = 0;
  const makeStars = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round(W * H / 3000) }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() ** 3 * 1.6 + .25, a: Math.random() * .7 + .2,
      t: Math.random() * 6.28, s: Math.random() * .02 + .004, z: Math.random() * .8 + .2
    }));
  };
  const drawStars = time => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (const st of stars) {
      const tw = calm ? 1 : .6 + .4 * Math.sin(st.t + time * st.s * .06);
      const x = (st.x + mx * st.z * 16 + W) % W, y = (st.y + my * st.z * 12 + H) % H;
      ctx.globalAlpha = st.a * tw;
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, 6.283); ctx.fill();
      if (st.r > 1.3) { ctx.globalAlpha = st.a * tw * .15; ctx.beginPath(); ctx.arc(x, y, st.r * 4, 0, 6.283); ctx.fill(); }
    }
    if (!calm) {
      if (!shoot && Math.random() < .004) shoot = { x: Math.random() * W * .7, y: Math.random() * H * .35, l: 0 };
      if (shoot) {
        shoot.l++;
        const len = 130, px = shoot.x + shoot.l * 9, py = shoot.y + shoot.l * 3.5;
        const g = ctx.createLinearGradient(px, py, px - len, py - len * .39);
        g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = Math.max(0, 1 - shoot.l / 45);
        ctx.strokeStyle = g; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - len, py - len * .39); ctx.stroke();
        if (shoot.l > 45) shoot = null;
      }
    }
    ctx.globalAlpha = 1;
  };
  const loopStars = time => { if (heroOn) drawStars(time); if (!calm) requestAnimationFrame(loopStars); };
  const starsRO = new ResizeObserver(() => { makeStars(); drawStars(0); });
  starsRO.observe(cv);
  const heroObs = new IntersectionObserver(es => { heroOn = es[0].isIntersecting; });
  heroObs.observe(hero);
  requestAnimationFrame(loopStars);

  // Il logo segue leggermente il mouse
  const emblem = $('#emblem');
  if (!calm && fine) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - .5;
      my = (e.clientY - r.top) / r.height - .5;
      emblem.style.setProperty('--ry', mx * 10 + 'deg');
      emblem.style.setProperty('--rx', -my * 8 + 'deg');
      emblem.style.setProperty('--tx', mx * 16 + 'px');
      emblem.style.setProperty('--ty', my * 10 + 'px');
    });
    hero.addEventListener('pointerleave', () => { mx = my = 0; ['--rx', '--ry', '--tx', '--ty'].forEach(p => emblem.style.removeProperty(p)); });
  }

  // ---------- Manifesto: le parole si accendono scorrendo ----------
  const words = $('#words');
  words.innerHTML = words.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span> `).join('');
  const ws = $$('#words .w');
  const lightWords = () => {
    if (calm) { ws.forEach(w => w.classList.add('on')); return; }
    const r = words.getBoundingClientRect();
    const k = Math.min(1, Math.max(0, (innerHeight * .8 - r.top) / (r.height + innerHeight * .35)));
    const n = Math.round(k * ws.length);
    ws.forEach((w, i) => w.classList.toggle('on', i < n));
  };
  addEventListener('scroll', lightWords, { passive: true });
  lightWords();

  // ---------- Luce sui bordi delle card ----------
  $$('.glow').forEach(el => el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));

  // ---------- Browser che costruisce un sito ----------
  const demos = [
    { url: 'osteriadelborgo.it', name: 'Osteria del Borgo', line: 'Cucina di stagione, dal pranzo alla cena', color: '#8a6a3b', bubble: 'Ciao! Vuoi prenotare un tavolo per stasera?' },
    { url: 'fuocopizzeria.it', name: 'Fuoco Pizzeria', line: 'Forno a legna e asporto', color: '#d7301f', bubble: 'Ordini per asporto? Ti dico i tempi di attesa.' },
    { url: 'lamabarber.it', name: 'Lama Barber Club', line: 'Taglio e barba su appuntamento', color: '#1f1f1f', bubble: 'Ho un posto libero domani alle 17:30. Te lo prenoto?' }
  ];
  const br = $('#br'), url = $('#url'), t1 = $('#t1'), t2 = $('#t2'), bub = $('#bub');
  const fill = d => { br.style.setProperty('--bc', d.color); t1.textContent = d.name; t2.textContent = d.line; bub.textContent = d.bubble; };
  let typing = 0;
  const typeUrl = async text => {
    const id = ++typing;
    url.textContent = '';
    for (const ch of text) { if (id !== typing) return; url.textContent += ch; await wait(55); }
  };
  const showStage = n => {
    // n = 0: solo indirizzo, 1: sito costruito, 2: sito completo con recensioni e chat
    br.classList.toggle('s1', n >= 1); br.classList.toggle('s2', n >= 1);
    br.classList.toggle('s3', n >= 2); br.classList.toggle('s4', n >= 2);
  };

  // Su schermi grandi il browser segue lo scroll dei tre passi
  const stepEls = $$('#steps li');
  let current = -1, demoIdx = 0;
  const setStep = i => {
    if (i === current) return;
    if (i === 0 && current !== 0) { fill(demos[demoIdx++ % demos.length]); typeUrl(demos[(demoIdx - 1) % demos.length].url); }
    current = i;
    stepEls.forEach((li, j) => li.classList.toggle('on', j === i));
    showStage(i);
  };
  const stepObs = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting && wide.matches) setStep(+e.target.dataset.step); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  stepEls.forEach(li => stepObs.observe(li));

  // Su telefono, e prima di arrivare ai passi, gira da solo
  let autoRunning = false;
  const autoLoop = async () => {
    if (autoRunning) return;
    autoRunning = true;
    let i = 0;
    const stop = () => wide.matches && current >= 0;
    while (!stop()) {
      const d = demos[i++ % demos.length];
      br.className = 'browser'; fill(d);
      await wait(400); if (stop()) break;
      await typeUrl(d.url); if (stop()) break;
      for (const s of ['s1', 's2', 's3', 's4']) { await wait(600); if (stop()) break; br.classList.add(s); }
      await wait(3200); if (stop()) break;
      br.classList.add('out'); await wait(450);
    }
    if (stop()) showStage(current);
    br.classList.remove('out');
    autoRunning = false;
  };
  if (calm) { fill(demos[0]); url.textContent = demos[0].url; showStage(2); }
  else {
    const brObs = new IntersectionObserver(es => { if (es[0].isIntersecting) autoLoop(); }, { threshold: .3 });
    brObs.observe(br);
  }

  // ---------- Prima / Dopo ----------
  const ba = $('#ba'), baRange = $('#barange');
  const setBa = v => ba.style.setProperty('--p', v + '%');
  baRange.addEventListener('input', () => setBa(baRange.value));
  if (!calm) {
    const baObs = new IntersectionObserver(async es => {
      if (!es[0].isIntersecting) return;
      baObs.disconnect();
      for (const v of [50, 25, 75, 50]) {
        const from = +baRange.value, t0 = performance.now();
        await new Promise(done => {
          const step = now => {
            const k = Math.min(1, (now - t0) / 650), e = k < .5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
            baRange.value = from + (v - from) * e; setBa(baRange.value);
            k < 1 ? requestAnimationFrame(step) : done();
          };
          requestAnimationFrame(step);
        });
      }
    }, { threshold: .5 });
    baObs.observe(ba);
  }

  // ---------- Demo chat AI ----------
  const qa = [
    ['Siete aperti stasera?', 'Sì, stasera siamo aperti dalle 19:00 alle 23:30. Vuoi che ti prenoti un tavolo?'],
    ['Vorrei prenotare per 4', 'Perfetto! Ho posto alle 20:00 o alle 21:30. Quale preferisci? Poi mi lasci un nome e un numero.'],
    ['Avete pizze senza glutine?', 'Sì, tutte le pizze classiche si possono fare con impasto senza glutine, con un piccolo supplemento.'],
    ['Fate consegne a domicilio?', 'Consegniamo entro 3 km, dalle 19:00 alle 22:30. Puoi ordinare qui in chat o su WhatsApp.'],
    ['Dove siete?', 'Siamo in Via Roma 12, con parcheggio comodo proprio davanti. Vuoi il link per Google Maps?']
  ];
  const chat = $('#chat'), chips = $('#chips'), ask = $('#ask'), askIn = $('#askin');
  let busy = false;
  const addMsg = (text, who) => {
    const m = document.createElement('div');
    m.className = 'msg ' + who; m.textContent = text;
    chat.appendChild(m); chat.scrollTop = chat.scrollHeight;
  };
  const botSay = async text => {
    const t = document.createElement('div');
    t.className = 'msg bot typing'; t.innerHTML = '<i></i><i></i><i></i>';
    chat.appendChild(t); chat.scrollTop = chat.scrollHeight;
    await wait(calm ? 200 : 700 + Math.min(text.length * 12, 900));
    t.remove(); addMsg(text, 'bot');
  };
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const findAnswer = q => {
    const n = norm(q);
    const rules = [[/apert|orari|chius|stasera|oggi|domani/, 0], [/prenot|tavol|posto|persone/, 1], [/glutin|celiac|intoller|vegan/, 2], [/consegn|domicilio|asporto|delivery|portate/, 3], [/dove|indirizzo|parcheggi|mappa|siete/, 4]];
    const hit = rules.find(([re]) => re.test(n));
    return hit ? qa[hit[1]][1] : 'Su questo non ho informazioni sicure, quindi non te le invento. Lasciami il tuo numero e ti fa richiamare il titolare.';
  };
  const askBot = async (q, answer) => {
    if (busy || !q.trim()) return;
    busy = true; addMsg(q, 'me');
    await botSay(answer || findAnswer(q));
    busy = false;
  };
  chips.innerHTML = qa.map(([q], i) => `<button type="button" data-i="${i}">${q}</button>`).join('');
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) askBot(qa[b.dataset.i][0], qa[b.dataset.i][1]); });
  ask.addEventListener('submit', e => { e.preventDefault(); const q = askIn.value; askIn.value = ''; askBot(q); });
  let greeted = false;
  const chatObs = new IntersectionObserver(es => {
    if (es[0].isIntersecting && !greeted) {
      greeted = true; busy = true;
      botSay('Ciao! Sono l’assistente della Pizzeria da Mario. Chiedimi orari, prenotazioni o il menù.').then(() => { busy = false; });
      chatObs.disconnect();
    }
  }, { threshold: .4 });
  chatObs.observe(chat);

  // ---------- Prezzi preselezionano il pacchetto ----------
  const plan = $('#fplan');
  $$('[data-plan]').forEach(a => a.addEventListener('click', () => { plan.value = a.dataset.plan; }));

  // ---------- Modulo contatti ----------
  // Se config.js ha i dati di Supabase, le richieste vanno nella tabella "richieste".
  // In alternativa si può usare Formspree (attributo action del form).
  const CFG = window.AUVRYZ || {};
  const EMAIL = CFG.email || 'auvryzstudio@gmail.com';
  let sbClient = null;
  const getSupabase = () => new Promise((ok, ko) => {
    if (sbClient) return ok(sbClient);
    const make = () => { sbClient = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); ok(sbClient); };
    if (window.supabase) return make();
    const sc = document.createElement('script');
    sc.src = 'assets/vendor/supabase.js'; sc.onload = make; sc.onerror = ko;
    document.head.appendChild(sc);
  });
  const form = $('#form'), status = $('#fst');
  const setStatus = (text, cls) => { status.textContent = text; status.className = 'fst ' + (cls || ''); };
  let sending = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    let ok = true;
    form.querySelectorAll('[required]').forEach(f => {
      const bad = f.type === 'checkbox' ? !f.checked : !f.checkValidity();
      f.classList.toggle('bad', bad);
      if (bad && ok) { f.focus(); ok = false; }
    });
    if (!ok) { setStatus('Controlla i campi evidenziati: nome, attività, un’email valida e il consenso.', 'err'); return; }
    // campo trappola per i bot: se è compilato fingiamo che sia andato tutto bene
    if ($('#fweb').value) { form.reset(); setStatus('Richiesta inviata. Ti rispondiamo entro 24 ore.', 'ok'); return; }
    const v = id => $('#' + id).value.trim();
    const action = form.getAttribute('action') || '';
    const useSb = CFG.supabaseUrl && CFG.supabaseAnonKey;
    const useFs = action.includes('formspree.io/f/') && !action.includes('IL_TUO_ID');
    if (!useSb && !useFs) {
      setStatus(`Modulo non ancora collegato: scrivici a ${EMAIL}.`, 'err');
      return;
    }
    sending = true;
    setStatus('Invio in corso…');
    try {
      if (useSb) {
        const sb = await getSupabase();
        const row = {
          nome: v('fname'), attivita: v('fbiz'), email: v('fmail'),
          telefono: v('ftel') || null, citta: v('fcity') || null,
          pacchetto: $('#fplan').value, messaggio: v('fmsg') || null,
          consenso_privacy: $('#fpriv').checked
        };
        const { error } = await sb.from('richieste').insert(row);
        if (error) throw error;
        // Avviso via email al team (FormSubmit). Se non va, la richiesta resta comunque salvata.
        fetch('https://formsubmit.co/ajax/' + EMAIL, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            _subject: `Nuova richiesta dal sito: ${row.nome} (${row.attivita})`, _template: 'table', _captcha: 'false', _replyto: row.email,
            Nome: row.nome, 'Attività': row.attivita, Email: row.email, Telefono: row.telefono || '—',
            'Città': row.citta || '—', Pacchetto: row.pacchetto || '—', Messaggio: row.messaggio || '—'
          })
        }).catch(() => {});
      } else {
        const r = await fetch(action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(r.status);
      }
      form.reset();
      setStatus('Richiesta inviata. Ti rispondiamo entro 24 ore.', 'ok');
    } catch {
      setStatus(`Invio non riuscito. Scrivici a ${EMAIL} o su WhatsApp.`, 'err');
    } finally { sending = false; }
  });
  form.addEventListener('input', e => e.target.classList.remove('bad'));

  // ---------- Bottoni magnetici ----------
  if (!calm && fine) {
    $$('.mag').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .3}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  $('#yr').textContent = new Date().getFullYear();
}
