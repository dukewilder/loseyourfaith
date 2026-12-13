function boot(){
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const NS = 'http://www.w3.org/2000/svg';
  const icon = (d, vb) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb || '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); d.split('|').forEach(x => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', x); s.appendChild(p); }); return s; };
  /* straight quotes in the text become curly on screen */
  const typo = s => String(s)
    .replace(/(^|[\s(\[{])"/g, '$1“').replace(/"/g, '”')
    .replace(/(^|[\s(\[{“])'/g, '$1‘').replace(/'/g, '’');
  const NAME = 'Lose Your Faith';
  const KEY = 'lyf-' + META.stats.version;
  const core = makeCore(TREE, META);
  const match = makeMatch(TREE, META);
  const HIDECAT = {'About the Bible': 'xn'};
  const chat = makeChat(core, match, HIDECAT);
  let framed = true; try { framed = window.self !== window.top; } catch(e){}
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The model that reads typed answers runs on this device. Nothing typed is sent anywhere. */
  let embState = 0;
  const waiting = [];
  const b64 = t => { const bin = atob(t.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  function loadEmb(){
    if (embState || typeof makeEmbedder === 'undefined') return; embState = 1;
    const txt = !!document.querySelector('meta[name="lyf-emb"]');
    const fromTxt = () => fetch('m/emb.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(b64);
    Promise.all([fetch('m/vocab.txt').then(r => { if (!r.ok) throw 0; return r.text(); }), txt ? fromTxt() : fetch('m/emb.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(fromTxt)])
      .then(x => { match.use(makeEmbedder(x[0], x[1])); embState = 2; waiting.splice(0).forEach(f => f()); })
      .catch(() => { embState = -1; waiting.splice(0).forEach(f => f()); });
  }
  function whenRead(f){ if (embState === 2 || embState === -1) return f(); waiting.push(f); setTimeout(() => { const i = waiting.indexOf(f); if (i >= 0){ waiting.splice(i, 1); f(); } }, 2500); }

  function load(){ try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cur && core.N[s.cur] && Array.isArray(s.said) && Array.isArray(s.log)) return s; } catch(e){} return null; }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
  function sweep(){ try { for (let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if (k && k !== KEY && (k.indexOf('lyf-') === 0 || k.indexOf('wdyb-state-') === 0)) localStorage.removeItem(k); } } catch(e){} }

  let S = load() || core.fresh(); if (!S.hist) S.hist = []; if (!S.log) S.log = [];
  sweep();
  if (!S.log.length) chat.logQ(S);
  let shownLog = S.log.length, shownSaid = S.said.length;

  /* ---------- the local model reader (optional; the page works without it) ---------- */
  const READER = ((document.querySelector('meta[name="lyf-reader"]') || {}).content || '').replace(/\/$/, '');
  const reader = {ok: false};
  const timed = (url, opt, ms) => { const c = typeof AbortController !== 'undefined' ? new AbortController() : null; const t = setTimeout(() => c && c.abort(), ms); return fetch(url, Object.assign({}, opt, c ? {signal: c.signal} : {})).finally(() => clearTimeout(t)); };
  function checkReader(){
    if (!READER || framed) return;
    timed(READER + '/health', {mode: 'cors'}, 5000).then(r => r.ok ? r.json() : null).then(j => { if (j && j.ok){ reader.ok = true; reader.v = Number(j.api) || 1; reader.always = !!j.always; } }).catch(() => {});
  }
  function turnModel(body){
    return timed(READER + '/turn', {method: 'POST', mode: 'cors', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}, 20000)
      .then(r => { if (!r.ok) throw 0; return r.json(); });
  }
  function readModel(body){
    return timed(READER + '/read', {method: 'POST', mode: 'cors', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}, 15000)
      .then(r => { if (!r.ok) throw 0; return r.json(); });
  }
  function unsure(T, r){
    if (r === 'clarify' || r === 'object' || r === 'own') return true;
    if (r !== 'take') return false;
    const n = core.N[S.cur], a = [...T.log].reverse().find(e => e.k === 'a' && e.how !== 'carry');
    if (a && a.how === 'picked') return false;  /* chosen from the readings offered: the reader's own choice, not a guess */
    const e = a && n.opts.find(o => o.e && core.fill(S, o.t).replace(/[.!?]+$/, '') === a.read);
    /* a catch-all the reply names in so many words ("that's between me and God") is the reader's answer, not a guess */
    if (e){ const said = ' ' + String(a.t).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' '; if ([e.also, e.only].filter(Boolean).join(',').split(',').map(x => x.trim().toLowerCase()).some(x => x.split(' ').length >= 2 && said.indexOf(' ' + x + ' ') >= 0)) return false; }
    return !!(a && (a.read === 'Something else' || e));
  }
  function named(T, r){ return r === 'clarify' && !!T.clar && (T.clar.named || T.clar.noread); }
  /* while the model reads: the reply shows at once, with the typing dots under it */
  function thinking(text){
    const old = $('log').querySelectorAll('.m.pend'); old.forEach(x => x.remove());
    if (text == null) return;
    const a = el('div', 'm a new pend'); a.appendChild(el('p', 't', text)); $('log').appendChild(a);
    const d = el('div', 'm typing pend'); d.setAttribute('aria-hidden', 'true'); d.appendChild(el('i')); d.appendChild(el('i')); d.appendChild(el('i')); $('log').appendChild(d);
    toLatest(true);
  }

  /* ---------- sending ---------- */
  let pending = null;
  function flush(){ if (!pending) return; clearTimeout(pending.t); pending.go(); }
  function send(text){
    if (!String(text).trim()) return;
    flush(); closeMenu();
    say.value = ''; fitSay();
    const finish = (next, r, waited) => {
      thinking(null); S = next;
      if (r === 'undo'){ S = chat.undo(S); save(); render(false); return; }
      if (r === 'help'){ sheetHow(); return; }
      if (r === 'restart'){ askClear(); return; }
      if (r === 'empty') return;
      save(); render(true, waited);
    };
    const go = () => {
      /* the reply to one of the model's own questions goes back to the model */
      if (S.own){
        const sp = chat.ownSpecial(S, text);
        if (sp === 'undo'){ S = chat.undo(S); save(); render(false); return; }
        if (sp === 'help'){ sheetHow(); return; }
        if (sp === 'restart'){ askClear(); return; }
        if (!reader.ok || reader.v < 4 || chat.ownFull(S)) return finish(S, chat.ownBack(S, text), false);
        thinking(text);
        return turnModel({own: {q: S.own.q, main: S.own.main, earlier: S.own.earlier, answers: reader.v >= 5 ? S.own.answers : undefined}, reply: text})
          .then(res => {
            if (res.ask) return finish(S, chat.improv(S, text, res.ask, res.quote), true);
            /* the talk came to one of the main question's answers */
            const k = reader.v >= 5 && /^\d+$/.test(String(res.go || '')) ? Number(res.go) : 0;
            const r = k ? chat.ownResolve(S, text, k) : null;
            return finish(S, r != null ? r : chat.ownBack(S, text), true);
          })
          .catch(() => finish(S, chat.ownBack(S, text), true));
      }
      /* the matcher answers first, on a copy; the model is asked only when the matcher is unsure */
      const trial = JSON.parse(JSON.stringify(S)), r0 = chat.answer(trial, text);
      const guess = unsure(trial, r0) && !named(trial, r0) && !((r0 === 'object' || r0 === 'own') && trial.objSure), n = core.N[S.cur] || {};
      /* a guess is never acted on: without a reading from the model, the reader is asked which they meant */
      const fallback = waited => { if (guess && r0 !== 'clarify' && !((r0 === 'object' || r0 === 'own') && trial.objSure) && !n.input && !n.chips && !n.pick) return finish(S, chat.asking(S, text), waited); delete trial.objSure; finish(trial, r0, waited); };
      /* with the trained questioner, every reply that says something is read by the model; the matcher's reading stands only if the model can't answer */
      const always = reader.ok && reader.v >= 4 && reader.always && chat.readable(S) && !S.clar && !chat.plainReply(S, text);
      if (!guess && !always) return finish(trial, r0);
      if (!reader.ok || !chat.readable(S)) return fallback(false);
      const ctx = chat.context(S, text);
      thinking(text);
      if (reader.v >= 4) return turnModel({q: ctx.q, answers: ctx.answers.map(x => x.f || x.t), objections: ctx.objs.map(x => x.f || x.t), reply: text})
        .then(res => {
          if (res.ask && chat.againTwice(S, res.ask)) return finish(S, chat.asking(S, text), true);
          if (res.ask){ const k = chat.askRoute(S, trial, r0, text);
            if (k === 'obj'){ delete trial.objSure; return finish(trial, r0, true); }
            /* answered from the list: a written detour already walked is not walked again; the reader is asked which they meant */
            if (k === 'list') return (r0 === 'object' && S.seen[trial.cur]) ? finish(S, chat.asking(S, text), true) : fallback(true);
            return finish(S, chat.improv(S, text, res.ask, res.quote), true); }
          const m = /^(o?)(\d+)$/.exec(String(res.go || '')); if (!m) return fallback(true);
          const pick = m[1] ? ctx.answers.length + Number(m[2]) : Number(m[2]);
          const r = chat.applyRead(S, text, ctx, {pick, maybe: [], gist: ''}); if (r == null) fallback(true); else finish(S, r, true);
        })
        .catch(() => fallback(true));
      readModel({q: ctx.q, answers: ctx.answers.map(x => reader.v >= 3 ? {t: x.t, like: x.like} : x.t), objections: ctx.objs.map(x => reader.v >= 3 ? {t: x.t, like: x.like} : x.t), reply: text, prev: ctx.prev})
        .then(res => { const r = chat.applyRead(S, text, ctx, res); if (r == null) fallback(true); else finish(S, r, true); })
        .catch(() => fallback(true));
    };
    if (embState === 2 || embState === -1) go(); else { loadEmb(); $('dock').classList.add('busy'); whenRead(() => { $('dock').classList.remove('busy'); go(); }); }
  }
  function undo(){ flush(); if (!S.hist.length) return; S = chat.undo(S); shownLog = Math.min(shownLog, S.log.length); save(); render(false); }

  /* ---------- drawing ---------- */
  function words(p, txt, from){
    const parts = typo(txt).split(/(\s+)/); let k = from;
    parts.forEach(w => { if (/^\s+$/.test(w) || !w){ p.appendChild(document.createTextNode(w)); return; } const s = el('span', 'w', w); s.style.setProperty('--i', k++); p.appendChild(s); });
    return k;
  }
  function saidBlock(items, whole, title){
    const box = el('section', 'said'); box.appendChild(el('p', 'h', title || 'You said'));
    const ul = el('ul'); box.appendChild(ul);
    const all = whole || items.length <= 5;
    (all ? items : items.slice(-4)).forEach(x => ul.appendChild(el('li', null, typo(x))));
    if (!all) box.appendChild(btn('link', 'Show all ' + items.length, function(){ ul.textContent = ''; items.forEach(x => ul.appendChild(el('li', null, typo(x)))); this.remove(); }));
    return box;
  }
  const chev = () => { const s = icon('M6 9l6 6 6-6'); s.setAttribute('class', 'chev'); return s; };
  function toggle(label, open, build){
    const b = btn('link'), lab = el('span', null, label(open)); b.appendChild(lab); b.appendChild(chev());
    const box = build(); box.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.onclick = () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', box.hidden ? 'false' : 'true'); lab.textContent = label(!box.hidden); };
    return [b, box];
  }
  function msg(e, last, stream){
    if ((e.k === 'q' && e.hidden) || (e.k === 'a' && e.how === 'carry')) return el('div');
    if (e.k === 'q' || e.k === 'c'){
      const n = core.N[e.id] || core.N[S.cur] || {flags: []}, box = el('div', 'm q' + (e.k === 'c' ? ' c' : '') + (last ? ' now' : ''));
      let k = 0;
      const para = (cls, txt, ask) => {
        const p = el(ask && last ? 'h2' : 'p', cls);
        if (stream) k = words(p, txt, k); else p.textContent = typo(txt);
        if (ask && last){ p.id = 'q'; p.tabIndex = -1; }
        box.appendChild(p);
      };
      const chips = e.k === 'c' && last && S.clar && e.o && e.o.length > 1;
      if (e.k === 'c') para('ask', chips ? 'Do you mean one of these?' : e.t, true);
      else {
        let lp = -1; e.b.forEach((b, j) => { if (b.k === 'p') lp = j; });
        e.b.forEach((b, j) => {
          if (b.k === 'said'){ box.appendChild(saidBlock(b.items, n.flags.indexOf('terminal') >= 0 || n.flags.indexOf('gate') >= 0)); return; }
          if (b.k === 'lane'){ box.appendChild(saidBlock(b.items, true, 'About “' + b.what + '” you said')); return; }
          para(j === lp ? 'ask' : 'lead', b.t, j === lp);
        });
      }
      box.style.setProperty('--after', (stream ? Math.min(k * 16 + 120, 900) : 0) + 'ms');
      if (e.chips){ const w = el('p', 'words'); w.appendChild(el('span', 'h', 'Words people use: ')); w.appendChild(document.createTextNode(e.chips.join(', '))); box.appendChild(w); }
      if (e.hints && e.hints.length && last){
        const w = e.hl === 'reasons' ? 'reasons' : 'answers';
        const open = S.said.length === 0 && w === 'reasons';
        const t = toggle(o => (o ? 'Hide the ' + w : (w === 'reasons' ? 'Reasons' : 'Answers') + ' people give'), open, () => { const d = el('div', 'hints'), ul = el('ul'); e.hints.forEach(x => ul.appendChild(el('li', null, typo(x)))); d.appendChild(ul); return d; });
        const d = el('div', 'hints'); d.appendChild(t[0]); d.appendChild(t[1]); box.appendChild(d);
      }
      if (e.pick){ const ol = el('ol', 'picks'); e.pick.forEach(t => ol.appendChild(el('li', null, typo(t)))); box.appendChild(ol); }
      if (e.src){ const t = toggle(o => o ? 'Hide the source' : 'Source', false, () => { const d = el('div', 'srcs'); e.src.forEach(x => d.appendChild(el('p', null, typo(x)))); return d; }); t[0].classList.add('srcbtn'); box.appendChild(t[0]); box.appendChild(t[1]); }
      if (e.k === 'c' && last && S.clar && e.o && e.o.length){
        if (!chips && e.o.length === 1){ const r1 = el('div', 'replies'); r1.appendChild(btn('reply', 'Yes', () => send('yes'))); r1.appendChild(btn('reply', 'No', () => send('no'))); box.appendChild(r1); return box; }
        const r = el('div', 'replies');
        e.o.forEach(t => r.appendChild(btn('reply', typo(t), () => send(t))));
        box.appendChild(r);
      }
      return box;
    }
    if (e.k === 'a'){ const box = el('div', 'm a'); box.appendChild(el('p', 't', e.t)); return box; }
    if (e.k === 'kept'){
      const box = el('div', 'm kept'), h = el('p', 'h', 'In your own words');
      box.appendChild(h); box.appendChild(el('span', 't', typo(e.t)));
      box.onclick = sheetSaid; box.title = 'See everything you have said';
      return box;
    }
    return el('div');
  }
  function render(moved, waited){
    const log = $('log'), n = core.N[S.cur];
    const first = S.log.length <= 1 && !S.said.length;
    document.body.classList.toggle('first', first);
    $('hero').hidden = !first;
    log.textContent = '';
    let lastQi = -1; S.log.forEach((e, i) => { if (e.k === 'q' || e.k === 'c') lastQi = i; });
    const from = moved ? shownLog : S.log.length;
    let firstA = -1; for (let i = from; i < S.log.length; i++) if (S.log[i].k === 'a'){ firstA = i; break; }
    const slow = moved && !reduce() && firstA >= 0 && !waited;
    const held = [];
    S.log.forEach((e, i) => {
      const fresh = moved && i >= from;
      const isReply = fresh && i > firstA && firstA >= 0;
      const m = msg(e, i === lastQi, fresh && (e.k === 'q' || e.k === 'c') && !reduce());
      if (fresh){ m.classList.add('new'); if (e.k === 'q' || e.k === 'c') m.classList.add('stream'); }
      if (slow && isReply){ m.classList.add('held'); held.push(m); }
      log.appendChild(m);
    });
    shownLog = S.log.length;
    drawTail(n);
    drawTally(); drawLedger();
    $('b-undo').disabled = !S.hist.length;
    const term = n.flags.indexOf('terminal') >= 0;
    say.placeholder = term ? 'Answer in your own words' : (S.clar ? 'Tap one, or type it' : 'Type your answer');
    if (held.length){
      const dots = el('div', 'm typing'); dots.setAttribute('aria-hidden', 'true'); dots.appendChild(el('i')); dots.appendChild(el('i')); dots.appendChild(el('i'));
      held[0].parentNode.insertBefore(dots, held[0]);
      $('tail').classList.add('held');
      const q = held.find(m => m.classList.contains('q')), len = q ? q.textContent.length : 40;
      const go = () => { pending = null; dots.remove(); held.forEach(m => m.classList.remove('held')); $('tail').classList.remove('held'); toLatest(true); };
      pending = {go, t: setTimeout(go, Math.min(820, 380 + len * 3))};
      toLatest(true);
    } else if (moved) toLatest(true);
  }
  function drawTail(n){
    const tail = $('tail'); tail.textContent = '';
    if (S.stack.length && !S.clar){ const b = btn('pill', null, () => send('back')); b.appendChild(icon('M9.5 14.5 4.5 9.5l5-5|M4.5 9.5h9.75a5.25 5.25 0 0 1 0 10.5H11')); b.appendChild(document.createTextNode('Back to the question I left')); tail.appendChild(b); }
    const term = n.flags.indexOf('terminal') >= 0, share = n.flags.indexOf('share') >= 0;
    if (term || share){
      const st = el('div', 'stack');
      if (S.said.length && term) st.appendChild(btn('door', 'Copy my answers', function(){ copy(answersText(), this); }));
      if (!framed) st.appendChild(btn(share ? 'door hot' : 'door', 'Send this to someone', function(){ shareIt(this); }));
      if (term) st.appendChild(btn('door free', 'Clear my answers and start over', askClear));
      tail.appendChild(st);
    }
  }
  /* keep the newest message in view, above the answer box */
  function toLatest(smooth){
    requestAnimationFrame(() => {
      const ms = $('log').querySelectorAll('.m:not(.held)'); const last = ms[ms.length - 1];
      const dock = $('dock').getBoundingClientRect(), head = $('top').offsetHeight;
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      let want = document.documentElement.scrollHeight - vh;
      const now = $('log').querySelector('.m.now');
      if (now){ const top = now.getBoundingClientRect().top + window.scrollY - head - 16; const room = vh - head - (dock.height || 0) - 16; if (now.offsetHeight > room) want = Math.min(want, top); }
      window.scrollTo({top: Math.max(0, want), behavior: smooth && !reduce() ? 'smooth' : 'auto'});
      void last;
    });
  }

  /* one stroke per saved line, in fives */
  function tallyGlyph(k){
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 24 15'); svg.setAttribute('aria-hidden', 'true');
    const line = (x1, y1, x2, y2) => { const l = document.createElementNS(NS, 'line'); l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2); svg.appendChild(l); return l; };
    for (let i = 0; i < Math.min(4, k); i++) line(3.5 + i * 5, 1, 3.5 + i * 5, 14);
    if (k === 5) line(0, 12.5, 22, 2.5);
    return svg;
  }
  function drawTally(){
    const t = $('tally'), n = S.said.length, grew = n > shownSaid;
    t.textContent = ''; t.hidden = !n;
    t.setAttribute('aria-label', 'You have said ' + n + (n === 1 ? ' thing' : ' things') + ' in your own words. See them.'); t.title = 'Your own words';
    const groups = Math.ceil(n / 5);
    if (n > 15){ t.appendChild(tallyGlyph(5)); const num = el('span', 'num', String(n)); if (grew) num.classList.add('bump'); t.appendChild(num); }
    else for (let g = 0; g < groups; g++){
      const k = Math.min(5, n - g * 5), svg = tallyGlyph(k);
      if (grew && g === groups - 1){ const ls = svg.querySelectorAll('line'); if (ls.length) ls[ls.length - 1].setAttribute('class', 'new'); }
      t.appendChild(svg);
    }
    $('said-n').textContent = n ? String(n) : '';
  }
  function drawLedger(){
    const ol = $('ledger-l'), n = S.said.length;
    ol.textContent = '';
    S.said.forEach((x, i) => { const li = el('li', i >= shownSaid ? 'new' : null, typo(x)); ol.appendChild(li); });
    document.querySelector('#ledger .empty').hidden = n > 0;
    if (n > shownSaid){ const l = ol.lastChild; if (l && l.scrollIntoView) setTimeout(() => { try { l.scrollIntoView({block: 'nearest', behavior: reduce() ? 'auto' : 'smooth'}); } catch(e){} }, 400); }
    shownSaid = n;
  }

  /* ---------- the menu ---------- */
  function openMenu(){ $('menu').hidden = false; $('b-menu').setAttribute('aria-expanded', 'true'); const f = $('menu').querySelector('.mi'); if (f) f.focus({preventScroll: true}); }
  function closeMenu(focus){ if ($('menu').hidden) return; $('menu').hidden = true; $('b-menu').setAttribute('aria-expanded', 'false'); if (focus) $('b-menu').focus(); }
  $('b-menu').onclick = e => { e.stopPropagation(); if ($('menu').hidden) openMenu(); else closeMenu(); };
  document.addEventListener('click', e => { if (!$('menu').hidden && !$('menu').contains(e.target) && e.target !== $('b-menu')) closeMenu(); });
  $('menu').addEventListener('keydown', e => {
    const items = [...$('menu').querySelectorAll('.mi')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown'){ e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp'){ e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });
  const fromMenu = f => () => { closeMenu(); f(); };

  /* ---------- sheets ---------- */
  let opener = null;
  function openSheet(title, build){
    opener = document.activeElement;
    $('sheet-h').textContent = title;
    const b = $('sheet-b'); b.textContent = ''; build(b);
    $('sheet').hidden = false; $('scrim').hidden = false; $('sheet').scrollTop = 0;
    ['top', 'frame'].forEach(id => { $(id).inert = true; $(id).setAttribute('aria-hidden', 'true'); });
    document.documentElement.style.overflow = 'hidden';
    $('sheet-x').focus();
  }
  function closeSheet(){
    if ($('sheet').hidden) return;
    $('sheet').hidden = true; $('scrim').hidden = true;
    ['top', 'frame'].forEach(id => { $(id).inert = false; $(id).removeAttribute('aria-hidden'); });
    document.documentElement.style.overflow = '';
    if (opener && document.contains(opener) && opener.offsetParent !== null) opener.focus(); else if (matchMedia('(hover:hover) and (pointer:fine)').matches) say.focus({preventScroll: true});
  }
  function sheetObject(){
    openSheet('Objections', b => {
      b.appendChild(el('p', null, 'You can type any of these as your answer, at any point. Or pick one here. It is asked about, then you are brought back to the question you left.'));
      const q = el('input', 'field'); q.type = 'search'; q.placeholder = 'Search'; q.autocomplete = 'off'; q.setAttribute('aria-label', 'Search the objections'); b.appendChild(q);
      const list = el('div'); b.appendChild(list);
      const draw = () => {
        const w = q.value.trim().toLowerCase(); let cat = null, k = 0; list.textContent = '';
        META.objections.forEach(o => {
          const c = o.cat || '';
          if (o.to === 'OWN1' || (HIDECAT[c] && !S.vars[HIDECAT[c]])) return;
          if (w && (o.t + ' ' + c).toLowerCase().indexOf(w) < 0) return;
          if (c !== cat){ cat = c; if (c) list.appendChild(el('h3', 'cat', c)); }
          list.appendChild(btn('row', typo(o.t), () => { closeSheet(); flush(); S.clar = null; chat.object(S, o.to, o.t, null); save(); render(true); })); k++;
        });
        if (!k) list.appendChild(el('p', null, 'Nothing matches. Try one word, or type your objection as your answer.'));
      };
      q.oninput = draw; draw();
    });
  }
  function answersText(){
    const u = framed ? 'loseyourfaith.com' : location.host || 'loseyourfaith.com';
    return NAME + '. My own answers.\n\n' + S.said.map(x => typo(x)).join('\n') + '\n\nCan you answer honestly and keep your faith? ' + u;
  }
  function sheetSaid(){
    openSheet('Your own words', b => {
      if (!S.said.length){ b.appendChild(el('p', null, 'Nothing yet. Each time an answer of yours says something, it lands here in your words.')); return; }
      b.appendChild(el('p', null, S.said.length === 1 ? 'One line so far. It is your own answer.' : S.said.length + ' lines so far. Each one is your own answer.'));
      const box = el('section', 'said'), ul = el('ul'); S.said.forEach(x => ul.appendChild(el('li', null, typo(x)))); box.appendChild(ul); b.appendChild(box);
      const st = el('div', 'stack'); st.appendChild(btn('door', 'Copy my answers', function(){ copy(answersText(), this); })); b.appendChild(st);
    });
  }
  function sheetSources(){
    openSheet('Sources', b => {
      b.appendChild(el('p', null, 'Where a question states a fact, the fact comes from here. Questions about your own answers need no source.'));
      const by = {};
      TREE.forEach(n => (n.src || []).forEach(s => { const g = by[s.s] || (by[s.s] = {}); (g[s.t] || (g[s.t] = [])).push(n.id); }));
      [['checked', 'Checked against the source'], ['verse', 'Scripture'], ['memory', 'Still to confirm']].forEach(k => {
        const rows = Object.keys(by[k[0]] || {}).sort(); if (!rows.length) return;
        b.appendChild(el('h3', 'cat', k[1]));
        rows.forEach(x => b.appendChild(el('p', 'src', typo(x))));
      });
    });
  }
  function sheetHow(){
    openSheet('How it reads you', b => {
      b.appendChild(el('p', null, 'Every question here was written and checked by hand. Nothing is made up as you go.'));
      b.appendChild(el('p', null, 'A small language model reads what you type, on this device, and picks the question that follows from your answer. When an answer could go two ways, it asks which you meant, and you can tap one. If it ever takes you wrong, tap Undo and put it another way.'));
      b.appendChild(el('p', null, 'Type “back” to undo an answer. Type “what do you mean” to see the answers people usually give. Type an objection at any point and it will be asked about.'));
      b.appendChild(el('p', null, reader.ok ? 'When an answer is hard to read, a language model on our own server reads it. Nothing is stored there, and your answers stay in this browser until you clear them.' : 'Nothing you type leaves this device. Your answers stay in this browser until you clear them.'));
      const st = el('div', 'stack'); st.appendChild(btn('door', 'See the objections', () => { closeSheet(); sheetObject(); })); b.appendChild(st);
    });
  }
  function restart(){ pending = null; S = core.fresh(); S.log = []; chat.logQ(S); shownLog = 0; shownSaid = 0; save(); render(true); window.scrollTo(0, 0); }
  function askClear(){
    openSheet('Clear my answers', b => {
      b.appendChild(el('p', null, 'This wipes every answer from this browser and goes back to the first question. It can’t be undone.'));
      const st = el('div', 'stack');
      st.appendChild(btn('door hot', 'Clear them', () => { closeSheet(); restart(); }));
      st.appendChild(btn('door', 'Keep them', closeSheet));
      b.appendChild(st);
    });
  }
  function copy(txt, b){
    const was = b.textContent, ok = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = was; }, 1600); };
    const manual = () => {
      const ta = el('textarea', 'field'); ta.value = txt; ta.readOnly = true; ta.setAttribute('aria-label', 'Your answers, ready to copy');
      b.parentNode.insertBefore(ta, b); ta.focus(); ta.select();
      try { if (document.execCommand('copy')){ ta.remove(); ok(); } } catch(e){}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, manual); else manual();
  }
  function shareIt(b){
    const url = location.href.split('#')[0].split('?')[0];
    if (navigator.share){ navigator.share({title: NAME, text: 'Can you answer every question honestly and finish with your faith intact?', url: url}).catch(() => {}); return; }
    copy(url, b);
  }

  /* ---------- the answer box ---------- */
  const say = $('say');
  function fitSay(){ say.style.height = 'auto'; say.style.height = Math.min(say.scrollHeight, 152) + 'px'; $('dock').classList.toggle('typed', !!say.value.trim()); }
  say.addEventListener('input', () => { fitSay(); loadEmb(); });
  say.addEventListener('focus', loadEmb);
  say.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); send(say.value); } });
  $('dock').addEventListener('submit', e => { e.preventDefault(); send(say.value); });
  /* tapping Send keeps the keyboard up, the way a messaging app does */
  $('send').addEventListener('mousedown', e => e.preventDefault());
  $('send').addEventListener('touchend', e => { if (say.value.trim()){ e.preventDefault(); send(say.value); } });
  $('b-undo').onclick = undo;
  $('tally').onclick = sheetSaid;
  $('b-said').onclick = fromMenu(sheetSaid);
  $('b-object').onclick = fromMenu(sheetObject);
  $('b-sources').onclick = fromMenu(sheetSources);
  $('b-how').onclick = fromMenu(sheetHow);
  $('b-clear').onclick = fromMenu(askClear);
  $('sheet-x').onclick = closeSheet;
  $('scrim').onclick = closeSheet;
  $('jump').onclick = () => toLatest(true);
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      document.body.classList.toggle('scrolled', window.scrollY > 4);
      const gap = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      $('jump').hidden = gap < 260 || document.body.classList.contains('first');
    });
  }, {passive: true});
  if (!framed && window.history && history.pushState){
    try { history.replaceState({lyf: 'base'}, ''); history.pushState({lyf: 'q'}, ''); } catch(e){}
    window.addEventListener('popstate', () => {
      const sh = $('sheet');
      if (sh && !sh.hidden){ closeSheet(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} return; }
      if (!$('menu').hidden){ closeMenu(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} return; }
      if (S.hist.length){ undo(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} }
    });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape'){ if (!$('menu').hidden) closeMenu(true); else closeSheet(); } });
  (function themeSwitch(){
    const b = $('theme'), root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
    function paint(){ const light = root.getAttribute('data-theme') === 'light'; b.setAttribute('aria-checked', light ? 'true' : 'false'); if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000'); }
    b.addEventListener('click', function(){ const light = root.getAttribute('data-theme') !== 'light'; if (light) root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme'); try { localStorage.setItem('theme-lyf', light ? 'light' : 'dark'); } catch(e){} paint(); });
    paint();
  })();
  chat.heal(S);
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch(e){}
  if (S.log.length <= 1 && !S.said.length){ shownLog = 0; render(true); }
  else { render(false); toLatest(false); window.addEventListener('load', () => toLatest(false)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => toLatest(false)); }
  if (window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches) say.focus({preventScroll: true});
  if (S.log.length > 1) loadEmb(); else setTimeout(loadEmb, 1200);
  checkReader();
}
if (TREE) boot();
else fetch('tree.json').then(r => r.json()).then(t => { TREE = t; boot(); }).catch(() => {
  const p = document.createElement('p'); p.className = 'lead'; p.textContent = 'The questions did not load. Load the page again.';
  document.getElementById('log').appendChild(p);
});
