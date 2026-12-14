/* Reads a typed answer and moves the conversation on. Pure logic: no page, no storage. */
function makeChat(core, match, HIDECAT){
  const SURE = 1.0, GAP = 0.9;
  const label = (S, o) => core.fill(S, o.t);
  const bare = t => String(t).replace(/[.!?]+$/, '');
  /* objections that only make sense for some readers: "This is the devil talking" is not a Satanist's objection,
     and nothing but who the reader is gets read at the which-religion questions */
  /* the opening question and the naming ones are answered from their own lists: a reason given there waits for the reasons question */
  const NAMING = new Set(['T0', 'T_REL', 'T_OTH', 'T_XN', 'TX_REL']);
  /* the questions an objection leads into, as far as its own closed run of questions goes */
  const reach = {};
  const inside = (S, id) => {
    if (!reach[id]){
      const got = new Set([id]), q = [id];
      while (q.length){ const n = core.N[q.shift()]; if (n) (n.opts || []).forEach(o => { const t = o.to; if (t && core.N[t] && core.N[t].sec === 'objection' && !got.has(t)){ got.add(t); q.push(t); } }); }
      reach[id] = got;
    }
    return reach[id].has(S.cur);
  };
  /* an objection already talked through, or being talked through now, is not raised again: its questions would only start over.
     One built to be raised twice has a second question for the second time, and gets it once. A reader can always want to stop,
     skip, answer in their own words, or call a question stupid or ask why it is asked: those stay open, except from inside their own questions. */
  const OPEN = new Set(['OWN1', 'OS1', 'SKP1', 'DUM1', 'WHY1']);
  const spent = (S, o) => {
    if (!o.to || !core.N[o.to]) return false;
    if (o.to === S.cur) return true;
    /* stopping, skipping and answering in one's own words are never used up; calling questions stupid, or asking why they are asked, is answered twice */
    if (OPEN.has(o.to)) return !!(S.seen[o.to] && (inside(S, o.to) || (/^(DUM1|WHY1)$/.test(o.to) && S.seen[o.to] >= 2)));
    /* nor is one the reader is still in the middle of further back, which the talk returns to anyway: raising it would only go round */
    if ((S.stack || []).some(s => s === o.to || (core.N[s] && core.N[s].sec === 'objection' && (inside({cur: o.to}, s), reach[s].has(o.to))))) return true;
    let id = o.to; for (let k = 0; k < 4 && core.N[id] && core.N[id].seen && S.seen[id]; k++) id = core.N[id].seen === 'HUB' ? 'H0' : core.N[id].seen;
    return id === S.cur || !!S.seen[id];
  };
  const hideBase = S => o => !!(HIDECAT[o.cat] && !S.vars[HIDECAT[o.cat]]) || (S.vars.sat && /devil|satan|demon/i.test(String(o.t))) || (NAMING.has(S.cur) && o.cat !== 'About these questions');
  const hideObj = S => o => hideBase(S)(o) || spent(S, o);
  function logQ(S){
    const n = core.N[S.cur];
    /* an answer of the reader's own that reaches the test by any road (typed at a question that asks for one, or sent there from a list) counts as tested */
    if (S.cur === 'OWN2' && S.inputs && S.inputs.ownans){ const k = String(S.inputs.ownans).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (k && (S.ownDone || []).indexOf(k) < 0) S.ownDone = (S.ownDone || []).concat([k]).slice(-20); }
    const e = {k: 'q', id: S.cur, b: core.expand(S, n)};
    if (n.chips) e.chips = n.chips.items.slice();
    if (n.pick) e.pick = core.opts(S).filter(o => o.raw).map(o => o.t);
    if ((n.src || []).length) e.src = n.src.map(s => s.t);
    const vis = core.opts(S).filter(o => !o.e && !o.raw && !/still holds/.test(o.t));
    if (n.flags.indexOf('hints') >= 0 || (vis.length >= 7 && !n.input)) { e.hints = vis.map(o => bare(label(S, o))); e.hl = n.id === 'H0' ? 'reasons' : 'answers'; }
    S.log.push(e);
  }
  /* "What does that mean?" at a yes-or-no question: the question again, after what the reader said that it asks about */
  function explain(S, text){
    let prev = null, seenQ = false;
    for (let i = S.log.length - 1; i >= 0; i--){ const e = S.log[i]; if (e.k === 'q' && !e.hidden){ if (seenQ) break; seenQ = true; continue; } if (seenQ && e.k === 'a' && e.read && e.how !== 'carry'){ prev = e.read; break; } }
    mark(S); core.push(S); S.clar = null;
    S.log.push({k: 'a', t: text, read: null, how: 'huh'}); logQ(S);
    if (prev){ const q = S.log[S.log.length - 1]; q.b = [{k: 'p', t: 'You said “' + String(prev).replace(/[.!?]+$/, '') + '.”'}].concat(q.b); }
    return 'explain';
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
    /* "Something else" carries the reader's own words into the box that asks for them, unless those words say nothing ("maybe", "ok") */
    const src0 = String(fill || text || '').trim();
    /* "I have another reason" with the reason already in the reply: the reason goes in the box, so it isn't asked for twice */
    const lb = match.bag(label(S, o)); let rest = 0; match.bag(src0).forEach(w => { if (!lb.has(w)) rest++; });
    const gate = !o.e && /\breasons?\b/i.test(String(o.t)) && rest >= 2;
    if ((o.e || gate) && n.input && src0 && match.bag(src0).size >= 1 && !/^(yes|yeah|no|nope|maybe|perhaps|ok|okay|sure|idk|i don'?t know|lol|hmm+|what|huh)[.!?]*$/i.test(src0) && !String(S.inputs[n.input.key] || '').trim()){
      const need = n.opts.find(x => x.need === n.input.key);
      /* one turn, one Undo: the step that fills the box is not a separate step to undo */
      const said0 = gate ? src0.replace(/^\s*((because|cause|cuz|since|well)\b[,:]?\s*|(i have |i've got |i got )?(another|a different|an other|other) reason( is)?\s*[:,.-]?\s*|(my|the) reason is\s*[:,]?\s*)+/i, '') || src0 : src0;
      if (need){ S.inputs[n.input.key] = said0.slice(0, 400); const k0 = S.said.length, h0 = S.hist.length; core.choose(S, need); if (S.hist.length > h0) S.hist.pop(); kept(S, k0); }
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
  const shortClaim = t => {
    const s = String(t || '').trim(); if (s.split(/\s+/).length <= 25) return s;
    const sents = s.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
    const pick = sents.find(x => x.split(/\s+/).length >= 4) || sents[0] || s, pw = pick.split(/\s+/);
    return pw.length <= 25 ? pick.replace(/[.!?]+$/, '') : pw.slice(0, 22).join(' ').replace(/[,;:]+$/, '') + '…';
  };
  function object(S, to, text, read, fill){
    const n0 = S.said.length;
    /* an answer of the reader's own that was already tested is not tested again: the question is asked again */
    if (to === 'OWN2'){
      const k = normReply(fill || text);
      if (k && (S.ownDone || []).indexOf(k) >= 0){
        mark(S); core.push(S); S.clar = null; S.log.push({k: 'a', t: text, read: null, how: 'own'}); logQ(S);
        const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Back to the question.'}].concat(e.b); return 'improv';
      }
      S.ownDone = (S.ownDone || []).concat([k]).slice(-20);
    }
    /* a long answer is quoted back by its first full sentence, so the question that tests it stays short */
    if (to === 'OWN2') S.inputs.ownans = shortClaim(fill || text).slice(0, 400);
    leftQ(S); mark(S); core.object(S, to); S.clar = null;
    S.log.push({k: 'a', t: text, read: read, how: to === 'OWN2' ? 'own' : 'object', src: fill || text}); kept(S, n0); logQ(S);
    return to === 'OWN2' ? 'own' : 'object';
  }
  function skip(S, text, read, say){ take(S, {t: read, to: 'SKIP', say: say}, text, read); return 'skip'; }
  function clarify(S, text, cands){
    /* a long list keeps its last answer, which is usually the way out ("Another religion", "Something else") */
    if (cands.length > 8) cands = cands.slice(0, 7).concat(cands.slice(-1));
    mark(S); core.push(S);
    S.log.push({k: 'a', t: text, read: null, how: 'clar'});
    S.clar = {text: text, c: cands};
    const ts = cands.map(c => '“' + bare(c.t) + '”');
    S.log.push({k: 'c', t: 'Do you mean ' + (ts.length > 1 ? ts.slice(0, -1).join(', ') + ' or ' + ts[ts.length - 1] : ts[0]) + '?', o: cands.map(c => bare(c.t))});
    return 'clarify';
  }
  /* a reply that only points at an answer by its place: "1", "option 3", "b", "the last one" */
  const OPTREF = /^(?:(?:option|number|answer|choice|#)\s*)?(?:\d{1,2}|[a-h])\s*[).]?$|^(?:the\s+)?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|last|1st|2nd|3rd|4th|5th|6th|7th|8th)(?:\s+(?:one|option|answer))?$/i;
  const ORD = {'1': 0, one: 0, first: 0, 'the first': 0, '2': 1, two: 1, second: 1, 'the second': 1, '3': 2, three: 2, third: 2, 'the third': 2, '4': 3, four: 3, fourth: 3, 'the fourth': 3, '5': 4, five: 4, fifth: 4, 'the fifth': 4, '6': 5, six: 5, sixth: 5, 'the sixth': 5, '7': 6, seven: 6, seventh: 6, 'the seventh': 6, '8': 7, eight: 7, eighth: 7, 'the eighth': 7, last: -1, 'the last': -1};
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
    /* a reply that is one reading's own words, or its opening sentence, is that reading ("Neither. I came to send it" is not a refusal of the list) */
    const nr = x => String(x).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(), fs = x => nr(String(x).split(/[.!?](?:\s|$)/)[0]);
    const ex = list.filter(x => nr(x.t) === nr(text)), fx = list.filter(x => fs(x.t) === nr(text));
    if (ex.length === 1) pick = ex[0];
    else if (fx.length === 1) pick = fx[0];
    else if (k >= 0) pick = list[k];
    else if (yn === 'yes') pick = list[0];
    else if (yn === 'no' && !cl.wide){
      S.clar = null; const opts = core.opts(S).filter(o => !o.raw);
      const r0 = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.wide = 1; S.clar.text = cl.text; S.clar.noread = true; return r0;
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
      if (real){ const rr = take(S, real, text, undefined, orig); for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ S.log[i].how = 'picked'; break; } return rr; }
    }
    /* "yes", "ok" or "lol" to a list of readings says nothing new: the same readings again, not a guess and not "your own words" */
    const said = match.clean(text);
    if (/^(yes|yeah|yep|yup|ya|yea|sure|ok|okay|k|no|nope|nah|maybe|perhaps|idk|i don'?t know|dunno|not sure|whatever)[.!?]*$/i.test(text.trim()) || FILLER.test(said) || HUH.test(said)){
      const wide = !cl.wide && /^(no|nope|nah|neither|none)[.!?]*$/i.test(text.trim()) && cl.c.length < core.opts(S).filter(o => !o.raw).length;
      const r = clarify(S, text, wide ? core.opts(S).filter(o => !o.raw).map(o => ({i: n.opts.indexOf(o), t: label(S, o)})) : cl.c);
      S.clar.tries = (cl.tries || 0) + 1; S.clar.text = orig; S.clar.wide = wide ? 1 : cl.wide; S.clar.noread = true; return r;
    }
    S.clar = null;
    /* None of the offered readings fit: read the reply as a fresh answer to the question itself. */
    if (!cl.fresh && !NEITHER.test(text) && text.toLowerCase() !== String(orig).toLowerCase()){
      const keep = S.log.length;
      S.fromClar = 1; const r = answer0(S, text); delete S.fromClar;
      for (let i = S.log.length - 1; i >= keep; i--) if (S.log[i].k === 'a'){ if (S.log[i].t === text) S.log[i].t = typed; break; }
      if (r !== 'clarify') return r;
      const same = S.clar && S.clar.c.length === cl.c.length && S.clar.c.every((x, j) => x.t === cl.c[j].t);
      if (!same){ S.clar.fresh = 1; S.clar.tries = cl.tries; return r; }
      S.log.splice(keep); S.hist.pop(); S.clar = null;
    }
    if (n.sec === 'start' || n.opts.some(o => NAV.test(String(o.t))) || !core.N.OWN2){
      const opts = core.opts(S).filter(o => !o.raw), other = opts.find(o => o.e);
      if (other) return take(S, other, text, undefined, orig);
      if (cl.tries){ const top = match.rank(orig, opts, o => label(S, o), hideObj(S)).local[0]; if (top) return take(S, top.o, text, undefined, orig); }
      const r = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.tries = (cl.tries || 0) + 1; S.clar.text = orig; return r;
    }
    /* the reader turned down every reading offered: their own words, not a guess for the model to read again.
       A reply too thin to quote back ("yep", "bro what") is not quoted: the question is asked again, for an answer in their own words */
    const thin = String(orig || '').trim().split(/\s+/).filter(w => /[a-z]{2}/i.test(w)).length < 3 || match.bare(orig) || match.bag(orig).size < 1;
    if (thin){ mark(S); core.push(S); S.log.push({k: 'a', t: text, read: null, how: 'own'}); logQ(S);
      const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Put it in your own words.'}].concat(e.b); return 'improv'; }
    S.objSure = true;
    return object(S, 'OWN2', text, null, orig);
  }
  function inInput(S, n, text){
    const need = n.opts.find(o => o.need === n.input.key);
    const alts = core.opts(S).filter(o => o !== need && !o.raw);
    const r = match.rank(text, alts, o => label(S, o), hideObj(S));
    if (r.exact) return take(S, r.exact, text);
    /* a bare yes, or a maybe, says nothing to quote back; a bare no is taken as "nothing" where the question has that answer */
    const pol = match.bare(text) ? match.polarity(text) : null, nothing = alts.find(o => /^(nothing|no)\b/i.test(label(S, o)));
    if (pol === 'no' && nothing) return take(S, nothing, text);
    if (pol === 'yes' || pol === 'mix' || pol === 'no'){
      mark(S); core.push(S); S.log.push({k: 'a', t: text, read: null, how: 'own'}); logQ(S);
      const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Put it in your own words.'}].concat(e.b); return 'improv';
    }
    /* a line the reader already said at an earlier question, said again here, answers that question and not this one:
       this one is asked again, once. The answer just before it doesn't count, since this question may be asking for it in a sentence. */
    const nr = normReply(text), before = S.log.filter(e => e.k === 'a').slice(0, -1);
    if (nr.split(' ').length >= 3 && !(S.againN && S.againN[S.cur]) && before.some(e => normReply(e.t) === nr)){
      S.againN = S.againN || {}; S.againN[S.cur] = 1;
      mark(S); core.push(S); S.log.push({k: 'a', t: text, read: null, how: 'own'}); logQ(S);
      const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Back to the question.'}].concat(e.b); return 'improv';
    }
    /* an objection already being answered here is not raised again over its own question */
    /* an objection that leads where one of this question's own answers leads is that answer, read in place */
    const here = new Set(core.opts(S).map(o => o.to));
    const a = r.local[0], b = r.local[1] || {s: 0}, g = r.global.filter(x => x.o.to !== S.cur && !here.has(x.o.to))[0];
    if (a && a.s >= 1.6 && a.s - b.s >= GAP) return take(S, a.o, text);
    if (g && g.s >= 1.0 && g.o.cat === 'About these questions' && !(a && a.s >= SURE)) return object(S, g.o.to, text, bare(g.o.t));
    /* the box already starts the sentence ("It still holds because"): don't repeat its last word ("because it is true") */
    const ph = String(n.input.ph || '').trim().split(/\s+/).pop() || '', lead = new RegExp('^\\s*' + ph.replace(/[^a-z]/gi, '') + '\\b[,:]?\\s+', 'i');
    S.inputs[n.input.key] = (ph && /^[a-z]+$/i.test(ph) && ph.length > 2 ? text.replace(lead, '') : text).slice(0, 400);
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
    /* a sentence about something else ("I keep praying and nothing happens") is no list of words: the question is asked again, once */
    if (!got.length && /\b(i|i'm|im|me|my|we|you|he|she|they)\b/i.test(text) && text.trim().split(/\s+/).length >= 4 && !(S.againN && S.againN[S.cur])){
      S.againN = S.againN || {}; S.againN[S.cur] = 1;
      mark(S); core.push(S); S.log.push({k: 'a', t: text, read: null, how: 'own'}); logQ(S);
      const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Back to the question.'}].concat(e.b); return 'improv';
    }
    if (!got.length){
      /* a list of the reader's own words ("creator, judge, love") is kept; a sentence that names none of these words is not a list of words */
      const parts = text.split(/,|;|\band\b|\//i).map(x => x.trim().replace(/[.!?]+$/, '')).filter(Boolean);
      if (none && (!parts.length || parts.some(x => x.split(/\s+/).length > 4))) return take(S, none, text);
      got = parts.filter(x => x.length <= 40).slice(0, 8);
    }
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
  const NUMW = {zero: 0, none: 0, one: 1, two: 2, three: 3, four: 4, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, half: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, five: 5, fifteen: 15, twentyfive: 25, 'fifty fifty': 50};
  function typedNumber(text){
    const t = text.toLowerCase().replace(/-/g, ' ');
    const ten = t.match(/(\d{1,2}(?:\.\d+)?)\s*(?:\/|out of|of)\s*10\b(?!0)/);
    if (ten) return Math.min(100, Math.round(Number(ten[1]) * 10));
    const m = t.match(/(\d{1,3})(\.\d+)?\s*(%|percent|out of (100|a hundred)|\/ ?100)?/);
    if (m){ const v = Number(m[1] + (m[2] || '')); if (!m[3] && v <= 10 && !/%|percent/.test(t)) return Math.min(100, Math.round(v * 10)); return Math.min(100, Math.round(v)); }
    const wt = t.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten) (?:out )?of ten\b/);
    if (wt) return NUMW[wt[1]] * 10;
    if (/fifty ?fifty|50 ?\/ ?50|coin ?flip/.test(t)) return 50;
    let v = 0, hit = false; t.split(/\s+/).forEach(w => { if (w in NUMW){ v += NUMW[w]; hit = true; } });
    if (hit && v > 0 && v <= 10 && !/%|percent|hundred/.test(t)) v *= 10;
    return hit ? Math.min(100, v) : null;
  }
  function byNumber(S, text, opts){
    const vals = opts.map(o => { const m = label(S, o).match(/^(?:about )?(less than |under |more than |over )?(\d{1,3})\b/i); if (!m) return null; let v = Number(m[2]); if (/less|under/i.test(m[1] || '')) v -= 15; if (/more|over/i.test(m[1] || '')) v += 15; return {o, v}; }).filter(Boolean);
    if (vals.length < 2) return null;
    let n = typedNumber(text); if (n === null) return null; if (/less than|under|below|lower than/i.test(text)) n -= 15; if (/more than|over|above|at least/i.test(text)) n += 5;
    /* any number short of 100 admits some doubt, so it never reads as 100 out of 100 */
    const pool = n < 100 && vals.some(x => x.v < 100) ? vals.filter(x => x.v < 100) : vals;
    let best = null; pool.forEach(x => { if (!best || Math.abs(x.v - n) < Math.abs(best.v - n)) best = x; });
    return best.o;
  }
  function reasonHit(S, text){
    const H = core.N.H0; if (!H || S.cur === 'H0' || NAMING.has(S.cur)) return null;
    const pool = H.opts.filter(o => o.wall && (!o.show || S.vars[o.show]) && !(o.hide && S.vars[o.hide]));
    const r = match.rank(text, pool, o => label(S, o));
    const a = r.local[0], b = r.local[1] || {s: 0};
    if (!a || a.s < 2.0 || a.s - b.s < 0.4) return null;
    if (S.lane && bare(label(S, a.o)).indexOf(S.lane.what) === 0) return null;
    /* a reason whose questions the reader is already in is not offered as a way out to itself */
    const to = core.N[a.o.to], here = core.N[S.cur];
    if (a.o.to === S.cur || (to && here && to.sec === here.sec)) return null;
    /* nor is a reason already talked through: its questions would only start over */
    if (S.seen[a.o.to] || (S.walls && S.walls[a.o.wall])) return null;
    return a.o;
  }
  const UNDO = /^(undo|go back|back|wait,? go back|take (that|it) back)[.!]?$/i;
  /* a protest about the last reading takes it back, the same as Undo */
  const DIDNT = /^(no,? )?(i (didn'?t|did not|never) (say|mean|write|type) (that|this|it)|that'?s not what i (said|meant|wrote)|that is not what i (said|meant)|not what i (said|meant)|you (misread|misunderstood|got) (me|that|it)( wrong)?|you got it wrong|that'?s not me|those aren'?t my words|that isn'?t what i said|i didn'?t mean that)[.!]*$/i;
  const HELP = /^(help|help me|how does this work\??|how do i (use|answer) this\??|instructions|what do i do\??|what am i supposed to (do|say|type)\??|who (made|built|wrote|runs) (this|you|this site)\??|who are you\??|what are you\??|what is this( site| thing| place)?\??|what's this\??|(is this|are you)( a| an)? (bot|ai|robot|chatbot|chatgpt|computer|program|machine|real person|human|person)\??|what is the point( of this)?\??|what's the point( of this)?\??|(do|will|does this|does it) (you )?(save|store|keep|record|log) (this|that|it|my answers|my data|what i (say|type|write))\??|what happens to (my answers|my data|what i (say|type|write))\??|(is|are) (this|my answers) (private|saved|stored|anonymous|recorded)\??|who (sees|can see|reads|can read) (this|my answers)\??|(can i )?(talk|speak) to a (real )?(person|human)\??|is there a (real )?(person|human)( here| reading this| on the other end)?\??)[.!]?$/i;
  const RESTART = /^(start over|restart|reset|begin again|start again|clear( my answers| everything)?|new game)[.!]?$/i;
  const HUH = /^(i already answered (that|this)|you already asked (that|this)|(can you )?repeat( the question)?\??|say (that|it) again\??|again\??|what was the question\??|what\??|huh\??|what do you mean\??|what does (that|this|it) mean\??|what('?s| is) that( mean)?\??|what are you asking\??|what is (this|the) question( asking)?\??|can you explain( that| this)?\??|explain (that|this|please)[.?]?|i'?m confused[.?]?|confused[.?]?|that makes no sense[.?]?|what are you talking about\??|i don'?t understand( the question)?[.?]?|i don'?t get it[.?]?|what\?+|\?+|explain[.?]?|meaning\??|options\??|what are (the|my) options\??|choices\??|give me (the )?(options|choices)[.?]?)$/i;
  const FILLER = /^(lol+|lmao+|haha+|hah|ha|ok+|okay|k+|cool|nice|wow|hmm+|um+|uh+|interesting|good question|great question|idc|meh|sure whatever|whatever|\.+|!+|[^a-z0-9]+)$/i;
  const IDENT = /^(i am|i'm|im) (a |an )?(christian|catholic|protestant|baptist|methodist|lutheran|presbyterian|pentecostal|evangelical|orthodox|mormon|lds|jehovah'?s witness|muslim|sunni|shia|jew|jewish|hindu|sikh|buddhist|jain|wiccan|pagan|satanist|deist|pantheist|atheist|agnostic|believer|pastor|priest|minister|imam|rabbi|monk|nun|deacon|elder|missionary)[.!]?$/i;
  const PASS = /^(skip|pass|next|skip (it|this|this one|that)|i pass|next question|i won'?t answer( that| this)?|no comment|i'?d rather not say|rather not say)[.!]?$/i;
  /* a religion said in passing ("raised catholic") is kept, so later questions name the right book and people, even on paths that never asked */
  const RAISED = /\b(raised|brought up|grew up|born and raised|born|was|i'?m|i am|used to be)\b(?:\s+\w+){0,3}?\s+(catholic|christian|baptist|methodist|lutheran|presbyterian|pentecostal|evangelical|adventist|orthodox|mormon|lds|jehovah'?s witness|muslim|jewish|hindu|sikh)\b/i;
  function volunteer(S, text){
    if ((S.vars.fam && S.vars.fam !== 'other') || S.vars.sik || S.vars.bud || S.vars.bah || /^T_(REL|XN|OTH)$|^TX_|^T0$/.test(S.cur) || !core.N.T_REL) return;
    const m = String(text).match(RAISED); if (!m) return;
    const pickIn = (id, w) => { const N0 = core.N[id]; if (!N0) return null; const r = match.rank(w, N0.opts, o => o.t); return r.exact || (r.local[0] && r.local[0].al ? r.local[0].o : null); };
    const o1 = pickIn('T_REL', m[2]); if (!o1) return;
    const apply = o => { if (o && o.set) Object.keys(o.set).forEach(k => { if (!/^(certline)$/.test(k)) S.vars[k] = o.set[k]; }); };
    apply(o1);
    if (o1.to === 'T_XN'){ const o2 = pickIn('T_XN', m[2]) || core.N.T_XN.opts.find(o => o.e); apply(o2); }
  }
  /* a reply that already answers the follow-up ("fear of hell" to "What is your biggest reason?" then "Which is it?") answers it too */
  function carry(S, text, from, depth){
    const n = core.N[S.cur]; if (!n || n.input || n.chips || n.pick || n.sec === 'objection' || n.flags.indexOf('terminal') >= 0) return;
    const opts = core.opts(S).filter(o => !o.raw); if (opts.some(o => /^(yes|no)\.?$/i.test(String(o.t).trim()))) return;
    /* the answer the reply was just read as says nothing about the follow-up that splits it: "It is how I live. I don't claim to know." answers
       "Do you hold that it is true?" only with what the reader wrote around it */
    let last = null; for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ last = S.log[i]; break; }
    if (last && last.read && !depth){ const ct = ' ' + match.clean(text) + ' ', cl = match.clean(last.read);
      if (cl.split(' ').length >= 3 && ct.indexOf(' ' + cl + ' ') >= 0){ text = ct.replace(' ' + cl + ' ', ' ').trim(); if (match.bag(text).size < 2) return; } }
    const r = match.rank(text, opts, o => label(S, o), hideObj(S)), a = r.local[0], b = r.local[1] || {s: 0};
    if (r.pure || match.bag(text).size < 2) return;
    /* a distinctive phrase from the reply (two words or more, or one long word like "synchronicities") names the follow-up answer */
    const said = ' ' + String(text).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    const named = o => [o.also, o.only].filter(Boolean).join(',').split(',').map(x => x.trim().toLowerCase()).some(x => (x.split(' ').length >= 2 || x.length >= 8) && said.indexOf(' ' + x + ' ') >= 0);
    /* a named phrase needs less of a lead when no other answer has a phrase of its own in the reply */
    const pick = a && a.al && (a.s - b.s >= 1 && ((a.alLen || 0) >= 2 && (a.alCov || 0) >= 0.3 || named(a.o)) || a.s - b.s >= 0.5 && !b.al && named(a.o) || a.s - b.s >= 0.3 && named(a.o) && (a.alLen || 0) >= (b.alLen || 0) + 2) ? a.o : null;
    if (!pick || pick.e) return;
    for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'q'){ S.log[i].hidden = true; break; }
    const was = S.cur, h0 = S.hist.length, ln = S.logn;
    take(S, pick, text);
    /* one turn, one Undo: the follow-up answered for the reader is undone with the reply that answered it */
    while (S.hist.length > h0) S.hist.pop();
    S.logn = ln;
    for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ S.log[i].how = 'carry'; break; }
    /* "back to the question I left" goes to the question the reader saw, not the one answered for them */
    if (from && S.stack.length && S.stack[S.stack.length - 1] === was) S.stack[S.stack.length - 1] = from;
    /* a reply can answer one more follow-up ("synchronicities": signs, then "I get signs") */
    if ((depth || 0) < 1 && S.cur !== was && !S.clar) carry(S, text, from, (depth || 0) + 1);
  }
  function answer(S, raw){
    const shown = String(raw).replace(/\s+/g, ' ').trim(); if (!shown) return 'empty';
    delete S.objSure;
    volunteer(S, shown);
    const text = shown.replace(/🙏/g, ' amen ').replace(/👍|✅|💯|✔️|☑️|✝️?|☦️?|☪️?|🕉️?|✡️?|🛐|📿/g, ' yes ').replace(/👎|❌|🚫/g, ' no ').replace(/🤷(\u200d[\u2640\u2642]\ufe0f?)?/g, " I don't know ").replace(/\s+/g, ' ').trim() || shown;
    const before = S.cur, r = answer0(S, text);
    if (text !== shown) for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ if (S.log[i].t === text) S.log[i].t = shown; break; }
    if (r === 'take' && S.cur !== before && !S.clar) carry(S, text, before);
    return r;
  }
  function answer0(S, text){
    const n = core.N[S.cur], ct = match.clean(text);
    const nrm = x => String(x).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    let exactOpt = core.opts(S).find(o => !o.raw && nrm(label(S, o)) === nrm(text));
    /* the opening sentence of exactly one answer ("Neither" for "Neither. I came to send it to someone who believes.") */
    const plainYN = core.opts(S).some(o => /^(yes|no)\.?$/i.test(String(o.t).trim())) && /^(yes|no)$/.test(match.polarity(text) || '');
    if (!exactOpt && nrm(text) && !plainYN){ const f1 = core.opts(S).filter(o => !o.raw && nrm(String(label(S, o)).split(/[.!?](?:\s|$)/)[0]) === nrm(text)); const aliased = core.opts(S).some(o => o !== f1[0] && [o.also, o.only].some(L => L && String(L).split(',').some(x => nrm(x) === nrm(text)))); if (f1.length === 1 && !aliased && nrm(label(S, f1[0])) !== nrm(text)) exactOpt = f1[0]; }
    if (exactOpt && !n.input && !n.chips && !S.clar) return take(S, exactOpt, text);
    if (HELP.test(ct)) return 'help';
    if (RESTART.test(ct)) return 'restart';
    if (UNDO.test(ct)){
      if (S.stack.length && !S.clar){ mark(S); core.ret(S); S.log.push({k: 'a', t: text, read: 'Back to the question I left', how: 'ret'}); logQ(S); return 'ret'; }
      return 'undo';
    }
    if (DIDNT.test(ct) && S.hist.length) return 'undo';
    if (n.flags.indexOf('terminal') >= 0) return inEnd(S, text);
    if (S.clar) return inClar(S, text);
    if (HUH.test(ct) && (n.input || n.chips || n.pick)){
      const os = core.opts(S).filter(o => !o.raw), rr = clarify(S, text, os.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.noread = true; return rr;
    }
    if (n.input) return inInput(S, n, text);
    if (n.chips) return inChips(S, n, text);
    if (n.pick) return inPick(S, n, text);
    const opts = core.opts(S).filter(o => !o.raw);
    /* the answers aren't on the screen, so a place among them points at nothing: they are shown now, where a number does pick one.
       A number on a question whose answers are numbers ("90") is that number. */
    if (OPTREF.test(String(text).trim()) && !byNumber(S, text, opts)){ const rr = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.noread = true; return rr; }
    /* a long reply that ends on its own verdict ("..., so no, I wasn't taught that") is that plain yes or no */
    const tailv = ct.split(/\s+/).length >= 4 && ct.match(/(?:[,.;:]\s*|\bso\s+)(yes|yeah|yep|yup|no|nope|nah)(?:[,.!]+\s*|\s+(?=(?:i|it|that|this|we|they|he|she|you)\b)|\s*$)((?:[^\s,.;]+\s*){0,7})[.!]*\s*$/i);
    /* "Not a creator god, no. I'm Buddhist": words after the no that name one of the fuller answers are not a plain no */
    const tailNamed = tailv && (tailv[2] || '').trim() && (() => { const r1 = match.rank(tailv[2], core.opts(S).filter(o => !o.raw && !/^(yes|no)\.?$/i.test(String(label(S, o)).trim())), o => label(S, o)); return !!(r1.local[0] && r1.local[0].al); })();
    if (tailv && !tailNamed && !/\b(but|though|although|except)\b/i.test(tailv[2] || '')){
      const want = /^(no|nope|nah)$/i.test(tailv[1]) ? /^no\.?$/i : /^yes\.?$/i, plain = core.opts(S).find(o => !o.raw && want.test(String(label(S, o)).trim()));
      if (plain) return take(S, plain, text);
    }
    /* "not really, my church always said bring your questions" opens on its answer and explains it: read the opening */
    const opener = ct.split(/\s+/).length >= 4 && ct.match(/^(yes|yeah|yep|yup|ya|yea|sure|of course|absolutely|definitely|certainly|no|nope|nah|not really|not at all|never|absolutely not|of course not|definitely not)(?:[,.!:;-]+\s*|\s+(?=(?:i|it|they|we|he|she|my|our|you|that|this|there)\b))(.+)$/i);
    const better = opener && (() => { const r1 = match.rank(text, core.opts(S).filter(o => !o.raw), o => label(S, o), hideObj(S)), x1 = r1.local.find(x => x.al && !/^(yes|no)\b/i.test(String(label(S, x.o)).trim()) && x.s >= 2.5); if (x1) S.better = x1.o; return !!x1; })();
    if (better && S.better){ const o = S.better; delete S.better; return take(S, o, text); }
    delete S.better;
    if (opener && !better && !/\b(but|though|although|except|used to|anymore|no longer|sometimes|kind of|sort of)\b/i.test(opener[2])){
      const no = /^(no|nope|nah|not really|not at all|never|absolutely not|of course not|definitely not)$/i.test(opener[1]);
      const pol = no ? /^no\b/i : /^yes\b/i, firsts = core.opts(S).filter(o => !o.raw && pol.test(String(label(S, o)).trim()));
      const plain = firsts.find(o => /^(yes|no)\.?$/i.test(String(label(S, o)).trim()));
      if (plain){
        const rb = match.bag(opener[2]); let best = null, bs = 0;
        firsts.filter(o => o !== plain).forEach(o => { const ex = match.bag(String(label(S, o)).replace(/^\s*(yes|no)\b[,.!]*/i, '')); let h = 0; ex.forEach(w => { if (rb.has(w)) h++; }); if (h > bs){ bs = h; best = o; } });
        return take(S, bs >= 2 ? best : plain, text);
      }
    }
    const lead = ct.match(/^(yes|yeah|yep|yup|ya|yea|of course|absolutely|definitely|no|nope|nah)\b[,.!]*\s+(.+)$/i);
    const IDENTL = new RegExp(IDENT.source.replace('[.!]?$', '\\b'), 'i');
    if (lead && (IDENTL.test(lead[2]) || /^(alhamdulillah|amen|praise (god|the lord|jesus|allah|be)|hallelujah|thank god|thank the lord|god is good|inshallah|insha allah|mashallah|subhanallah|god bless|bless(ed)? be)\b/i.test(lead[2]))){
      const want = /^(no|nope|nah)$/i.test(lead[1]) ? /^no\.?$/i : /^yes\.?$/i, plain = core.opts(S).find(o => !o.raw && want.test(String(label(S, o)).trim()));
      if (plain && !(/^(no|nope|nah)$/i.test(lead[1]) && !/atheist|agnostic|none|nothing|no religion|not religious/i.test(lead[2]) && IDENTL.test(lead[2]))) return take(S, plain, text);
    }
    const ident = IDENT.test(ct) && !/^T_(REL|XN|OTH)$|^TX_REL$/.test(S.cur);
    const gib = !match.known(ct) || !/[a-z0-9]/i.test(ct);
    /* "I'm an atheist" is an identity, and still a plain answer when an answer's own words say it */
    if (ident && !gib){
      const r0 = match.rank(text, opts, o => label(S, o), hideObj(S)), a0 = r0.local[0], b0 = r0.local[1] || {s: 0};
      if (r0.exact) return take(S, r0.exact, text);
      if (a0 && a0.al && a0.s >= 2.5 && a0.s - b0.s >= 1.5) return take(S, a0.o, text);
    }
    if (HUH.test(ct) && !/^(i already answered|you already asked)/i.test(ct) && opts.every(o => /^(yes|no|i don'?t know|i'?m not sure|not sure|maybe)\b/i.test(String(label(S, o)).trim()))) return explain(S, text);
    if (HUH.test(ct) || FILLER.test(ct) || ident || gib){
      const rr = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)})));
      /* nothing in "lol", "huh?" or "..." for a reader to read: ask, without the model */
      if (S.clar && (HUH.test(ct) || FILLER.test(ct) || !/[a-z0-9]/i.test(ct))) S.clar.noread = true;
      return rr;
    }
    if (PASS.test(ct) && n.sec !== 'start') return skip(S, text, 'I won’t answer this one', 'Asked "{leftq}", I passed.');
    const r = match.rank(text, opts, o => label(S, o), hideObj(S));
    if (r.exact) return take(S, r.exact, text);
    if (r.twins) return clarify(S, text, r.twins.map(o => ({i: n.opts.indexOf(o), t: label(S, o)})));
    const num = byNumber(S, text, opts); if (num) return take(S, num, text);
    /* an objection already being answered here is not raised again over its own question */
    /* an objection that leads where one of this question's own answers leads is that answer, read in place */
    const here = new Set(core.opts(S).map(o => o.to));
    const a = r.local[0], b = r.local[1] || {s: 0}, g = r.global.filter(x => x.o.to !== S.cur && !here.has(x.o.to))[0];
    /* Long or hedged answers that the matcher only half covers are left to the model (or a question back). */
    const nw = ct.trim().split(/\s+/).length;
    const shaky = !!a && !a.exact && !(r.pure && a.pol) && (
      (a.al && nw >= 5 && Math.max(a.alCov || 0, (a.alSum || 0) * 0.8) < 0.3 && !(a.jac >= 0.5 || a.pre)) ||
      (!a.al && !(a.pol && r.pol) && a.s < 1.6 && nw >= 4 && !(a.jac >= 0.5 || a.pre)) ||
      /* a single shared word, with other words in the reply that the answer never uses ("I want to die" and "rose from the dead"), is not a reading */
      (!a.al && !a.exact && !(a.pol && r.pol) && !a.pre && a.s < 3.5 && (() => { const rb = match.bag(text), lb = match.bag(label(S, a.o)); let h = 0; rb.forEach(w => { if (lb.has(w)) h++; }); return h === 1 && rb.size >= 2; })()) ||
      /* one shared word in a long reply ("I don't want to die" and "rose from the dead") is not a reading */
      (!a.al && !a.exact && nw >= 4 && a.jac < 0.2 && a.s < 3.5 && !a.pre) ||
      /* a reply that says not or never, read by its other words onto an answer that says neither */
      (!a.exact && !a.pol && !(a.al && (a.alCov || 0) >= 0.5) && match.neg(ct) && !match.neg(label(S, a.o))) ||
      (nw >= 4 && (() => { const m = ct.match(/\b(but|though|although|except|anymore|used to|no longer)\b/i); return !!m && label(S, a.o).toLowerCase().indexOf(m[1].toLowerCase()) < 0; })()));
    const sure = a && a.s >= SURE && a.s - b.s >= GAP && !shaky;
    /* At the reasons question, a reason already talked through gets asked about again, not filed as something new. */
    if (S.cur === 'H0' && !sure && !r.exact){
      /* once, not over and over: a reason already asked about again is not asked about a third time */
      const hidden = n.opts.filter(o => o.wall && S.walls[o.wall] && !S.vars['held_' + o.wall] && (!o.show || S.vars[o.show]));
      const h = hidden.length ? match.rank(text, hidden, o => label(S, o)).local[0] : null;
      if (h && (h.exact || (h.al && h.s >= 2.5) || h.s >= 3) && (!a || h.s - a.s >= 1)){
        const what = label(S, h.o).split(/[.!?] /)[0].replace(/[.!?]+$/, '');
        S.vars['held_' + h.o.wall] = '1';
        return take(S, {t: 'That reason still holds for me.', to: 'LHD1', set: {lanewhat: what}}, text, 'That reason still holds for me');
      }
    }
    if (g && g.strong && g.s >= 0.8 && (!sure || (g.alias && a.s < 2.5 && !a.pol && !a.al) || (g.aliasLen >= 2 && g.aliasLen > ((a && a.alLen) || 0) && !(a && (a.jac >= 0.6 || a.pre || (a.pol && /^\s*(yes|yeah|yep|yup|no|nope|nah)\s*([,.!;:]|$)/i.test(ct) && (g.aliasCov || 0) < 0.6) || (a.al && (a.alCov >= (g.aliasCov || 0) || (a.s >= 3.2 && a.s - b.s >= 2 && (g.aliasCov || 0) < 0.8)))))))) { /* a reply that plainly raises an objection, and answers the question itself weakly or not at all, is that objection: no need for the model */
 S.objSure = !!(g.alias && ((g.aliasLen || 0) >= 2 && ((g.aliasCov || 0) >= 0.4 || (g.aliasSum || 0) >= 0.45 || S.fromClar) || g.s >= 1.05 && (!a || a.s < 2.0))); delete S.fromClar; return object(S, g.o.to, text, bare(g.o.t)); }
    /* a reply that raises an objection already talked through is neither filed as "something else" nor read onto a weak answer: the likeliest answers are shown */
    if (!sure && !r.exact && !g){
      const sp = match.rank(text, [], o => label(S, o), o => hideBase(S)(o) || !spent(S, o)).global[0];
      if (sp && sp.strong && sp.s >= 0.8){ const c = r.local.slice(0, 3).map(x => ({i: n.opts.indexOf(x.o), t: label(S, x.o)})); if (c.length) return clarify(S, text, c); }
    }
    if (r.mix && !opts.some(o => /^(yes|no)\b/i.test(label(S, o)))) return clarify(S, text, r.local.slice(0, 4).map(x => ({i: n.opts.indexOf(x.o), t: label(S, x.o)})));
    if (sure) return take(S, a.o, text);
    if (r.unk && r.pure && n.sec !== 'start') return skip(S, text, 'I don’t know enough to answer it', 'Asked "{leftq}", I didn’t know enough to answer.');
    /* a bare yes or no to a question that isn't yes-or-no says nothing to read: show the answers, without asking the model to guess */
    if (r.pure && (r.pol === 'yes' || r.pol === 'no') && !g && whQ(asked(S))){ const rr = clarify(S, text, opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.noread = true; return rr; }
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
    /* example wordings for the model: the ones the reply itself uses come first */
    const said = ' ' + String(text).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    /* to keep the model's reading fast, only the likeliest answers carry general examples; any answer whose wordings the reply uses carries those */
    const near = new Set(match.rank(text, core.opts(S).filter(o => !o.raw), o => label(S, o), hideObj(S)).local.slice(0, 5).map(x => x.o));
    const like = o => { const all = [o && o.also, o && o.only].filter(Boolean).join(',').split(',').map(x => x.trim()).filter(Boolean);
      const hit = all.filter(x => x.length > 2 && said.indexOf(' ' + x.toLowerCase() + ' ') >= 0).sort((a, b) => b.length - a.length);
      return [...new Set(hit.slice(0, 3).concat(near.has(o) ? all.slice(0, 3) : []))].slice(0, 5); };
    if (S.clar) answers = S.clar.c.map(c => ({c, t: bare(c.t), f: c.t, like: c.i != null && core.N[S.cur].opts[c.i] ? like(core.N[S.cur].opts[c.i]) : []}));
    else {
      answers = opts.map(o => ({o, t: bare(label(S, o)), f: label(S, o), like: like(o)}));
      const r = match.rank(text, opts, o => label(S, o), hideObj(S));
      r.global.forEach(g => objs.push({to: g.o.to, t: bare(g.o.t), f: g.o.t, like: like(g.o)}));
      const rh = reasonHit(S, text); if (rh && !objs.some(x => x.to === rh.to)) objs.push({to: rh.to, t: bare(label(S, rh)), f: label(S, rh), like: like(rh)});
    }
    let prev = null; const qs = S.log.filter(e => e.k === 'q'), as = S.log.filter(e => e.k === 'a');
    if (qs.length > 1 && as.length){ const pq = qs[qs.length - 2], pb = pq.b.filter(b => b.k === 'p'); prev = {q: pb.length ? pb[pb.length - 1].t : '', a: as[as.length - 1].t}; }
    return {q: asked(S), answers, objs, prev};
  }
  /* when the reading is only a guess and nothing better is available: ask, with the likeliest readings to tap */
  function asking(S, text){
    const n = core.N[S.cur], opts = core.opts(S).filter(o => !o.raw);
    const r = match.rank(text, opts, o => label(S, o), hideObj(S));
    /* with nothing in the reply to go on, every answer is offered, not the first two */
    const weak = !r.local[0] || r.local[0].s < 0.5;
    const c = (weak ? r.local.slice().sort((x, y) => x.i - y.i) : r.local.slice(0, 3).filter((x, j) => j < 2 || x.s > 0.3)).map(x => ({i: n.opts.indexOf(x.o), t: label(S, x.o)}));
    const here = new Set(core.opts(S).map(o => o.to)), g = r.global.filter(x => x.o.to !== S.cur && !here.has(x.o.to))[0]; if (g && g.s >= 0.8) c.push({obj: g.o.to, t: g.o.t, cat: g.o.cat});
    const rr = clarify(S, text, c.length ? c : opts.map(o => ({i: n.opts.indexOf(o), t: label(S, o)}))); S.clar.noread = true; return rr;
  }
  function applyRead(S, text, ctx, res){ return applyRead0(S, text, ctx, res); }
  const process_short = true;
  function applyRead0(S, text, ctx, res){
    const n = core.N[S.cur], all = ctx.answers.concat(ctx.objs), pick = res.pick ? all[res.pick - 1] : null;
    const relabel = r => { for (let i = S.log.length - 1; i >= 0; i--) if (S.log[i].k === 'a'){ S.log[i].t = text; break; } return r; };
    if (S.clar){
      /* a new reply that shares nothing with the reading the model chose from the list, and would be saved as the reader's line, is not that reading */
      if (pick && pick.c && !pick.c.obj && match.bag(text).size >= 4){
        const o = n.opts[pick.c.i], lb = match.bag(String(pick.c.t)); let hit = 0; match.bag(text).forEach(w => { if (lb.has(w)) hit++; });
        if (o && o.say && !hit) return null;
      }
      if (pick && pick.c) return relabel(inClar(S, pick.c.t));
      return null;
    }
    if (pick){
      /* the model chose an answer that shares nothing with the reply and would be saved as their line: confirm it first */
      /* a longer reply that shares nothing with the answer the model chose is checked too: it may be about something else */
      const offTopic = pick.o && !pick.o.say && !pick.o.e && match.bag(text).size >= (process_short ? 2 : 4) && !match.polarity(text);
      if (pick.o && (pick.o.say || pick.o.e || offTopic) && !/^(yes|no)\.?$/i.test(String(pick.t).trim()) && match.bag(text).size >= 2){
        /* typos are read through ("i was riased to bleieve" shares its words with "I was raised to believe") */
        const fixed = match.clean ? match.clean(text) : text;
        const rb = new Set([...match.bag(text), ...match.bag(fixed)]), lb = match.bag(String(label(S, pick.o)).replace(/^\s*(yes|no)\b[,.!]*/i, '')); let hit = 0; lb.forEach(w => { if (rb.has(w)) hit++; });
        const said = ' ' + String(text + ' | ' + fixed).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ') + ' ', al = [pick.o.also, pick.o.only].filter(Boolean).join(',').split(',').map(x => x.trim().toLowerCase()).filter(x => x.length > 2);
        /* "For another reason" with a reason in the reply is the reply's own meaning, and so is an answer whose next question the reply already answers */
        const gateway = /\b(another|other|different)\b[^.]*\breasons?\b/i.test(String(pick.t)) && rb.size >= 3;
        const ahead = (() => { const N2 = core.N[pick.o.to]; if (!N2 || N2.input || N2.chips) return false; const S2 = JSON.parse(JSON.stringify(S)); S2.cur = pick.o.to; const r2 = match.rank(text, core.opts(S2).filter(o => !o.raw), o => label(S2, o)); const t2 = r2.local[0]; return !!(r2.exact || (t2 && t2.al && (t2.alCov || 0) >= 0.25)); })();
        if (!hit && !gateway && !ahead && !al.some(x => said.indexOf(' ' + x + ' ') >= 0)){
          /* a catch-all for an unrelated reply: show the answers this question takes, instead of asking about the catch-all */
          const list = pick.o.e ? core.opts(S).filter(o => !o.raw).map(o => ({i: n.opts.indexOf(o), t: label(S, o)})) : [{i: n.opts.indexOf(pick.o), t: label(S, pick.o)}];
          const rr = clarify(S, text, list); S.clar.noread = true; return rr;
        }
      }
      /* a plain Yes or No read from a longer reply with no yes or no in it is a guess: ask instead */
      if (pick.o && /^(yes|no)\.?$/i.test(String(pick.t).trim()) && match.bag(text).size >= 4 && !match.polarity(text)){
        const al2 = [pick.o.also, pick.o.only].filter(Boolean).join(',').split(',').map(x => x.trim().toLowerCase()).filter(x => x.length > 2), said2 = ' ' + String(text).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ') + ' ';
        if (!al2.some(x => said2.indexOf(' ' + x + ' ') >= 0)) return asking(S, text);
      }
      if (pick.o){ const before = S.cur, rr = take(S, pick.o, text); if (rr === 'take' && S.cur !== before && !S.clar) carry(S, text, before); return rr; }
      return object(S, pick.to, text, pick.t);
    }
    const mb = (res.maybe || []).map(m => all[m - 1]).filter(Boolean);
    if (mb.length >= 2) return clarify(S, text, mb.map(x => x.o ? {i: n.opts.indexOf(x.o), t: label(S, x.o)} : {obj: x.to, t: x.t}));
    if (res.gist && n.sec !== 'start' && core.N.OWN2) return object(S, 'OWN2', text, null, res.gist);
    return null;
  }
  /* ---------- the trained questioner's own questions ----------
     When no listed answer fits, the model asks its own question on the reader's words. The reader's words are saved as their line,
     the reply to that question goes back to the model, and after a few turns (or when the model says so) the main question returns. */
  const OWN_MAX = 3, AGAIN = 'Could you say that another way?';
  function lineOf(q){ let l = String(q).replace(/\s+/g, ' ').trim().replace(/[,;:\s]+$/, ''); if (!l) return ''; l = l.charAt(0).toUpperCase() + l.slice(1); return /[.!?]$/.test(l) ? l : l + '.'; }
  function improv(S, text, ask, quote){
    const own = S.own, mainQ = own ? own.main : asked(S);
    /* only a question is ever asked: anything said before it ("Hello.", "I'm not questioning God; ...") is dropped */
    if (ask !== AGAIN){
      const segs = String(ask).trim().split(/(?<=[.;!])\s+(?=[A-Z"'])/);
      const abbr = /\b(st|mr|mrs|ms|dr|mt|jr|sr|vs|no|gen|rev|matt|rom|ps|prov|isa|gal|eph|heb|jn|lk|mk|ch|vv?|e\.g|i\.e)\.$/i;
      if (segs.length > 1 && /\?\s*$/.test(segs[segs.length - 1]) && segs.slice(0, -1).every(x => x.split(/\s+/).length >= 2 && !/\?/.test(x) && !abbr.test(x))) ask = segs[segs.length - 1].trim();
    }
    /* a question back that only says the question just asked over again is that question again, not a new talk */
    const words = t => String(t || '').toLowerCase().replace(/^\s*(then|so|and|but|now|okay|ok)\b,?\s*/, '').replace(/[^a-z0-9' ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    const FILL = new Set(['that', 'this', 'it', 'then', 'so', 'really', 'actually', 'now', 'just']);
    if (ask !== AGAIN){ const A = new Set(words(ask)), B = new Set(words(own ? own.q : mainQ)); let h = 0; A.forEach(w => { if (B.has(w)) h++; });
      const diff = [...A].filter(w => !B.has(w)).concat([...B].filter(w => !A.has(w))).filter(w => !FILL.has(w));
      if (A.size && B.size && (h / Math.max(A.size, B.size) >= 0.85 || (!diff.length && Math.min(A.size, B.size) >= 3))) ask = AGAIN; }
    /* inside a talk, a question already asked again once is not asked a third time: the talk ends, and the reader is taken back */
    if (ask === AGAIN && own && own.again) return ownBack(S, text);
    mark(S); core.push(S); S.clar = null;
    S.log.push({k: 'a', t: text, read: null, how: 'own'});
    if (ask === AGAIN){
      if (!own){ S.againN = S.againN || {}; S.againN[S.cur] = (S.againN[S.cur] || 0) + 1; }
      else own.again = (own.again || 0) + 1;
      /* a sentence that says something, but not to this question, gets the question again; only a reply that can't be read is asked to say it another way */
      const real = String(text).trim().split(/\s+/).filter(w => /[a-z]{2}/i.test(w)).length >= 3;
      if (real && own) S.log.push({k: 'q', id: S.cur, own: true, b: [{k: 'p', t: 'Back to the question.'}, {k: 'p', t: own.q}]});
      else if (real){ logQ(S); const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: 'Back to the question.'}].concat(e.b); }
      else if (own) S.log.push({k: 'q', id: S.cur, own: true, b: [{k: 'p', t: ask}]});
      /* the question stays on the screen under the request, so the next reply is read against it, not against the request */
      else { logQ(S); const e = S.log[S.log.length - 1]; e.b = [{k: 'p', t: ask}].concat(e.b); }
      return 'improv';
    }
    /* a first reply is kept in the reader's own words; the replies inside the talk that follows are not, and its last exchange is kept when it ends */
    /* a short reply is kept whole; a long one by the claim the model quoted from it, when that claim is a few words at least */
    const nw = x => String(x || '').trim().split(/\s+/).filter(Boolean).length;
    const line = own ? '' : lineOf(nw(text) <= 22 || nw(quote) < 4 ? text : quote), from = S.said.length;
    if (line && S.said.indexOf(line) < 0 && line.split(' ').length >= 2) S.said.push(line);
    kept(S, from);
    if (!own){ S.ownN = S.ownN || {}; S.ownN[S.cur] = (S.ownN[S.cur] || 0) + 1; S.ownSeen = (S.ownSeen || []).concat([normReply(text)]).slice(-30); }
    const earlier = (own ? own.earlier : []).concat(['Q: ' + (own ? own.q : mainQ), 'A: ' + text]).slice(-8);
    /* the main question's answers go with the talk, so a reply that comes to one of them can be taken as that answer */
    const answers = own ? own.answers : context(S, text).answers.map(x => x.f || x.t);
    S.own = {q: ask, main: mainQ, id: own ? own.id : S.cur, n: (own ? own.n : 0) + 1, earlier, answers};
    S.log.push({k: 'q', id: S.cur, own: true, b: [{k: 'p', t: ask}]});
    return 'improv';
  }
  function ownBack(S, text){
    mark(S); core.push(S); S.clar = null;
    const own = S.own;
    if (text != null){
      S.log.push({k: 'a', t: text, read: null, how: 'own'});
      /* the last answer to the model's own question is kept with that question, so the line reads on its own ("Would the calm have been the answer? I don't know.") */
      const a = lineOf(text), from = S.said.length;
      if (own && a && (match.bag(text).size >= 1 || /^(yes|no|unk|mix)$/.test(match.polarity(text) || '')) && !/^\W*$/.test(text)){ const l = own.q + ' ' + a; if (S.said.indexOf(l) < 0) S.said.push(l); kept(S, from); }
    }
    if (own && core.N[own.id]) S.cur = own.id;
    S.own = null;
    const n = core.N[S.cur];
    if (own && n && !n.input && !n.chips && !n.pick && n.flags.indexOf('terminal') < 0){
      const h0 = S.hist.length;
      const late = n.sec === 'start' || n.sec === 'word' || n.sec === 'after';
      /* a detour that has run on into the questions about the word itself, or the closing ones, is over: nothing is left to return to */
      if (late && S.stack.length) S.stack = [];
      /* inside a detour the reader raised, the talk returns to the question they left, as the written detours do */
      if (S.stack.length) core.choose(S, {t: '', to: 'BACK'});
      /* among the reasons, the reader answered in words of their own and the talk followed them: that reason is set aside and the next one asked;
         the opening questions and the closing ones are asked again, since what comes after needs their answers */
      else if (!late){
        const q = String(own.main || asked(S)); S.vars.leftq = q.length > 140 ? q.slice(0, 130).replace(/\s+\S*$/, '') + '…' : q;
        core.choose(S, {t: '', to: 'SKIP'});
      }
      while (S.hist.length > h0) S.hist.pop();
    }
    logQ(S);
    /* the same question again reads as a return, not a repeat */
    const e = S.log[S.log.length - 1];
    if (own && e && e.k === 'q' && e.id === own.id && e.b){ const bridges = ['Back to the question.', 'Back to where we were.', 'To come back to it.']; e.b = [{k: 'p', t: bridges[(S.said.length + S.log.length) % bridges.length]}].concat(e.b); }
    return 'improv';
  }
  /* the talk came to one of the main question's answers: it is taken as the answer, and the questions go on from there */
  function ownResolve(S, text, k){
    const own = S.own; if (!own || !core.N[own.id]) return null;
    /* the main question's answers as the page has them now must be the ones the model was shown */
    const was = S.cur, clar = S.clar; S.cur = own.id; S.own = null; S.clar = null;
    const ctx = context(S, text), labels = ctx.answers.map(x => x.f || x.t);
    S.own = own; S.cur = was; S.clar = clar;
    if (!ctx.answers[k - 1] || labels.join('|') !== (own.answers || []).join('|')) return null;
    /* one Undo goes back to the model's question, with the talk still open */
    mark(S); const ln = S.logn, n0 = S.log.length; core.push(S); const h0 = S.hist.length;
    S.cur = own.id; S.own = null; S.clar = null;
    const r = applyRead(S, text, ctx, {pick: k, maybe: [], gist: ''});
    while (S.hist.length > h0) S.hist.pop(); S.logn = ln;
    if (r == null){ S.hist.pop(); S.log.length = n0; S.own = own; S.cur = was; S.clar = clar; return null; }
    return r;
  }
  const ownFull = S => !!(S.own && S.own.n >= OWN_MAX);
  /* the second miss of the same question: the reader is shown the likeliest answers, so they are not asked the same thing a third time */
  const againTwice = (S, ask) => ask === AGAIN && !S.own && ((S.againN || {})[S.cur] || 0) >= 1;
  /* where a question the model made up on the spot goes: a claim the tree already answers with a written path (an objection the matcher
     names in so many words) goes down that path; the opening questions (belief, religion, how sure) are answered from their own list;
     anything else becomes a short talk of the model's own */
  /* questions asked for a number or a choice of how sure: a reason given there is answered from the list */
  const LIST = new Set(['Z0', 'ZS1']);
  const NAV = /^(keep going|show me what i have said|the way a believer would|clear them)/i;
  const normReply = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  function askRoute(S, T, r0, text){
    /* a written detour the reader has not been down yet; one already walked would only lead back here */
    if (r0 === 'object' && T && T.objSure && !S.seen[T.cur] && T.cur !== S.cur) return 'obj';
    const n = core.N[S.cur]; if (n && (n.sec === 'start' || LIST.has(S.cur))) return 'list';
    /* a question that only steers the talk (keep going, or see the lines) is answered from its list */
    if (n && n.opts.some(o => NAV.test(String(o.t)))) return 'list';
    /* a question that has had two talks of its own already is answered from its list, and so is a claim the talk already followed */
    if (n && n.flags.indexOf('hub') < 0 && ((S.ownN || {})[S.cur] || 0) >= 2) return 'list';
    if (text != null && (S.ownSeen || []).indexOf(normReply(text)) >= 0) return 'list';
    return 'own';
  }
  /* help, start over and undo still work while the model is asking its own questions */
  function ownSpecial(S, text){ const ct = match.clean(text); if (HELP.test(ct)) return 'help'; if (RESTART.test(ct)) return 'restart'; if (UNDO.test(ct) || DIDNT.test(ct)) return 'undo'; return null; }
  /* replies the matcher reads alone even when the trained model reads everything else: an answer typed word for word,
     a number, a bare yes or no, or a command. Anything a person actually wrote goes to the model. */
  function plainReply(S, text){
    const nrm = x => String(x).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(), t = nrm(text);
    if (!t) return true;
    if (ownSpecial(S, text)) return true;
    if (/^\d{1,3}( out of 100| percent)?$/.test(t)) return true;
    if (OPTREF.test(String(text).trim())) return true;
    if (core.opts(S).some(o => !o.raw && nrm(label(S, o)) === t)) return true;
    if (t.split(' ').length <= 2 && /^(yes|yeah|yep|yup|ya|yes yes|no|nope|nah|no no|yes sir|no sir|of course|definitely|absolutely|not really|i dont know|idk|dunno)$/.test(t)) return true;
    if (t.split(' ').length <= 6 && match.bare && match.bare(text)) return true;
    return false;
  }
  return {answer, undo, fix, logQ, heal, object, lastQ, asked, readable, context, applyRead, asking, improv, ownBack, ownFull, ownSpecial, plainReply, askRoute, ownResolve, againTwice};
}
if (typeof module !== 'undefined') module.exports = makeChat;
