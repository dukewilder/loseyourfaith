function boot(){
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  /* straight quotes in the text become curly on screen */
  const typo = s => String(s)
    .replace(/(^|[\s(\[{])"/g, '$1“').replace(/"/g, '”')
    .replace(/(^|[\s(\[{“])'/g, '$1‘').replace(/'/g, '’');
  const DEV = false;
  const NAME = 'Lose Your Faith';
  const KEY = 'lyf-' + META.stats.version;
  const core = makeCore(TREE, META);
  let framed = true; try { framed = window.self !== window.top; } catch(e){}

  function load(){ try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cur && core.N[s.cur] && Array.isArray(s.said)) return s; } catch(e){} return null; }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
  function sweep(){ try { for (let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if (k && k !== KEY && (k.indexOf('lyf-') === 0 || k.indexOf('wdyb-state-') === 0)) localStorage.removeItem(k); } } catch(e){} }

  let S = load() || core.fresh(); if (!S.hist) S.hist = [];
  let shown = S.said.length;
  sweep();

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
    if (n > shown){ const ls = t.querySelectorAll('line'); if (ls.length) ls[ls.length - 1].setAttribute('class', 'new'); }
    shown = n;
  }

  function saidBlock(items, n){
    const box = el('section', 'said'); box.appendChild(el('p', 'h', 'You said'));
    const ul = el('ul'); box.appendChild(ul);
    const whole = n.flags.indexOf('gate') >= 0 || n.flags.indexOf('terminal') >= 0 || items.length <= 5;
    (whole ? items : items.slice(-4)).forEach(x => ul.appendChild(el('li', null, typo(x))));
    if (!whole) box.appendChild(btn('link', 'Show all ' + items.length, function(){ ul.textContent = ''; items.forEach(x => ul.appendChild(el('li', null, typo(x)))); this.remove(); }));
    return box;
  }

  function render(moved){
    const n = core.N[S.cur], first = S.cur === 'T0', scr = $('screen');
    document.body.classList.toggle('first', first);
    $('hero').hidden = !first;
    drawTally();
    scr.textContent = '';
    const blocks = core.expand(S, n);
    let last = -1; blocks.forEach((b, i) => { if (b.k === 'p') last = i; });
    blocks.forEach((b, i) => {
      if (b.k === 'said'){ scr.appendChild(saidBlock(b.items, n)); return; }
      if (i !== last){ scr.appendChild(el('p', 'lead', typo(b.t))); return; }
      const h = el('h2', b.t.length > 150 ? 'l' : (b.t.length > 88 ? 'm' : ''), typo(b.t)); h.id = 'q'; h.tabIndex = -1; scr.appendChild(h);
    });
    if (n.chips){
      const c = el('div', 'chips'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Tap every one that fits');
      const cur = S.chips[n.chips.key] || [];
      n.chips.items.forEach(it => {
        const b = btn('chip', it); b.setAttribute('aria-pressed', cur.indexOf(it) >= 0 ? 'true' : 'false');
        b.onclick = () => {
          const a = S.chips[n.chips.key] || (S.chips[n.chips.key] = []), j = a.indexOf(it);
          if (j >= 0) a.splice(j, 1); else a.push(it);
          b.setAttribute('aria-pressed', j < 0 ? 'true' : 'false'); save();
        };
        c.appendChild(b);
      });
      scr.appendChild(c);
    }
    if (n.input){
      const t = el('textarea', 'field'); t.id = 'in-' + n.input.key; t.placeholder = n.input.ph || ''; t.maxLength = 400;
      t.setAttribute('aria-label', n.input.ph || 'Your answer'); t.value = S.inputs[n.input.key] || '';
      t.oninput = () => { S.inputs[n.input.key] = t.value.slice(0, 400); t.classList.remove('need'); $('needmsg').hidden = true; save(); };
      scr.appendChild(t);
      const m = el('p', 'needmsg', 'Write an answer first, or pick the other one.'); m.id = 'needmsg'; m.hidden = true; m.setAttribute('role', 'alert'); scr.appendChild(m);
    }
    const box = el('div', 'opts');
    core.opts(S).forEach(o => box.appendChild(btn('opt' + (o.e ? ' else' : '') + (o.raw ? ' mine' : ''), typo(o.raw ? o.t : core.fill(S, o.t)), () => pick(o))));
    scr.appendChild(box);
    if (n.flags.indexOf('terminal') >= 0 || n.flags.indexOf('share') >= 0){
      const st = el('div', 'stack');
      if (S.said.length && n.flags.indexOf('terminal') >= 0) st.appendChild(btn('door', 'Copy my answers', function(){ copy(answersText(), this); }));
      if (!framed) st.appendChild(btn(n.flags.indexOf('share') >= 0 ? 'door hot' : 'door', 'Send this to someone', function(){ share(this); }));
      if (n.flags.indexOf('terminal') >= 0) st.appendChild(btn('door free', 'Clear my answers and start over', askClear));
      scr.appendChild(st);
    }
    if (!n.input && !n.chips && !n.pick && n.flags.indexOf('terminal') < 0 && n.sec !== 'start' && !/^OWN/.test(S.cur) && core.N.OWN1 && !core.opts(S).some(o => o.e))
      scr.appendChild(btn('link own', 'My answer isn\u2019t here', () => { delete S.inputs.ownans; core.object(S, 'OWN1'); after(); }));
    if (S.stack.length) scr.appendChild(btn('link ret', 'Back to the screen I left', () => { core.ret(S); after(); }));
    $('b-back').disabled = !S.hist.length;
    if (moved){ window.scrollTo(0, 0); const h = $('q'); if (h) h.focus({preventScroll:true}); }
  }
  function pick(o){
    if (core.choose(S, o) === false){
      const t = $('in-' + o.need); if (t){ t.classList.add('need'); t.focus(); }
      const m = $('needmsg'); if (m) m.hidden = false;
      return;
    }
    after();
  }
  function after(){ save(); render(true); }
  function restart(){ S = core.fresh(); shown = 0; after(); }

  /* the sheet */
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
  const HIDECAT = {'About the Bible': 'xn'};
  function sheetObject(){
    openSheet('I object', b => {
      b.appendChild(el('p', null, 'Pick your objection. You will be asked about it, then sent back to the screen you left.'));
      const q = el('input', 'field'); q.type = 'search'; q.placeholder = 'Search'; q.autocomplete = 'off'; q.setAttribute('aria-label', 'Search the objections'); b.appendChild(q);
      const list = el('div'); b.appendChild(list);
      const draw = () => {
        const w = q.value.trim().toLowerCase(); let cat = null, n = 0; list.textContent = '';
        META.objections.forEach(o => {
          const c = o.cat || '';
          if (HIDECAT[c] && !S.vars[HIDECAT[c]]) return;
          if (w && (o.t + ' ' + c).toLowerCase().indexOf(w) < 0) return;
          if (c !== cat){ cat = c; if (c) list.appendChild(el('h3', 'cat', c)); }
          list.appendChild(btn('row', typo(o.t), () => { closeSheet(); core.object(S, o.to); after(); })); n++;
        });
        if (!n) list.appendChild(el('p', null, 'Nothing matches. Try one word.'));
      };
      q.oninput = draw; draw();
    });
  }
  function answersText(){ const u = framed ? 'loseyourfaith.com' : location.host || 'loseyourfaith.com'; return NAME + '. My own answers.\n\n' + S.said.map(x => typo(x)).join('\n') + '\n\nCan you answer honestly and keep your faith? ' + u; }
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
        rows.forEach(x => { const p = el('p', 'src', typo(x)); if (DEV) p.appendChild(el('small', null, by[k[0]][x].join(', '))); b.appendChild(p); });
      });
    });
  }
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
  function share(b){
    const url = location.href.split('#')[0].split('?')[0];
    if (navigator.share){ navigator.share({title: NAME, text: 'Can you answer every question honestly and finish with your faith intact?', url: url}).catch(() => {}); return; }
    copy(url, b);
  }

  /* builder's map */
  let mapSec = 'all', mapQ = '', mapMax = 40;
  function sheetMap(){
    openSheet('Map', b => {
      const st = META.stats, sim = st.sim || {};
      b.appendChild(el('p', null, st.nodes + ' screens, ' + st.options + ' answers, ' + st.objections + ' objections. ' + (sim.walks ? Number(sim.walks).toLocaleString() + ' test runs, ' + sim.avg + ' screens on average. ' : '') + 'Build ' + st.version + '.'));
      const q = el('input', 'field'); q.type = 'search'; q.placeholder = 'Search screens, answers, or an ID'; q.value = mapQ; q.autocomplete = 'off'; q.setAttribute('aria-label', 'Search the map'); b.appendChild(q);
      const secs = el('div', 'secs'), list = el('div'); b.appendChild(secs); b.appendChild(list);
      const draw = () => {
        secs.textContent = ''; list.textContent = '';
        ['all'].concat(Object.keys(st.sections)).forEach(s => secs.appendChild(btn('sec' + (s === mapSec ? ' on' : ''), s === 'all' ? 'all' : s + ' ' + st.sections[s], () => { mapSec = s; mapMax = 40; draw(); })));
        const w = mapQ.toLowerCase();
        const hit = TREE.filter(n => (mapSec === 'all' || n.sec === mapSec) && (!w || (n.id + ' ' + n.title + ' ' + n.text.join(' ') + ' ' + n.opts.map(o => o.t + ' ' + (o.say || '')).join(' ')).toLowerCase().indexOf(w) >= 0));
        list.appendChild(el('p', 'src', hit.length + ' screens'));
        hit.slice(0, mapMax).forEach(n => {
          const c = el('div', 'card'); c.appendChild(el('h3', null, n.id + '  ' + n.title + '  ' + n.sec + (n.flags.length ? '  ' + n.flags.join(' ') : '')));
          n.text.forEach(p => c.appendChild(el('p', null, p)));
          if (n.alt && n.alt.length) c.appendChild(el('p', null, 'On return. ' + n.alt.join(' ')));
          const ul = el('ul');
          n.opts.forEach(o => {
            const li = el('li', null, o.t + ' '); const go = btn('go', o.to, () => { mapSec = 'all'; mapQ = o.to === 'HUB' ? 'H0' : o.to; q.value = mapQ; mapMax = 40; draw(); $('sheet').scrollTop = 0; }); li.appendChild(go);
            if (o.say){ li.appendChild(document.createElement('br')); li.appendChild(el('i', null, o.say)); }
            ul.appendChild(li);
          });
          c.appendChild(ul);
          c.appendChild(btn('link', 'Open this screen', () => { closeSheet(); S.hist.push(JSON.stringify(Object.assign({}, S, {hist: undefined}))); S.cur = n.id; after(); }));
          list.appendChild(c);
        });
        if (hit.length > mapMax) list.appendChild(btn('door', 'Show more', () => { mapMax += 60; draw(); }));
      };
      q.oninput = () => { mapQ = q.value; mapMax = 40; draw(); };
      draw();
    });
  }

  $('tally').onclick = sheetSaid;
  $('b-back').onclick = () => { S = core.undo(S); after(); };
  if (!framed && window.history && history.pushState){
    try { history.replaceState({lyf: 'base'}, ''); history.pushState({lyf: 'q'}, ''); } catch(e){}
    window.addEventListener('popstate', () => {
      const sh = $('sheet');
      if (sh && !sh.hidden){ closeSheet(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} return; }
      if (S.hist.length){ S = core.undo(S); after(); try { history.pushState({lyf: 'q'}, ''); } catch(e){} }
    });
  }
  $('b-object').onclick = sheetObject;
  $('b-sources').onclick = sheetSources;
  $('b-clear').onclick = askClear;
  $('sheet-x').onclick = closeSheet;
  if (DEV){ const m = $('b-map'); m.hidden = false; m.onclick = sheetMap; }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape'){ closeSheet(); return; }
    if (!$('sheet').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key >= '1' && e.key <= '9'){ const b = document.querySelectorAll('#screen .opt')[Number(e.key) - 1]; if (b){ e.preventDefault(); b.click(); } }
  });
  (function themeSwitch(){
    const b = document.getElementById('theme'), root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
    if (!b) return;
    function paint(){ const light = root.getAttribute('data-theme') === 'light'; b.setAttribute('aria-checked', light ? 'true' : 'false'); if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000'); }
    b.addEventListener('click', function(){ const light = root.getAttribute('data-theme') !== 'light'; if (light) root.setAttribute('data-theme','light'); else root.removeAttribute('data-theme'); try { localStorage.setItem('theme-lyf', light ? 'light' : 'dark'); } catch(e){} paint(); });
    paint();
  })();
  render(false);
}
if (TREE) boot();
else fetch('tree.json').then(r => r.json()).then(t => { TREE = t; boot(); }).catch(() => {
  const p = document.createElement('p'); p.className = 'lead'; p.textContent = 'The questions did not load. Load the page again.';
  document.getElementById('screen').appendChild(p);

});
