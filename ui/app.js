function boot(){
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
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

  /* The model that reads typed answers runs on this device. Nothing typed is sent anywhere. */
  let embState = 0;
  const waiting = [];
  function loadEmb(){
    if (embState || typeof makeEmbedder === 'undefined') return; embState = 1;
    const txt = !!document.querySelector('meta[name="lyf-emb"]');
    const fromTxt = () => fetch('m/emb.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { const bin = atob(t.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; });
    Promise.all([fetch('m/vocab.txt').then(r => { if (!r.ok) throw 0; return r.text(); }), txt ? fromTxt() : fetch('m/emb.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => fetch('m/emb.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { const bin = atob(t.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }))])
      .then(x => { match.use(makeEmbedder(x[0], x[1])); embState = 2; waiting.splice(0).forEach(f => f()); })
      .catch(() => { embState = -1; waiting.splice(0).forEach(f => f()); });
  }
  function whenRead(f){ if (embState === 2 || embState === -1) return f(); waiting.push(f); setTimeout(() => { const i = waiting.indexOf(f); if (i >= 0){ waiting.splice(i, 1); f(); } }, 2500); }

  function load(){ try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cur && core.N[s.cur] && Array.isArray(s.said) && Array.isArray(s.log)) return s; } catch(e){} return null; }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
  function sweep(){ try { for (let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if (k && k !== KEY && (k.indexOf('lyf-') === 0 || k.indexOf('wdyb-state-') === 0)) localStorage.removeItem(k); } } catch(e){} }

  let S = load() || core.fresh(); if (!S.hist) S.hist = []; if (!S.log) S.log = [];
  sweep();
  let shownLog = 0, fresh = 0;
  if (!S.log.length) chat.logQ(S);
  shownLog = S.log.length;

  function send(text){
    if (!text.trim()) return;
    $('say').value = ''; fitSay();
    const go = () => { const r = chat.answer(S, text); if (r === 'undo') S = chat.undo(S); if (r === 'help'){ sheetHow(); return; } if (r === 'restart'){ askClear(); return; } save(); render(true); };
    if (embState === 2 || embState === -1) go(); else { loadEmb(); $('dock').classList.add('busy'); whenRead(() => { $('dock').classList.remove('busy'); go(); }); }
  }
  function undo(){ if (!S.hist.length) return; S = chat.undo(S); save(); render(false); }
  function fix(){ S = chat.fix(S); save(); render(true); }

  /* ---------- drawing ---------- */
  function saidBlock(items, n, whole){
    const box = el('section', 'said'); box.appendChild(el('p', 'h', 'You said'));
    const ul = el('ul'); box.appendChild(ul);
    const all = whole || items.length <= 5;
    (all ? items : items.slice(-4)).forEach(x => ul.appendChild(el('li', null, typo(x))));
    if (!all) box.appendChild(btn('link', 'Show all ' + items.length, function(){ ul.textContent = ''; items.forEach(x => ul.appendChild(el('li', null, typo(x)))); this.remove(); }));
    return box;
  }
  function msg(e, i, last){
    if (e.k === 'q'){
      const n = core.N[e.id] || {flags: []}, box = el('div', 'm q' + (last ? ' now' : ''));
      let lp = -1; e.b.forEach((b, j) => { if (b.k === 'p') lp = j; });
      e.b.forEach((b, j) => {
        if (b.k === 'said'){ box.appendChild(saidBlock(b.items, n, n.flags.indexOf('terminal') >= 0 || n.flags.indexOf('gate') >= 0)); return; }
        if (b.k === 'lane'){ const s = el('section', 'said lane'); s.appendChild(el('p', 'h', 'About “' + b.what + '” you said')); const ul = el('ul'); b.items.forEach(x => ul.appendChild(el('li', null, typo(x)))); s.appendChild(ul); box.appendChild(s); return; }
        if (j === lp){ const h = el(last ? 'h2' : 'p', 'ask', typo(b.t)); if (last){ h.id = 'q'; h.tabIndex = -1; } box.appendChild(h); }
        else box.appendChild(el('p', 'lead', typo(b.t)));
      });
      if (e.chips){ const w = el('p', 'words'); w.appendChild(el('span', 'h', 'Words people use ')); w.appendChild(document.createTextNode(e.chips.join(', '))); box.appendChild(w); }
      if (e.hints && e.hints.length && last){ const d = el('div', 'hints'); const ul = el('ul'); e.hints.forEach(t => ul.appendChild(el('li', null, typo(t)))); const w = e.hl === 'reasons' ? 'reasons' : 'answers'; ul.hidden = !last || S.said.length > 0 || w !== 'reasons'; const t = btn('link', (ul.hidden ? '' : 'Hide the ') + (ul.hidden ? (w === 'reasons' ? 'Reasons' : 'Answers') : w) + ' people give', function(){ ul.hidden = !ul.hidden; this.textContent = (ul.hidden ? (w === 'reasons' ? 'Reasons' : 'Answers') : 'Hide the ' + w) + ' people give'; }); d.appendChild(t); d.appendChild(ul); box.appendChild(d); }
      if (e.pick){ const ol = el('ol', 'picks'); e.pick.forEach(t => ol.appendChild(el('li', null, typo(t)))); box.appendChild(ol); }
      if (e.src){ const s = btn('link src', 'Source'); const d = el('div', 'srcs'); d.hidden = true; e.src.forEach(x => d.appendChild(el('p', null, typo(x)))); s.onclick = () => { d.hidden = !d.hidden; s.setAttribute('aria-expanded', d.hidden ? 'false' : 'true'); }; s.setAttribute('aria-expanded', 'false'); box.appendChild(s); box.appendChild(d); }
      return box;
    }
    if (e.k === 'c'){ const box = el('div', 'm q c' + (last ? ' now' : '')); const h = el(last ? 'h2' : 'p', 'ask', typo(e.t)); if (last){ h.id = 'q'; h.tabIndex = -1; } box.appendChild(h); return box; }
    if (e.k === 'a'){
      const box = el('div', 'm a'); box.appendChild(el('p', 't', e.t));
      if (e.read){ const r = el('p', 'read'); r.appendChild(el('span', null, 'Read as ')); r.appendChild(document.createTextNode('“' + typo(e.read) + '”')); box.appendChild(r); }
      return box;
    }
    if (e.k === 'kept'){ const box = el('div', 'm kept'); box.appendChild(el('span', 'h', 'Saved ')); box.appendChild(el('span', 't', typo(e.t))); return box; }
    return el('div');
  }
  function render(moved){
    const log = $('log'), n = core.N[S.cur];
    const first = S.log.length <= 1 && !S.said.length;
    document.body.classList.toggle('first', first);
    $('hero').hidden = !first;
    drawTally();
    log.textContent = '';
    let lastA = -1, lastQi = -1; S.log.forEach((e, i) => { if (e.k === 'a') lastA = i; if (e.k === 'q' || e.k === 'c') lastQi = i; });
    const from = moved ? shownLog : S.log.length;
    S.log.forEach((e, i) => {
      const m = msg(e, i, i === lastQi);
      if (i >= from && moved){ m.classList.add('new'); if (e.k === 'q' || e.k === 'c') m.classList.add('reply'); }
      if (i === lastA && e.read && i > lastQi - 1 - 3 && i < lastQi) m.appendChild(btn('link fix', 'Not what I meant', fix));
      log.appendChild(m);
    });
    shownLog = S.log.length;
    const tail = $('tail'); tail.textContent = '';
    if (S.stack.length && !S.clar) tail.appendChild(btn('link', 'Back to the question I left', () => { chat.answer(S, 'back'); save(); render(true); }));
    const term = n.flags.indexOf('terminal') >= 0, share = n.flags.indexOf('share') >= 0;
    if (term || share){
      const st = el('div', 'stack');
      if (S.said.length && term) st.appendChild(btn('door', 'Copy my answers', function(){ copy(answersText(), this); }));
      if (!framed) st.appendChild(btn(share ? 'door hot' : 'door', 'Send this to someone', function(){ shareIt(this); }));
      if (term) st.appendChild(btn('door free', 'Clear my answers and start over', askClear));
      tail.appendChild(st);
    }
    $('b-undo').disabled = !S.hist.length;
    $('say').placeholder = term ? 'Answer in your own words' : (S.clar ? 'Type the one you mean' : 'Type your answer');
    if (moved){
      requestAnimationFrame(() => {
        const q = $('q'), r = q ? q.closest('.m') : null, d = $('dock');
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const head = $('top').offsetHeight + 14;
        let want = r ? r.getBoundingClientRect().top + window.scrollY - head - 70 : 0;
        const dockBottom = d.getBoundingClientRect().bottom + window.scrollY;
        if (dockBottom - want > vh - 12) want = dockBottom - vh + 12;
        const bottom = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({top: Math.max(0, Math.min(want, bottom)), behavior: reduce() ? 'auto' : 'smooth'});
      });
    }
  }
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* one stroke per saved line, in fives */
  function drawTally(){
    const t = $('tally'), n = S.said.length, NS = 'http://www.w3.org/2000/svg';
    t.textContent = ''; t.hidden = !n;
    t.setAttribute('aria-label', 'You have said ' + n + (n === 1 ? ' thing' : ' things') + '. Open the list.'); t.title = 'What you have said';
    for (let g = 0; g * 5 < n; g++){
      const k = Math.min(5, n - g * 5), svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 15'); svg.setAttribute('aria-hidden', 'true');
      const line = (x1, y1, x2, y2) => { const l = document.createElementNS(NS, 'line'); l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2); svg.appendChild(l); return l; };
      for (let i = 0; i < Math.min(4, k); i++) line(3.5 + i * 5, 1, 3.5 + i * 5, 14);
      if (k === 5) line(0, 12.5, 22, 2.5);
      t.appendChild(svg);
    }
  }

  /* ---------- sheets ---------- */
  let opener = null;
  function openSheet(title, build){
    opener = document.activeElement;
    $('sheet-h').textContent = title;
    const b = $('sheet-b'); b.textContent = ''; build(b);
    $('sheet').hidden = false; $('sheet').scrollTop = 0;
    ['top', 'main', 'dock'].forEach(id => { $(id).inert = true; $(id).setAttribute('aria-hidden', 'true'); });
    $('sheet-x').focus();
  }
  function closeSheet(){
    if ($('sheet').hidden) return;
    $('sheet').hidden = true;
    ['top', 'main', 'dock'].forEach(id => { $(id).inert = false; $(id).removeAttribute('aria-hidden'); });
    if (opener && document.contains(opener)) opener.focus();
  }
  function sheetObject(){
    openSheet('Objections', b => {
      b.appendChild(el('p', null, 'You can type any of these as your answer. Or pick one here. You will be asked about it, then brought back to the question you left.'));
      const q = el('input', 'field'); q.type = 'search'; q.placeholder = 'Search'; q.autocomplete = 'off'; q.setAttribute('aria-label', 'Search the objections'); b.appendChild(q);
      const list = el('div'); b.appendChild(list);
      const draw = () => {
        const w = q.value.trim().toLowerCase(); let cat = null, k = 0; list.textContent = '';
        META.objections.forEach(o => {
          const c = o.cat || '';
          if (o.to === 'OWN1' || (HIDECAT[c] && !S.vars[HIDECAT[c]])) return;
          if (w && (o.t + ' ' + c).toLowerCase().indexOf(w) < 0) return;
          if (c !== cat){ cat = c; if (c) list.appendChild(el('h3', 'cat', c)); }
          list.appendChild(btn('row', typo(o.t), () => { closeSheet(); S.clar = null; chat.object(S, o.to, o.t, null); save(); render(true); })); k++;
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
    openSheet('You said', b => {
      if (!S.said.length){ b.appendChild(el('p', null, 'Nothing yet. A line lands here each time one of your answers says something.')); return; }
      b.appendChild(el('p', null, S.said.length === 1 ? 'One line so far, in your own words.' : S.said.length + ' lines so far. Each one is your own answer.'));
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
      b.appendChild(el('p', null, 'A small language model reads what you type, on this device, and picks the question that follows from your answer. Under each answer it shows how it read you. If it read you wrong, tap “Not what I meant” and it asks which one you meant.'));
      b.appendChild(el('p', null, 'Type “back” to undo an answer. Type “what do you mean” to see the answers people usually give. Type an objection at any point and it will be asked about.'));
      b.appendChild(el('p', null, 'Nothing you type leaves this device. Your answers stay in this browser until you clear them.'));
      const st = el('div', 'stack'); st.appendChild(btn('door', 'See the objections', () => { closeSheet(); sheetObject(); })); b.appendChild(st);
    });
  }
  function restart(){ S = core.fresh(); S.log = []; chat.logQ(S); shownLog = 0; save(); render(true); }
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
  function fitSay(){ say.style.height = 'auto'; say.style.height = Math.min(say.scrollHeight + 2, 180) + 'px'; $('dock').classList.toggle('typed', !!say.value.trim()); }
  say.addEventListener('input', () => { fitSay(); loadEmb(); });
  say.addEventListener('focus', loadEmb);
  say.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); send(say.value); } });
  $('dock').addEventListener('submit', e => { e.preventDefault(); send(say.value); say.focus(); });
  $('b-undo').onclick = undo;
  $('tally').onclick = sheetSaid;
  $('b-object').onclick = sheetObject;
  $('b-sources').onclick = sheetSources;
  $('b-how').onclick = sheetHow;
  $('b-clear').onclick = askClear;
  $('sheet-x').onclick = closeSheet;
  if (!framed && window.history && history.pushState){
    try { history.replaceState({lyf: 'base'}, ''); history.pushState({lyf: 'q'}, ''); } catch(e){}
    window.addEventListener('popstate', () => {
      const sh = $('sheet');
      if (sh && !sh.hidden){ closeSheet(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} return; }
      if (S.hist.length){ undo(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} }
    });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  (function themeSwitch(){
    const b = document.getElementById('theme'), root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
    if (!b) return;
    function paint(){ const light = root.getAttribute('data-theme') === 'light'; b.setAttribute('aria-checked', light ? 'true' : 'false'); if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000'); }
    b.addEventListener('click', function(){ const light = root.getAttribute('data-theme') !== 'light'; if (light) root.setAttribute('data-theme','light'); else root.removeAttribute('data-theme'); try { localStorage.setItem('theme-lyf', light ? 'light' : 'dark'); } catch(e){} paint(); });
    paint();
  })();
  chat.heal(S); render(false);
  if (window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches) say.focus({preventScroll: true});
  if (S.log.length > 1) loadEmb(); else setTimeout(loadEmb, 1200);
}
if (TREE) boot();
else fetch('tree.json').then(r => r.json()).then(t => { TREE = t; boot(); }).catch(() => {
  const p = document.createElement('p'); p.className = 'lead'; p.textContent = 'The questions did not load. Load the page again.';
  document.getElementById('log').appendChild(p);
});
