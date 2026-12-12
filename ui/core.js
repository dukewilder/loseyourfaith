function makeCore(tree, meta){
  const N = {}; tree.forEach(n => { N[n.id] = n; });
  const WALLS = ['felt','read','taught','trust','figured','happened','history','past','need','live','nothing'];
  const LIMIT = {};
  const ENTRY = {}; (N.H0 ? N.H0.opts : []).forEach(o => { if (o.wall) ENTRY[o.to] = o.wall; });
  function fresh(){ return {cur:'T0', vars:{fam:'other', rfaith:'another religion', rpeople:'people of other religions', rplace:'somewhere else, to parents of another religion', rbook:"another religion's holy book", certline:'after starting without giving a number', house:'a place of worship', leader:'teacher', leaders:'teachers', clash:'Christians say Jesus is God and Muslims say he is not', abr:'the Bible says God told Abraham to kill his son (Genesis 22)', whyq:'What is your biggest reason for believing', certq:'God is real', rbel:'a believer in another religion', feeldet:'your holy book, your prophet, or heaven', feeldet2:'my holy book, my prophet, or heaven', taughtby:'the people who taught you to believe', leftq:'that question', lanewhat:'that reason'}, inputs:{}, chips:{}, said:[], walls:{}, stack:[], seen:{}, gate:false, hist:[]}; }
  function snap(S){ const h = S.hist, l = S.log; S.hist = undefined; S.log = undefined; const s = JSON.stringify(S); S.hist = h; S.log = l; return s; }
  function push(S){ S.hist.push(snap(S)); if (S.hist.length > 120) S.hist.shift(); }
  function opts(S){
    const n = N[S.cur];
    const hub = n.flags.indexOf('hub') >= 0;
    const mine = n.pick ? S.said.slice(-6).map(l => ({t: l, to: n.pick, set: {picked: l}, raw: true})) : [];
    return mine.concat(n.opts.filter(o => {
      if (hub && o.wall && S.walls[o.wall]) return false;
      if (o.show && !S.vars[o.show]) return false;
      if (o.hide && S.vars[o.hide]) return false;
      if (o.again && !S.seen[n.id]) return false;
      /* on a "what else" question, an answer already given there is not offered again, so nobody can go round in a circle */
      if (n.alt && n.alt.length && n.id !== 'H0' && n.opts.length >= 4 && !o.e && !o.again && S.used && (S.used[n.id] || []).indexOf(o.t) >= 0 && !/^(yes|no)\b/i.test(o.t)) return false;
      return true;
    }));
  }
  function enter(S, id){
    S.seen[S.cur] = (S.seen[S.cur] || 0) + 1;
    for (let k = 0; k < 4 && N[id] && N[id].seen && S.seen[id]; k++) id = N[id].seen === 'HUB' ? 'H0' : N[id].seen;
    if (id === 'H0' && S.cur !== 'H0' && S.lane && S.said.length > S.lane.start) S.vars.laneback = '1';
    /* once the reader has said those are all their reasons, the reasons question doesn't come back */
    /* and a question set aside near the end moves on to the next part of the end, never back to a part already passed */
    if (id === 'H0' && S.vars.rdone && N.W0) id = ['W0', 'WR', 'Z0', 'ZS1', 'ZS2', 'M5ZH1', 'END'].filter(x => N[x]).find(x => !S.seen[x]) || 'END';
    S.cur = id;
    /* a question whose answer is already known from who the reader said they are ("Which book?" for a Catholic) is answered for them */
    if (N[id].auto && !S.seen[id]){
      const hit = N[id].auto.find(a => { const [v, w] = String(a.if).split('='); return w === undefined ? !!S.vars[v] : S.vars[v] === w; });
      const o = hit && N[id].opts.find(x => x.t === hit.t);
      if (o){ if (o.set) Object.keys(o.set).forEach(k => { S.vars[k] = o.set[k]; }); return enter(S, o.to === 'HUB' ? 'H0' : o.to); }
    }
    if (id === 'H0') S.stack = [];
    if (N[id].flags.indexOf('gate') >= 0) S.gate = true;
  }
  function choose(S, o){
    if (o.need && !String(S.inputs[o.need] || '').trim()) return false;
    push(S);
    const doneBefore = !!(ENTRY[o.to] && S.walls[ENTRY[o.to]]);
    if (o.to === 'CLEAR'){ const f = fresh(); Object.keys(S).forEach(k => { delete S[k]; }); Object.assign(S, f); return true; }
    const first = t => t.split(/[.!?] /)[0].replace(/[.!?]+$/, '');
    if (S.cur === 'H0'){ S.vars.laneback = ''; S.lane = o.wall ? {what: first(o.t), start: S.said.length} : null; if (S.lane) S.vars.lanewhat = S.lane.what; }
    S.used = S.used || {}; (S.used[S.cur] = S.used[S.cur] || []).push(o.t);
    if (o.set) Object.keys(o.set).forEach(k => { S.vars[k] = o.set[k]; });
    if (o.say){ let line = fill(S, o.say); line = line.charAt(0).toUpperCase() + line.slice(1); if (S.said.indexOf(line) < 0) S.said.push(line); }
    if (o.wall){ S.walls[o.wall] = true; S.vars.walked = '1'; }
    let to = o.to;
    const here = N[S.cur];
    if (o.empty && here.chips && !((S.chips[here.chips.key] || []).length)) to = o.empty;
    if (to === 'HUB') to = 'H0';
    if (to === 'AGAIN'){ to = (S.pending && N[S.pending]) ? S.pending : 'H0'; S.pending = null; S.lane = {what: S.vars.donewhat || 'that reason', start: S.said.length}; S.vars.lanewhat = S.lane.what; }
    else if (S.cur !== 'H0' && doneBefore && N.LDONE){ S.pending = to; const h = N.H0.opts.find(x => x.to === to); S.vars.donewhat = h ? h.t.split(/[.!?] /)[0].replace(/[.!?]+$/, '') : 'that reason'; to = 'LDONE'; }
    if (to === 'BACK'){ enter(S, S.stack.length ? S.stack.pop() : 'H0'); return true; }
    if (to === 'SKIP'){ const left = S.stack.length ? S.stack[0] : null; S.stack = []; enter(S, left && N[left] && N[left].sec === 'start' ? left : 'H0'); return true; }
    const from = N[S.cur], dest = N[to];
    if (dest.sec === 'objection' && from.sec !== 'objection') S.stack.push(o.ret ? (o.ret === 'HUB' ? 'H0' : o.ret) : S.cur);
    else if (from.sec === 'objection' && dest.sec !== 'objection') S.stack = [];
    enter(S, to);
    return true;
  }
  /* a detour into an objection doesn't count as having answered the question left behind, so it comes back in its first wording */
  function object(S, to){ push(S); const from = S.cur; S.stack.push(from); enter(S, to); if (S.seen[from]) S.seen[from]--; }
  function ret(S){ if (!S.stack.length) return; push(S); enter(S, S.stack.pop()); }
  function undo(S){
    const h = S.hist.pop(); if (!h) return S;
    const p = JSON.parse(h); p.hist = S.hist; return p;
  }
  function list(items){
    if (items.length < 2) return items.join('');
    if (items.length === 2) return items[0] + ' and ' + items[1];
    return items.slice(0, -1).join(', ') + ', and ' + items[items.length - 1];
  }
  function lower(s){ return s.charAt(0).toLowerCase() + s.slice(1); }
  function fill(S, s){
    return s.replace(/\{(\w+)\}/g, (m, k) => {
      if (S.chips[k] && S.chips[k].length) return list(S.chips[k].map(lower));
      const v = (S.inputs[k] != null && String(S.inputs[k]).trim()) ? String(S.inputs[k]).trim().replace(/[\s.!?,;:]+$/, '').replace(/"/g, "'") : S.vars[k];
      return v ? v : 'nothing';
    });
  }
  function expand(S, n){
    let src = (S.seen[n.id] && n.alt && n.alt.length) ? n.alt : n.text;
    if (src === n.alt) src = src.map(p => { const v = p.split(' || '); return v.length > 1 ? v[(S.seen[n.id] - 1) % v.length] : p; });
    const out = [];
    if (n.id === 'H0' && S.vars.laneback && S.lane && S.said.length > S.lane.start) out.push({k:'lane', what:S.lane.what, items:S.said.slice(S.lane.start)});
    src.forEach(p => {
      let m = p.match(/^\[\[m:(\w+)\]\]$/);
      if (m){
        const fam = S.vars.fam || 'other';
        (meta.mirrors[m[1]] || []).filter(r => r.fam !== fam).slice(0, LIMIT[m[1]] || 1).forEach(r => out.push({k:'p', t:r.t}));
        return;
      }
      if (p === '[[said]]'){ if (S.said.length) out.push({k:'said', items:S.said.slice()}); return; }
      out.push({k:'p', t:fill(S, p)});
    });
    return out;
  }
  return {N, WALLS, fresh, opts, choose, object, ret, undo, expand, fill, push};
}
