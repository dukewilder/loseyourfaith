/* Reads a typed answer and moves the conversation on. Pure logic: no page, no storage. */
function makeChat(core, match, HIDECAT){
  const SURE = 1.0, GAP = 0.9;
  const label = (S, o) => core.fill(S, o.t);
  const bare = t => String(t).replace(/[.!?]+$/, '');
  const hideObj = S => o => !!(HIDECAT[o.cat] && !S.vars[HIDECAT[o.cat]]);
  function logQ(S){
    const n = core.N[S.cur];
    const e = {k: 'q', id: S.cur, b: core.expand(S, n)};
    if (n.chips) e.chips = n.chips.items.slice();
    if (n.pick) e.pick = core.opts(S).filter(o => o.raw).map(o => o.t);
    if ((n.src || []).length) e.src = n.src.map(s => s.t);
    const vis = core.opts(S).filter(o => !o.e && !o.raw && !/still holds/.test(o.t));
    if (n.flags.indexOf('hints') >= 0 || (vis.length >= 7 && !n.input)) { e.hints = vis.map(o => bare(label(S, o))); e.hl = n.id === 'H0' ? 'reasons' : 'answers'; }
    S.log.push(e);
  }
  function lastQ(S){ for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'q') return S.log[i]; return null; }
  function asked(S){ const q = lastQ(S); if (!q) return ''; const ps = q.b.filter(b => b.k === 'p'); return ps.length ? ps[ps.length - 1].t : core.N[S.cur].title; }
  function leftQ(S){ const q = asked(S); S.vars.leftq = q.length > 140 ? q.slice(0, 130).replace(/\s+\S*$/, '') + '…' : q; }
  function mark(S){ S.logn = S.log.length; }
  /* A what, which, who, how or why question: a bare yes or no answers none of it. */
  function whQ(q){
    const qs = String(q).split(/(?<=\?)\s+/).filter(x => /\?$/.test(x)); let t = (qs[qs.length - 1] || String(q)).trim();
    for (let k = 0; k < 2; k++) t = t.replace(/^then,?\s+/i, '').replace(/^(if|when|since|after|before|once|while|though|although|as)\b[^?]*?,\s*/i, '');
    return /^(what|which|who|whom|whose|how|why|where|when)\b/i.test(t);
  }
  function kept(S, from){ for (let i = from; i < S.said.length; i++) S.log.push({k: 'kept', t: S.said[i]}); }
  function heal(S){ const q = lastQ(S); if (!q || q.id !== S.cur || S.log[S.log.length - 1].k === 'a') logQ(S); }
  function take(S, o, text, read, fill){
    const n0 = S.said.length, rd = read === undefined ? bare(label(S, o)) : read;
    if (o.to === 'SKIP') leftQ(S);
    mark(S);
    if (core.choose(S, o) === false) return 'need';
    if (!S.log){ S.log = []; if (!S.hist) S.hist = []; logQ(S); return 'clear'; }
    S.clar = null;
    S.log.push({k: 'a', t: text, read: rd, how: 'take', src: fill || text});
    kept(S, n0);
    const n = core.N[S.cur];
    if (o.e && n.input && (fill || text) && !String(S.inputs[n.input.key] || '').trim()){
      const need = n.opts.find(x => x.need === n.input.key);
      if (need){ S.inputs[n.input.key] = (fill || text).slice(0, 400); const k0 = S.said.length; core.choose(S, need); kept(S, k0); }
    }
    logQ(S);
    if (!sameBag(text, label(S, o))) chainStart(S, text, 0);
    return 'take';
  }
  function sameBag(a, b){ const x = match.bag(match.clean(a)), y = match.bag(b); if (x.size !== y.size) return false; let ok = true; x.forEach(w => { if (!y.has(w)) ok = false; }); return ok; }
  /* In the opening questions one answer can settle the next question too: "I'm a Catholic" says Christian and Catholic. */
  function chainStart(S, text, depth){
    const n = core.N[S.cur]; if (depth > 2 || !n || n.sec !== 'start' || n.input || n.chips || n.pick) return;
    const opts = core.opts(S).filter(o => !o.raw);
    const r = match.rank(text, opts, o => label(S, o));
    const a = r.local[0], b = r.local[1] || {s: 0};
    const strong = a && (a.al || a.inl) && !a.pol && a.s >= 2.5 && a.s - b.s >= 1.5;
    if (!strong) return;
    const o = a.o, n0 = S.said.length, prevQ = S.log.pop();
    mark(S); S.logn = S.logn;
    if (core.choose(S, o) === false){ S.log.push(prevQ); return; }
    const ans = [...S.log].reverse().find(x => x.k === 'a'); if (ans) ans.read = (ans.read ? ans.read + ', ' : '') + bare(label(S, o));
    kept(S, n0); logQ(S); if (!sameBag(text, label(S, o))) chainStart(S, text, depth + 1);
  }
  function object(S, to, text, read, fill){
    const n0 = S.said.length;
    if (to === 'OWN2') S.inputs.ownans = (fill || text).slice(0, 400);
    leftQ(S); mark(S); core.object(S, to); S.clar = null;
    S.log.push({k: 'a', t: text, read: read, how: to === 'OWN2' ? 'own' : 'object', src: fill || text}); kept(S, n0); logQ(S);
    return to === 'OWN2' ? 'own' : 'object';
  }
  function skip(S, text, read, say){ take(S, {t: read, to: 'SKIP', say: say}, text, read); return 'skip'; }
  function clarify(S, text, cands){
    if (cands.length > 6) cands = cands.slice(0, 6);
    mark(S); core.push(S);
    S.log.push({k: 'a', t: text, read: null, how: 'clar'});
    S.clar = {text: text, c: cands};
    const ts = cands.map(c => '“' + bare(c.t) + '”');
    S.log.push({k: 'c', t: 'Do you mean ' + (ts.length > 1 ? ts.slice(0, -1).join(', ') + ' or ' + ts[ts.length - 1] : ts[0]) + '?', o: cands.map(c => bare(c.t))});
    return 'clarify';
  }
  const ORD = {'1': 0, one: 0, first: 0, 'the first': 0, '2': 1, two: 1, second: 1, 'the second': 1, '3': 2, three: 2, third: 2, 'the third': 2, '4': 3, four: 3, fourth: 3, 'the fourth': 3, '5': 4, five: 4, fifth: 4, last: -1, 'the last': -1};
  function ordinal(text, len){ const t = text.toLowerCase().replace(/[.!?"']/g, '').replace(/ one$/, '').trim(); if (!(t in ORD)) return -2; const i = ORD[t]; return i < 0 ? len - 1 : (i < len ? i : -2); }
  const NEITHER = /^(neither|none|none of (them|those|these)|not (any|one) of (them|those|these)|something else|other|another one|nope,? neither|no,? neither)\b/i;
  /* "I mean positive", "like I said, 100" */
  const RESTATE = /^((no|well|um+|uh+|ok|okay)[,.!]?\s+)?(i mean|i meant|i said|like i said|as i said|i'?m saying|i am saying|what i mean is|what i meant was|i already said|i just said|i told you|i'?m telling you|i am telling you|again|i mean to say)\b[,:.!]?\s*/i;
  function inClar(S, text){
    const n = core.N[S.cur], cl = S.clar, typed = text;
    text = text.replace(RESTATE, '').trim() || typed;
    const list = cl.c.map(x => x.obj ? {t: x.t, obj: x.obj, cat: x.cat} : (x.raw ? {t: x.t, raw: true, i: -1} : Object.assign({}, n.opts[x.i], {t: x.t, i: x.i})));
    let pick = null; const k = ordinal(text, list.length);
    const yn = list.length === 1 ? match.polarity(text) : '';
    if (k >= 0) pick = list[k];
    else if (yn === 'yes') pick = list[0];
    else if (yn === 'no' && !cl.wide){
      S.clar = null; const opts = core.opts(S).filter(o => !o.raw);
      const r0 = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.wide = 1; S.clar.text = cl.text; return r0;
    }
    else if (!NEITHER.test(text.trim())){
      const r = match.rank(text, list, x => x.t);
      const a = r.local[0], b = r.local[1] || {s: 0};
      if (r.exact) pick = r.exact; else if (a && a.s >= 0.5 && a.s - b.s >= 0.3) pick = a.o;
    }
    const orig = cl.text;
    if (pick){
      if (pick.obj) return object(S, pick.obj, text, bare(pick.t), orig);
      if (pick.raw){ const ro = core.opts(S).find(o => o.raw && o.t === pick.t); if (ro) return take(S, ro, text, bare(ro.t), orig); }
      const real = n.opts[pick.i];
      if (real) return take(S, real, text, undefined, orig);
    }
    S.clar = null;
    /* None of the offered readings fit: read the reply as a fresh answer to the question itself. */
    if (!cl.fresh && !NEITHER.test(text) && text.toLowerCase() !== String(orig).toLowerCase()){
      const keep = S.log.length;
      const r = answer0(S, text);
      for (let i = S.log.length - 1; i >= keep; i--) if (S.log[i].k === 'a'){ if (S.log[i].t === text) S.log[i].t = typed; break; }
      if (r !== 'clarify') return r;
      const same = S.clar && S.clar.c.length === cl.c.length && S.clar.c.every((x, j) => x.t === cl.c[j].t);
      if (!same){ S.clar.fresh = 1; S.clar.tries = cl.tries; return r; }
      S.log.splice(keep); S.hist.pop(); S.clar = null;
    }
    if (n.sec === 'start' || !core.N.OWN2){
      const opts = core.opts(S).filter(o => !o.raw), other = opts.find(o => o.e);
      if (other) return take(S, other, text, undefined, orig);
      if (cl.tries){ const top = match.rank(orig, opts, o => label(S, o), hideObj(S)).local[0]; if (top) return take(S, top.o, text, undefined, orig); }
      const r = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.tries = (cl.tries || 0) + 1; S.clar.text = orig; return r;
    }
    return object(S, 'OWN2', text, null, orig);
  }
  function inInput(S, n, text){
    const need = n.opts.find(o => o.need === n.input.key);
    const alts = core.opts(S).filter(o => o !== need && !o.raw);
    const r = match.rank(text, alts, o => label(S, o), hideObj(S));
    if (r.exact) return take(S, r.exact, text);
    const a = r.local[0], b = r.local[1] || {s: 0}, g = r.global[0];
    if (a && a.s >= 1.6 && a.s - b.s >= GAP) return take(S, a.o, text);
    if (g && g.s >= 1.0 && g.o.cat === 'About these questions' && !(a && a.s >= SURE)) return object(S, g.o.to, text, bare(g.o.t));
    S.inputs[n.input.key] = text.slice(0, 400);
    return take(S, need, text, null);
  }
  function chipHit(item, text){
    const ib = match.bag(item), tb = match.bag(text); let all = ib.size > 0; ib.forEach(w => { if (!tb.has(w)) all = false; });
    if (all) return true;
    return text.split(/,|;|\band\b|\bor\b|\//i).some(part => part.trim() && match.close(part, item) >= 0.72);
  }
  function inChips(S, n, text){
    const done = n.opts.find(o => o.empty) || n.opts[0];
    const none = n.opts.find(o => o !== done && o.to === done.empty);
    if (none && /^(none|nothing|no(ne)? of (them|these|those)|none fit|none of these fit|neither|i don'?t know|idk|not sure|no idea|dunno)\b/i.test(text.trim())) return take(S, none, text);
    let got = n.chips.items.filter(it => chipHit(it, text));
    if (!got.length) got = text.split(/,|;|\band\b|\//i).map(x => x.trim().replace(/[.!?]+$/, '')).filter(x => x && x.length <= 40).slice(0, 8);
    S.chips[n.chips.key] = got;
    return take(S, done, text, got.join(', '));
  }
  function inPick(S, n, text){
    const raw = core.opts(S).filter(o => o.raw), rest = core.opts(S).filter(o => !o.raw);
    const k = ordinal(text, raw.length);
    if (k >= 0) return take(S, raw[k], text, bare(raw[k].t));
    const r = match.rank(text, raw.concat(rest), o => o.t);
    const a = r.local[0], b = r.local[1] || {s: 0};
    if (r.exact) return take(S, r.exact, text);
    if (a && a.s >= 0.8 && a.s - b.s >= 0.4) return take(S, a.o, text, bare(a.o.t));
    return clarify(S, text, r.local.slice(0, 3).map(x => x.o.raw ? {i: -1, t: x.o.t, raw: 1} : {i: n.opts.indexOf(x.o), t: x.o.t}));
  }
  function inEnd(S, text){
    mark(S); core.push(S);
    const line = 'Asked "' + asked(S) + '", I said "' + text.slice(0, 400) + '"';
    S.log.push({k: 'a', t: text, read: null, how: 'end'});
    if (S.said.indexOf(line) < 0){ S.said.push(line); S.log.push({k: 'kept', t: line}); }
    return 'end';
  }
  const NUMW = {zero: 0, none: 0, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, half: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, five: 5, fifteen: 15, twentyfive: 25, 'fifty fifty': 50};
  function typedNumber(text){
    const t = text.toLowerCase().replace(/-/g, ' ');
    const m = t.match(/(\d{1,3})(\.\d+)?\s*(%|percent|out of (100|a hundred)|\/ ?100)?/);
    if (m) return Math.min(100, Number(m[1]));
    if (/fifty ?fifty|50 ?\/ ?50|coin ?flip/.test(t)) return 50;
    let v = 0, hit = false; t.split(/\s+/).forEach(w => { if (w in NUMW){ v += NUMW[w]; hit = true; } });
    return hit ? Math.min(100, v) : null;
  }
  function byNumber(S, text, opts){
    const vals = opts.map(o => { const m = label(S, o).match(/^(?:about )?(less than |under |more than |over )?(\d{1,3})\b/i); if (!m) return null; let v = Number(m[2]); if (/less|under/i.test(m[1] || '')) v -= 15; if (/more|over/i.test(m[1] || '')) v += 15; return {o, v}; }).filter(Boolean);
    if (vals.length < 2) return null;
    let n = typedNumber(text); if (n === null) return null; if (/less than|under|below|lower than/i.test(text)) n -= 15; if (/more than|over|above|at least/i.test(text)) n += 5;
    let best = null; vals.forEach(x => { if (!best || Math.abs(x.v - n) < Math.abs(best.v - n)) best = x; });
    return best.o;
  }
  function reasonHit(S, text){
    const H = core.N.H0; if (!H || S.cur === 'H0') return null;
    const pool = H.opts.filter(o => o.wall && (!o.show || S.vars[o.show]) && !(o.hide && S.vars[o.hide]));
    const r = match.rank(text, pool, o => label(S, o));
    const a = r.local[0], b = r.local[1] || {s: 0};
    if (!a || a.s < 2.0 || a.s - b.s < 0.4) return null;
    if (S.lane && bare(label(S, a.o)).indexOf(S.lane.what) === 0) return null;
    return a.o;
  }
  const UNDO = /^(undo|go back|back|wait,? go back|take (that|it) back)[.!]?$/i;
  const HELP = /^(help|help me|how does this work\??|how do i (use|answer) this\??|instructions|what do i do\??|what am i supposed to (do|say|type)\??)[.!]?$/i;
  const RESTART = /^(start over|restart|reset|begin again|start again|clear( my answers| everything)?|new game)[.!]?$/i;
  const HUH = /^(i already answered (that|this)|you already asked (that|this)|(can you )?repeat( the question)?\??|say (that|it) again\??|again\??|what was the question\??|what\??|huh\??|what do you mean\??|i don'?t understand( the question)?[.?]?|i don'?t get it[.?]?|what\?+|\?+|explain[.?]?|meaning\??|options\??|what are (the|my) options\??|choices\??|give me (the )?(options|choices)[.?]?)$/i;
  const FILLER = /^(lol+|lmao+|haha+|hah|ha|ok+|okay|k+|cool|nice|wow|hmm+|um+|uh+|interesting|good question|great question|idc|meh|sure whatever|whatever|\.+|!+|[^a-z0-9]+)$/i;
  const IDENT = /^(i am|i'm|im) (a |an )?(christian|catholic|protestant|baptist|methodist|lutheran|presbyterian|pentecostal|evangelical|orthodox|mormon|lds|jehovah'?s witness|muslim|sunni|shia|jew|jewish|hindu|sikh|buddhist|jain|wiccan|pagan|satanist|deist|pantheist|atheist|agnostic|believer|pastor|priest|minister|imam|rabbi|monk|nun|deacon|elder|missionary)[.!]?$/i;
  const PASS = /^(skip|pass|next|skip (it|this|this one|that)|i pass|next question|i won'?t answer( that| this)?|no comment|i'?d rather not say|rather not say)[.!]?$/i;
  function answer(S, raw){
    const shown = String(raw).replace(/\s+/g, ' ').trim(); if (!shown) return 'empty';
    const text = shown.replace(/🙏/g, ' amen ').replace(/👍|✅|💯|✔️|☑️/g, ' yes ').replace(/👎|❌|🚫/g, ' no ').replace(/🤷(\u200d[\u2640\u2642]\ufe0f?)?/g, " I don't know ").replace(/\s+/g, ' ').trim() || shown;
    const r = answer0(S, text);
    if (text !== shown) for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ if (S.log[i].t === text) S.log[i].t = shown; break; }
    return r;
  }
  function answer0(S, text){
    const n = core.N[S.cur], ct = match.clean(text);
    const nrm = x => String(x).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const exactOpt = core.opts(S).find(o => !o.raw && nrm(label(S, o)) === nrm(text));
    if (exactOpt && !n.input && !n.chips && !S.clar) return take(S, exactOpt, text);
    if (HELP.test(ct)) return 'help';
    if (RESTART.test(ct)) return 'restart';
    if (UNDO.test(ct)){
      if (S.stack.length && !S.clar){ mark(S); core.ret(S); S.log.push({k: 'a', t: text, read: 'Back to the question I left', how: 'ret'}); logQ(S); return 'ret'; }
      return 'undo';
    }
    if (n.flags.indexOf('terminal') >= 0) return inEnd(S, text);
    if (S.clar) return inClar(S, text);
    if (n.input) return inInput(S, n, text);
    if (n.chips) return inChips(S, n, text);
    if (n.pick) return inPick(S, n, text);
    const opts = core.opts(S).filter(o => !o.raw);
    const ident = IDENT.test(ct) && !/^T_(REL|XN|OTH)$|^TX_REL$/.test(S.cur);
    const gib = !match.known(ct) || !/[a-z0-9]/i.test(ct);
    /* "I'm an atheist" is an identity, and still a plain answer when an answer's own words say it */
    if (ident && !gib){
      const r0 = match.rank(text, opts, o => label(S, o), hideObj(S)), a0 = r0.local[0], b0 = r0.local[1] || {s: 0};
      if (r0.exact) return take(S, r0.exact, text);
      if (a0 && a0.al && a0.s >= 2.5 && a0.s - b0.s >= 1.5) return take(S, a0.o, text);
    }
    if (HUH.test(ct) || FILLER.test(ct) || ident || gib) return clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)})));
    if (PASS.test(ct) && n.sec !== 'start') return skip(S, text, 'I won’t answer this one', 'Asked "{leftq}", I passed.');
    const r = match.rank(text, opts, o => label(S, o), hideObj(S));
    if (r.exact) return take(S, r.exact, text);
    if (r.twins) return clarify(S, text, r.twins.map(o => ({i: n.opts.indexOf(o), t: label(S, o)})));
    const num = byNumber(S, text, opts); if (num) return take(S, num, text);
    const a = r.local[0], b = r.local[1] || {s: 0}, g = r.global[0];
    /* Long or hedged answers that the matcher only half covers are left to the model (or a question back). */
    const nw = ct.trim().split(/\s+/).length;
    const shaky = !!a && !a.exact && !(r.pure && a.pol) && (
      (a.al && nw >= 5 && (a.alCov || 0) < 0.3 && !(a.jac >= 0.5 || a.pre)) ||
      (!a.al && !a.pol && a.s < 1.6 && nw >= 4 && !(a.jac >= 0.5 || a.pre)) ||
      (nw >= 4 && (() => { const m = ct.match(/\b(but|though|although|except|anymore|used to|no longer)\b/i); return !!m && label(S, a.o).toLowerCase().indexOf(m[1].toLowerCase()) < 0; })()));
    const sure = a && a.s >= SURE && a.s - b.s >= GAP && !shaky;
    /* At the reasons question, a reason already talked through gets asked about again, not filed as something new. */
    if (S.cur === 'H0' && !sure && !r.exact){
      const hidden = n.opts.filter(o => o.wall && S.walls[o.wall] && (!o.show || S.vars[o.show]));
      const h = hidden.length ? match.rank(text, hidden, o => label(S, o)).local[0] : null;
      if (h && (h.exact || (h.al && h.s >= 2.5) || h.s >= 3) && (!a || h.s - a.s >= 1)){
        const what = label(S, h.o).split(/[.!?] /)[0].replace(/[.!?]+$/, '');
        return take(S, {t: 'That reason still holds for me.', to: 'LHD1', set: {lanewhat: what}}, text, 'That reason still holds for me');
      }
    }
    if (g && g.strong && g.s >= 0.8 && (!sure || (g.alias && a.s < 2.5 && !a.pol && !a.al) || (g.aliasLen >= 2 && g.aliasLen > ((a && a.alLen) || 0) && !(a && (a.jac >= 0.6 || a.pre || (a.pol && /^\s*(yes|yeah|yep|yup|no|nope|nah)\s*([,.!;:]|$)/i.test(ct) && (g.aliasCov || 0) < 0.6) || (a.al && (a.alCov >= (g.aliasCov || 0) || (a.s >= 3.2 && a.s - b.s >= 2 && (g.aliasCov || 0) < 0.8)))))))) return object(S, g.o.to, text, bare(g.o.t));
    if (r.mix && !opts.some(o => /^(yes|no)\b/i.test(label(S, o)))) return clarify(S, text, r.local.slice(0, 4).map(x => ({i: n.opts.indexOf(x.o), t: label(S, x.o)})));
    if (sure) return take(S, a.o, text);
    if (r.unk && r.pure && n.sec !== 'start') return skip(S, text, 'I don’t know enough to answer it', 'Asked "{leftq}", I didn’t know enough to answer.');
    if (r.pure && (r.pol === 'yes' || r.pol === 'no') && !g && whQ(asked(S))) return clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)})));
    const other = opts.find(o => o.e && /^(another|something else|some other|somewhere else)/i.test(o.t));
    if (other && (!a || a.s < 0.6) && !g) return take(S, other, text, 'Something else');
    /* A bare yes or no never gets the opposite answer offered back as a reading of it. */
    const opp = r.pure && !g && !whQ(asked(S)) ? ({yes: 'no', no: 'yes'})[r.pol] : null;
    const base = opp ? r.local.filter(x => x.spol !== opp && x.spol !== 'unk' && !x.o.e) : r.local;
    const pool = opp === 'no' ? base.filter(x => !match.neg(label(S, x.o))) : base;
    if (opp && opts.filter(o => !o.e).length <= 3 && pool.length === 1 && pool.length < r.local.length) return clarify(S, text, [{i: n.opts.indexOf(pool[0].o), t: label(S, pool[0].o)}]);
    const named = r.local.filter(x => x.al && x.alCov >= 0.25).length >= 2;
    const c = [];
    (opp && base.length ? base : r.local).forEach(x => { if (c.length < 3 && (x.s > 0.3 || c.length < 2)) c.push({i: n.opts.indexOf(x.o), t: label(S, x.o)}); });
    if (g) c.push({obj: g.o.to, t: g.o.t, cat: g.o.cat});
    else { const rh = reasonHit(S, text); if (rh) c.push({obj: rh.to, t: label(S, rh)}); }
    const rr = clarify(S, text, c); if (named && S.clar) S.clar.named = true; return rr;
  }
  function undo(S){
    if (!S.hist.length) return S;
    const l = S.log; const P = core.undo(S); P.log = l.slice(0, P.logn || 0); if (!P.log.length) logQ(P); heal(P); return P;
  }
  function fix(S){
    let a = null; for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ a = S.log[i]; break; }
    if (!a) return S;
    const P = undo(S), n = core.N[P.cur];
    if (P.clar || n.input || n.chips || n.pick || n.flags.indexOf('terminal') >= 0) return P;
    const opts = core.opts(P).filter(o => !o.raw);
    const src = a.src || a.t;
    const r = match.rank(src, opts, o => label(P, o), hideObj(P));
    const c = r.local.filter(x => bare(label(P, x.o)) !== a.read).slice(0, 3).map(x => ({i: n.opts.indexOf(x.o), t: label(P, x.o)}));
    if (c.length) clarify(P, src, c);
    return P;
  }
  /* ---------- the local model reader ----------
     The matcher answers first. When it is unsure (it would ask, detour to an objection, or file the answer as the
     reader's own), the page asks the model, with the question, its answers and the likeliest objections. */
  function readable(S){ const n = core.N[S.cur]; return !!n && !n.input && !n.chips && !n.pick && n.flags.indexOf('terminal') < 0; }
  function context(S, text){
    const opts = core.opts(S).filter(o => !o.raw);
    let answers, objs = [];
    const like = o => String((o && (o.also || o.only)) || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5);
    if (S.clar) answers = S.clar.c.map(c => ({c, t: bare(c.t), like: c.i != null && core.N[S.cur].opts[c.i] ? like(core.N[S.cur].opts[c.i]) : []}));
    else {
      answers = opts.map(o => ({o, t: bare(label(S, o)), like: like(o)}));
      const r = match.rank(text, opts, o => label(S, o), hideObj(S));
      r.global.forEach(g => objs.push({to: g.o.to, t: bare(g.o.t), like: like(g.o)}));
      const rh = reasonHit(S, text); if (rh && !objs.some(x => x.to === rh.to)) objs.push({to: rh.to, t: bare(label(S, rh)), like: like(rh)});
    }
    let prev = null; const qs = S.log.filter(e => e.k === 'q'), as = S.log.filter(e => e.k === 'a');
    if (qs.length > 1 && as.length){ const pq = qs[qs.length - 2], pb = pq.b.filter(b => b.k === 'p'); prev = {q: pb.length ? pb[pb.length - 1].t : '', a: as[as.length - 1].t}; }
    return {q: asked(S), answers, objs, prev};
  }
  function applyRead(S, text, ctx, res){
    const n = core.N[S.cur], all = ctx.answers.concat(ctx.objs), pick = res.pick ? all[res.pick - 1] : null;
    const relabel = r => { for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ S.log[i].t = text; break; } return r; };
    if (S.clar){
      if (pick && pick.c) return relabel(inClar(S, pick.c.t));
      return null;
    }
    if (pick){
      if (pick.o) return take(S, pick.o, text);
      return object(S, pick.to, text, pick.t);
    }
    const mb = (res.maybe || []).map(m => all[m - 1]).filter(Boolean);
    if (mb.length >= 2) return clarify(S, text, mb.map(x => x.o ? {i: n.opts.indexOf(x.o), t: label(S, x.o)} : {obj: x.to, t: x.t}));
    if (res.gist && n.sec !== 'start' && core.N.OWN2) return object(S, 'OWN2', text, null, res.gist);
    return null;
  }
  return {answer, undo, fix, logQ, heal, object, lastQ, asked, readable, context, applyRead};
}
if (typeof module !== 'undefined') module.exports = makeChat;
