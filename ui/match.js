function makeMatch(tree, meta){
  const STOP = new Set(('a an the and or but so of to in on at for from by with about as is am are was were be been being it its this that these those there here ' +
    'i me my mine myself we us our you your yours he him his she her they them their what which who whom whose when where why how do does did done ' +
    'have has had can could would should will shall may might must just only also then than too very really more most some any all each every ' +
    'one ones thing things way much many such into out up down over under again still yet if because since while though although whether even ' +
    'like get got go goes going make made say says said tell told lot kind sort bit well oh ok okay yes yeah yep no nope nah not never ' +
    'think thought guess mean means meant s t d m ll re ve').split(' '));
  const IRR = {felt:'feel', feeling:'feel', feelings:'feel', sensed:'feel', saw:'see', seen:'see', rose:'rise', risen:'rise', 
    resurrection:'rise', resurrected:'rise', died:'die', dying:'die', dead:'die', death:'die', knew:'know', known:'know', taught:'teach',
    teaching:'teach', teachings:'teach', bible:'bible', biblical:'bible', scripture:'bible', scriptures:'bible', koran:'quran',
    prayer:'pray', prayers:'pray', praying:'pray', prayed:'pray', miracles:'miracle', miraculous:'miracle', healed:'heal', healing:'heal',
    prophecies:'prophecy', prophesied:'prophecy', foretold:'prophecy', predicted:'prophecy', prediction:'prophecy', predictions:'prophecy',
    morality:'moral', morals:'moral', ethics:'moral', ethical:'moral', designed:'design', designer:'design', universe:'universe',
    cosmos:'universe', existence:'exist', exists:'exist', existed:'exist', children:'child', men:'man', women:'woman', people:'people',
    believed:'believ', believes:'believ', believing:'believ', belief:'believ', beliefs:'believ', believer:'believ', believers:'believ',
    faithful:'faith', religious:'religion', religions:'religion', christianity:'christian', christians:'christian', jews:'jew',
    jewish:'jew', muslims:'muslim', islamic:'muslim', islam:'muslim', proof:'prove', proven:'prove', proved:'prove', evidences:'evidence',
    gods:'god', godly:'god', lord:'god', creator:'god', divine:'god', deity:'god', eyewitness:'witness', eyewitnesses:'witness',
    witnesses:'witness', martyrs:'martyr', martyred:'martyr', heavenly:'heaven', afterlife:'heaven', paradise:'heaven', damnation:'hell',
    biased:'bias', unfair:'bias', loaded:'leading', rigged:'rig', mysterious:'mystery', mysteries:'mystery', ineffable:'beyond',
    transcendent:'beyond', scientists:'science', scientific:'science', scientist:'science'};
  function toks(s){
    return String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/can't|cannot/g, 'can not').replace(/won't/g, 'will not')
      .replace(/n't\b/g, ' not').replace(/'(s|re|ve|ll|d|m)\b/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  }
  function stem(w){
    if (IRR[w]) return IRR[w];
    if (w.length > 4 && /ies$/.test(w)) w = w.slice(0, -3) + 'y';
    else if (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
    if (w.length > 3 && /e$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  function bag(s){ const b = new Set(); toks(s).forEach(w => { if (!STOP.has(w)) b.add(stem(w)); }); return b; }
  const DF = {}; let D = 0;
  const count = s => { D++; bag(s).forEach(w => { DF[w] = (DF[w] || 0) + 1; }); };
  tree.forEach(n => n.opts.forEach(o => count(o.t)));
  meta.objections.forEach(o => count(o.t + ' ' + (o.also || '')));
  const idf = w => Math.log((D + 1) / ((DF[w] || 0) + 1));
  function overlap(a, b){ let s = 0, hits = 0; a.forEach(w => { if (b.has(w)){ s += idf(w); hits++; } }); return {s, hits}; }
  function polarity(s){
    const t = ' ' + toks(s).join(' ') + ' ', head = ' ' + toks(s).slice(0, 6).join(' ') + ' ';
    if (/^ (i do not know|do not know|dont know|i am not sure|not sure|unsure|no idea|no clue|idk|dunno|maybe|perhaps|possibly|hard to say|i can not say|can not say|it depends|depends|both|neither|sort of|kind of|somewhat|partly|i am agnostic|agnostic|never heard|i have never heard|i know nothing|know nothing|not familiar|i am not familiar) /.test(t)) return 'unk';
    if (/^ (no|nope|nah|not really|never|of course not|absolutely not|certainly not|definitely not|i do not|i did not|i would not|i can not|i have not|i am not|it does not|it did not|it is not|it was not|they do not|they did not|they are not|that is not|there is not|nothing|nobody|none|i am an atheist|atheist) /.test(t)) return 'no';
    if (/^ (yes|yeah|yep|yup|ya|sure|of course|absolutely|definitely|certainly|correct|true|right|i do|i did|i would|i can|i have|i am|it does|it did|it is|it was|they do|they did|they are|that is|there is|always|probably|i think so) /.test(t)) return 'yes';
    if (/ (do not know|dont know|no idea|no clue|never heard|know nothing|not familiar|unfamiliar|not sure|agnostic|undecided) /.test(head)) return 'unk';
    return '';
  }
  function optPol(label){
    const t = ' ' + toks(label).join(' ') + ' ';
    if (/^ (i do not know|i am not sure|not sure|i can not say|i can not tell|i would have to)/.test(t)) return 'unk';
    if (/^ no /.test(t) || /^ (never|nothing|nobody|none) /.test(t)) return 'no';
    if (/^ yes /.test(t)) return 'yes';
    return '';
  }
  const seq = x => ' ' + toks(x).map(stem).join(' ') + ' ';
  const same = (a, b) => toks(a).join(' ') === toks(b).join(' ');
  const G = meta.objections.map(o => ({o, L: bag(o.t), A: String(o.also || '').split(',').map(x => x.trim()).filter(Boolean).map(seq)}));
  const wsum = b => { let s = 0; b.forEach(w => { s += idf(w); }); return s; };
  let EMB = null;
  function use(e){ EMB = e; }
  function rank(text, opts, label, hidden){
    const tb = bag(text), pol = polarity(text), ts = seq(text), tv = EMB ? EMB.embed(text) : null;
    const local = opts.map((o, i) => {
      const lt = label(o), lb = bag(lt), ov = overlap(tb, lb), op = optPol(lt);
      let s = ov.s / Math.sqrt(lb.size + 2);
      if (pol && op === pol) s += 3;
      if (tv && lb.size >= 2) s += 3 * Math.max(0, EMB.cos(tv, EMB.embed(lt)) - 0.2);
      if (o.also && String(o.also).split(',').some(a => a.trim() && ts.indexOf(seq(a)) >= 0)) s += 2.5;
      return {o, s, i, exact: same(text, lt), pol: op};
    });
    const exact = local.find(x => x.exact);
    local.sort((a, b) => (b.s - a.s) || (a.i - b.i));
    const global = G.map(g => {
      const o = g.o;
      if (o.to === 'OWN1' || o.to === 'OR1' || (hidden && hidden(o))) return null;
      const alias = g.A.some(a => ts.indexOf(a) >= 0);
      const ov = overlap(tb, g.L), cov = ov.hits >= 2 && ov.s / (wsum(g.L) || 1) >= 0.55;
      if (tv){
        const c = EMB.cos(tv, EMB.embed(o.t));
        let s = c + (cov ? 0.2 : 0);
        if (alias) s = Math.max(s + 0.35, 0.8 + c / 2);
        return s >= 0.72 ? {o, s} : null;
      }
      return alias || cov ? {o, s: (alias ? 1 : 0) + (cov ? 0.5 : 0)} : null;
    }).filter(Boolean).sort((a, b) => b.s - a.s);
    const top = global.length ? global[0].s : 0;
    const keep = global.filter((x, i) => i < 2 && x.s >= top - 0.15);
    const unk = pol === 'unk' && !local.some(x => x.pol === 'unk');
    return {local, global: keep, exact: exact ? exact.o : null, hit: local.some(x => x.s >= 0.75) || keep.length > 0, unk};
  }
  return {rank, polarity, bag, use};
}
if (typeof module !== 'undefined') module.exports = makeMatch;

/* On-device sentence vectors from potion-base-4M (MIT, minishlab). The typed answer never leaves the page. */
function makeEmbedder(vocabText, buf){
  const vocab = vocabText.split('\n'), ix = new Map(); vocab.forEach((t, i) => ix.set(t, i));
  const head = new Uint32Array(buf, 0, 2), n = head[0], d = head[1];
  const scale = new Float32Array(buf, 8, n), q = new Int8Array(buf, 8 + 4 * n, n * d);
  const UNK = ix.get('[UNK]');
  const punct = ch => { const c = ch.codePointAt(0); return (c >= 33 && c <= 47) || (c >= 58 && c <= 64) || (c >= 91 && c <= 96) || (c >= 123 && c <= 126) || /\p{P}/u.test(ch); };
  function words(text){
    const s = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u0000-\u001f\u007f\ufffd]/g, ' ');
    const out = [];
    s.split(/\s+/).forEach(w => { let cur = ''; for (const ch of w){ if (punct(ch)){ if (cur) out.push(cur); out.push(ch); cur = ''; } else cur += ch; } if (cur) out.push(cur); });
    return out;
  }
  function pieces(w, out){
    if (w.length > 100){ out.push(UNK); return; }
    const got = []; let start = 0;
    while (start < w.length){
      let end = w.length, hit = -1;
      while (start < end){ const sub = (start > 0 ? '##' : '') + w.slice(start, end); const i = ix.get(sub); if (i !== undefined){ hit = i; break; } end--; }
      if (hit < 0){ out.push(UNK); return; }
      got.push(hit); start = end;
    }
    got.forEach(i => out.push(i));
  }
  const cache = new Map();
  function embed(text){
    const key = String(text); if (cache.has(key)) return cache.get(key);
    const ids = []; words(key).forEach(w => pieces(w, ids));
    const v = new Float32Array(d); let k = 0;
    ids.forEach(i => { if (i === UNK) return; const sc = scale[i], o = i * d; for (let j = 0; j < d; j++) v[j] += q[o + j] * sc; k++; });
    let norm = 0; for (let j = 0; j < d; j++) norm += v[j] * v[j]; norm = Math.sqrt(norm);
    if (k && norm > 0) for (let j = 0; j < d; j++) v[j] /= norm;
    const r = k && norm > 0 ? v : null; if (cache.size > 4000) cache.clear(); cache.set(key, r); return r;
  }
  function cos(a, b){ if (!a || !b) return 0; let s = 0; for (let j = 0; j < a.length; j++) s += a[j] * b[j]; return s; }
  return {embed, cos};
}
if (typeof module !== 'undefined') module.exports.makeEmbedder = makeEmbedder;
