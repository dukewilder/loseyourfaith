function makeMatch(tree, meta){
  const STOP = new Set(('a an the and or but so of to in on at for from by with about as is am are was were be been being it its this that these those there here ' +
    'i me my mine myself we us our you your yours he him his she her they them their what which who whom whose when where why how do does did done ' +
    'have has had can could would should will shall may might must just only also then than too very really more most some any all each every ' +
    'one ones thing things way much many such into out up down over under again still yet if because since while though although whether even ' +
    'like get got go goes going make made say says said tell told lot kind sort bit well oh ok okay yes yeah yep no nope nah not never ' +
    'think thought guess mean means meant s t d m ll re ve sure surely probably definitely certainly absolutely totally honestly really').split(' '));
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
    gods:'god', godly:'god', lord:'god', creator:'maker', divine:'god', deity:'god', eyewitness:'witness', eyewitnesses:'witness',
    witnesses:'witness', martyrs:'martyr', martyred:'martyr', heavenly:'heaven', afterlife:'heaven', paradise:'heaven', damnation:'hell',
    biased:'bias', unfair:'bias', loaded:'leading', rigged:'rig', mysterious:'mystery', mysteries:'mystery', ineffable:'beyond',
    transcendent:'beyond', scientists:'science', scientific:'science', scientist:'science'};
  function toks(s){
    return String(s).replace(/🙏/g, ' amen ').replace(/👍|✅|💯|☑️|✔️/g, ' yes ').replace(/👎|❌|🚫/g, ' no ').replace(/🤷(‍[♂♀]️)?/g, ' i do not know ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[‘’`]/g, "'").replace(/can't|cannot/g, 'can not').replace(/won't/g, 'will not').replace(/\bain't\b/g, 'is not')
      .replace(/'nt\b/g, ' not').replace(/n't\b/g, ' not').replace(/\bi'm\b/g, 'i am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would')
      .replace(/\b(it|that|there|he|she|what|who|where|here|this)'s\b/g, '$1 is').replace(/'s\b/g, '').replace(/([a-z])'([a-z])/g, '$1$2').replace(/\bim\b/g, 'i am').replace(/\bdont\b/g, 'do not').replace(/\bdoesnt\b/g, 'does not').replace(/\bdidnt\b/g, 'did not').replace(/\bisnt\b/g, 'is not').replace(/\bwasnt\b/g, 'was not').replace(/\bcant\b/g, 'can not').replace(/\bwont\b/g, 'will not').replace(/\bshouldnt\b/g, 'should not').replace(/\bhasnt\b/g, 'has not').replace(/\bhavent\b/g, 'have not').replace(/\bhadnt\b/g, 'had not').replace(/\barent\b/g, 'are not').replace(/\bwerent\b/g, 'were not').replace(/\byoure\b/g, 'you are').replace(/\btheyre\b/g, 'they are').replace(/\bthats\b/g, 'that is').replace(/\bwhats\b/g, 'what is').replace(/\bive\b/g, 'i have').replace(/\bhes\b/g, 'he is').replace(/\bshes\b/g, 'she is').replace(/\bwouldnt\b/g, 'would not').replace(/\bcouldnt\b/g, 'could not').replace(/\bu\b/g, 'you').replace(/\bur\b/g, 'your').replace(/\by\b/g, 'yes').replace(/\bn\b/g, 'no')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(what|why|how|who|where|when) the (hell|heck|fuck|frick)\b/g, '$1').replace(/\bthe (hell|heck|fuck) with\b/g, ' ').replace(/\bhell (no|nah|nope|yes|yeah|yea)\b/g, '$1').replace(/\bholy (spirit|ghost)\b/g, 'holyspirit').split(/\s+/).filter(Boolean);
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
  function bag(s){ const b = new Set(); toks(s).forEach(w => { if (!STOP.has(w)) b.add(stem(w)); }); if (b.has('bible') || b.has('quran') || b.has('torah') || b.has('veda') || b.has('gita')){ b.add('holy'); b.add('book'); } return b; }
  const DF = {}; let D = 0;
  const count = s => { D++; bag(s).forEach(w => { DF[w] = (DF[w] || 0) + 1; }); };
  tree.forEach(n => n.opts.forEach(o => count(o.t)));
  meta.objections.forEach(o => count(o.t + ' ' + (o.also || '')));
  const idf = w => Math.log((D + 1) / ((DF[w] || 0) + 1));
  function overlap(a, b){ let s = 0, hits = 0; a.forEach(w => { if (b.has(w)){ s += idf(w); hits++; } }); return {s, hits}; }
  const SWEAR = /\b(darn|damn|dang|freaking|frickin|fricking|fucking|fuckin|effing|bloody|goddamn|goddamned)\s+(?=[a-z0-9])/gi;
  const HEDGE = /^ (ugh|duh|bruh|dude|lol|lmao|oh|ah|eh|meh|look|listen|seriously|wow|omg|man|well well|i would say|i d say|i guess|i suppose|i think|i believe|i feel like|probably|maybe|perhaps|honestly|well|um+|uh+|hmm+|ok|okay|so|actually|personally|to be honest|i mean|in my opinion|imo|tbh|definitely|absolutely|surely|certainly|of course|obviously|clearly|sure|yeah|yes|no|nope|nah)\b ?/;
  /* takes off only the throat-clearing ("honestly", "I'd say"), never a yes or a no */
  const SOFT = /^ (ugh|duh|bruh|dude|lol|lmao|oh|ah|eh|meh|look|listen|seriously|wow|omg|man|i would say|i d say|i guess|i suppose|i think|i believe|i feel like|honestly|well|um+|uh+|hmm+|ok|okay|so|actually|personally|to be honest|i mean|in my opinion|imo|tbh)\b ?/;
  function soft(s){ let t = ' ' + toks(s).join(' ') + ' ', prev; do { prev = t; const m = t.match(SOFT); if (m && t.length > m[0].length + 1) t = ' ' + t.slice(m[0].length); } while (t !== prev); return t.trim(); }
  function unhedge(s){ let t = ' ' + toks(s).join(' ') + ' ', prev; const used = []; do { prev = t; const m = t.match(HEDGE); if (m && t.length > m[0].length + 1){ used.push(m[1]); t = ' ' + t.slice(m[0].length).trim() + ' '; } } while (t !== prev && used.length < 4); return {rest: t, used}; }
  const DK = /^ (no se|no lo se|i do not know|do not know|dont know|i am not sure|not sure|unsure|no idea|no clue|idk|dunno|i can not say|can not say|hard to say|never heard|i have never heard|i know nothing|know nothing|not familiar|i am not familiar|who knows|beats me|i can not tell|can not tell|unclear|undecided|i have no idea|agnostic|i am agnostic|i really do not know|honestly i do not know|not certain|i am not certain|uncertain|i am unsure|can not be sure|i can not be sure|no way to know|there is no way to know|nobody knows|no one knows|god knows|only god knows|heaven knows|i wish i knew|i have no clue|not a clue|i have not a clue|no opinion|i do not have an answer|i have no answer|i am not positive|not positive|good question|that is a good question|great question|tough question|hard question) /;
  const MIX = /^ (maybe|tal vez|quizas|quiza|puede ser|a veces|mas o menos|depende|perhaps|possibly|it depends|depends|both|neither|sort of|kind of|somewhat|partly|sometimes|in a way|in some ways|yes and no|yes or no|50 50|fifty fifty|it is complicated|complicated|not exactly|more or less|a little|a bit) /;
  const NOS = /^ (nk|nl|np|noo+|nooo+|nopee*|nahh*|i'?m afraid not|i am afraid not|afraid not|hell no|fuck no|heck no|god no|lord no|no fucking way|absolutely fucking not|not a chance in hell|no|nope|nah|not really|not at all|not a chance|no chance|no way|not likely|hardly|not one bit|i doubt it|i do not think so|i do not think|i do not believe so|of course not|course not|absolutely not|certainly not|definitely not|obviously not|surely not|never|never ever|i never|i have never|i ve never|never have|never did|negative|nein|para nada|de ninguna manera|jamas|en absoluto|claro que no|falso|non|niet|nao|no sir|no maam|by no means|not in the slightest|not even close|not ever|false|that is false|not true|that is not true|wrong|incorrect|no it is not|no they do not|no he did not|no it does not) /;
  const YESS = /^ (yrs|yws|ues|yse|yez|yess+|yesh|i'?m afraid so|i am afraid so|afraid so|hell yes|hell yeah|fuck yes|fuck yeah|heck yes|heck yeah|damn right|damn straight|you bet|claro que si|correcto|exacto|asi es|por supuesto|desde luego|obvio|cierto|si|yes|yeah|yep|yup|ya|yea|sure|for sure|sure thing|surely|of course|absolutely|definitely|certainly|correct|true|right|indeed|affirmative|obviously|clearly|totally|agreed|i agree|uh huh|true enough|always|probably|usually|mostly|often|generally|i think so|i guess so|i suppose so|i believe so|guess so|very much|i would say so|positive|absolutely positive|i am positive|certain|i am certain|for certain|exactly|precisely|undoubtedly|unquestionably|without a doubt|without question|no doubt|no doubt about it|yes sir|yessir|yes maam|you know it|you got it|a hundred percent|one hundred percent|100 percent|100|1000 percent|110 percent|claro|oui|ja|jawohl|sim|da|alhamdulillah|subhanallah|mashallah|duh|obv|obviously yes|praise god|praise jesus|praise the lord|hallelujah|glory to god|totally|naturally|i know so|i am sure|it is true|that is true|that is right|that is correct|amen) /;
  const YAUX = /^ (i do|i did|i would|i will|i can|i have|i am|it does|it did|it is|it was|it would|it can|it could|they do|they did|they are|they can|they would|they could|that is|there is|there are|he does|he did|he is|he can|he would|she does|she is|we do|we can|we are|you can|you do|you are)( so| too| indeed| yes| always| of course)? $/;
  const NAUX = /^ (i do not|i did not|i would not|i will not|i can not|i have not|i am not|it does not|it did not|it is not|it was not|it would not|it can not|it could not|they do not|they did not|they are not|they can not|they would not|that is not|there is not|there are not|he does not|he did not|he is not|he can not|she is not|we do not|we can not|you can not|you do not)( really| at all| anymore| either| no)? $/;
  const NONE3 = /^ (nothing|nobody|none|no one|not one|nothing at all|none at all|nobody at all) $/;
  function polarity(s){
    s = stripTail(s);
    const raw = ' ' + toks(s).join(' ') + ' ', head = ' ' + toks(s).slice(0, 6).join(' ') + ' ';
    const rs = String(s).trim();
    if (/^ (yes and no|yes or no|no and yes|both yes and no) /.test(raw)) return 'mix';
    if (/^ i (guess|suppose|think|believe) not /.test(raw)) return 'no';
    if (DK.test(raw)) return 'unk';
    if (MIX.test(raw)) return 'mix';
    const u = unhedge(s), t = u.rest, m = t.trim() ? t.trim().split(' ').length : 0;
    const pw = u.used.find(w => /^(yes|yeah|sure|no|nope|nah)$/.test(w));
    if (pw && !DK.test(t) && !MIX.test(t)) return /^(yes|yeah|sure)$/.test(pw) ? 'yes' : 'no';
    if (!m){ const last = u.used[u.used.length - 1] || ''; if (/^(maybe|perhaps)$/.test(last)) return 'mix'; return last ? 'yes' : ''; }
    if (t.trim() === 'so') return 'yes';
    if (t.trim() === 'not') return 'no';
    if (DK.test(t)) return 'unk';
    if (MIX.test(t)) return 'mix';
    const punct = /^[^a-z]*[a-z' ]{1,22}?\s*[,.!;:]/i.test(rs) && rs.split(/[,.!;:]/)[0].trim().split(/\s+/).length <= 3;
    const after = re => { const k = t.match(re); return k ? t.slice(k[0].length).trim().split(' ').filter(Boolean).length : 99; };
    if (NOS.test(t) && (after(NOS) <= 3 || punct)) return 'no';
    if (YESS.test(t) && (after(YESS) <= 2 || punct)) return 'yes';
    if (NAUX.test(t) || NONE3.test(t)) return 'no';
    if (YAUX.test(t)) return 'yes';
    const w = toks(s); if (w.length <= 5){ if (w.indexOf('yes') >= 0 && w.indexOf('no') < 0) return 'yes'; if ((w.indexOf('no') >= 0 || w.indexOf('nope') >= 0) && w.indexOf('yes') < 0) return 'no'; }
    if (/ (do not know|dont know|no idea|no clue|never heard|know nothing|not familiar|unfamiliar|not sure|agnostic|undecided) /.test(head)) return 'unk';
    return '';
  }
  const NONEG = /^(nothing|none|nobody|no one|neither|not one|not any)\b/;
  const AUX = new Set('i you he she it we they do does did is am are was were the a an my your his her their its to of in on'.split(' '));
  const FUNCW = new Set('that this these those it its there the a an is are was were be been i you we they he she what which who of to in on for and or so as at by with from my your our their his her me us them'.split(' '));
  function prefixHit(text, lt){
    const u = unhedge(text).rest.trim().split(' ').filter(Boolean), l = toks(lt);
    if (!u.length || !l.length) return false;
    const ul = u.join(' '), ll = l.join(' ');
    if (NONEG.test(ul) && NONEG.test(ll)) return true;
    if (/^(never|always|both|everything|everyone|nowhere|sometimes|once)$/.test(u[0]) && u[0] === l[0]) return true;
    let k = Math.min(2, l.length);
    if (k === 2 && AUX.has(l[0]) && AUX.has(l[1])) k = Math.min(4, l.length);
    else if (k === 2 && AUX.has(l[0])) k = Math.min(3, l.length);
    if (k < 4 && k === l.length && AUX.has(l[0]) && l.length > 1) k = l.length;
    if (k === 1 && AUX.has(l[0])) return false;
    /* "that is a ..." shares only small words with "That is a detail": the opening must reach a word that carries meaning */
    while (k < l.length && k < 5 && l.slice(0, k).every(w => FUNCW.has(w))) k++;
    if (u.length < k) return false;
    for (let i = 0; i < k; i++) if (u[i] !== l[i]) return false;
    return true;
  }
  function strictPol(label){ const p = optPol(label), r = String(label).trim(); return (p === 'yes' || p === 'no') && !/^(yes|no)\s*([.,!;:]|$)/i.test(r) ? '' : p; }
  function optPol(label){
    const t = ' ' + toks(label).join(' ') + ' ';
    if (/^ (i do not know|i am not sure|not sure|i can not say|i can not tell|i would have to)/.test(t)) return 'unk';
    if (/^ no /.test(t)) return 'no';
    if (/^ yes /.test(t)) return 'yes';
    return '';
  }
  const NEG = / (not|never|nothing|none|nobody|neither|nor|no|without) /;
  function neg(x){ return NEG.test(' ' + toks(x).join(' ') + ' '); }
  function dl(a, b){
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = []; for (let i = 0; i <= a.length; i++){ d[i] = [i]; } for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++){
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function fuzzy(tb, lb){ let s = 0; tb.forEach(w => { if (lb.has(w) || w.length < 4 || (EMB && EMB.has && EMB.has(w))) return; let best = null; lb.forEach(u => { if (u.length < 4) return; const k = dl(w, u); if (k <= (Math.min(w.length, u.length) >= 7 ? 2 : 1) && (!best || k < best.k)) best = {u, k}; }); if (best) s += idf(best.u) * 0.85; }); return s; }
  const seq = x => ' ' + toks(x).map(stem).join(' ') + ' ';
  const same = (a, b) => toks(a).join(' ') === toks(b).join(' ');
  const G = meta.objections.map(o => ({o, L: bag(o.t), A: String(o.also || '').split(',').map(x => x.trim()).filter(Boolean).map(seq)}));
  const wsum = b => { let s = 0; b.forEach(w => { s += idf(w); }); return s; };
  let EMB = null;
  function use(e){ EMB = e; }
  const VOC = {};
  const DOM = new Set();
  const addV = t => String(t).toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).forEach(w => { if (w.length >= 2) DOM.add(w); if (w.length >= 4){ (VOC[w[0]] || (VOC[w[0]] = new Set())).add(w); } });
  tree.forEach(n => n.opts.forEach(o => { addV(o.t); if (o.also) addV(o.also); if (o.only) addV(o.only); }));
  meta.objections.forEach(o => { addV(o.t); if (o.also) addV(o.also); });
  ['bible','quran','torah','islam','jesus','christ','christian','muslim','jewish','catholic','mormon','hindu','buddhist','prayer','miracle','resurrection','heaven','prophet','scripture','religion','believe','faith','church','spirit','feeling','evidence','argument','arguments','because','something','nothing','everything','experience','universe','creator','science'].forEach(addV);
  const fixCache = new Map();
  const ELONG = [[/^y+e+s+$/, 'yes'], [/^y+e+a+h+$/, 'yeah'], [/^y+e+p+$/, 'yep'], [/^y+u+p+$/, 'yup'], [/^n+o{2,}$/, 'no'], [/^n+o+p+e+$/, 'nope'], [/^n+a+h+$/, 'nah'], [/^o+k{2,}$/, 'ok'], [/^s+u+r+e{2,}$/, 'sure'], [/^a+m+e+n{2,}$/, 'amen'], [/^(yes){2,}$/, 'yes'], [/^(no){2,}$/, 'no']];
  const LEX = new Set();
  const CONTR = new Set('didnt doesnt dont isnt wasnt cant wont shouldnt wouldnt couldnt hasnt havent hadnt arent werent aint youre theyre thats whats ive youve weve theyve hes shes ill youll itll id youd theyd lets mustnt neednt'.split(' '));
  function correct(text){ text = String(text).replace(SWEAR, '').replace(/[A-Za-z]+/g, w => { const lw = w.toLowerCase(); for (const [re, to] of ELONG) if (re.test(lw)) return to; return w; });
    if (!EMB || !EMB.has) return text;
    return String(text).replace(/[A-Za-z]{4,}/g, w => {
      const lw = w.toLowerCase();
      /* contractions typed without the apostrophe are spelled out later, not corrected into other words */
      if (EMB.has(lw) || STOP.has(lw) || LEX.has(lw) || DOM.has(lw) || CONTR.has(lw)) return w;
      if (fixCache.has(lw)) return fixCache.get(lw);
      let best = null; const lim = lw.length >= 9 ? 2 : 1;
      [lw[0], lw[1]].forEach(c => (VOC[c] || []).forEach(v => { if (Math.abs(v.length - lw.length) > lim) return; const k = dl(lw, v); if (k <= lim && (!best || k < best.k)) best = {v, k}; }));
      const out = best ? best.v : w; if (fixCache.size > 2000) fixCache.clear(); fixCache.set(lw, out); return out;
    });
  }
  const FILL = /^(next|next question|moving on|stupid question|dumb question|silly question|ridiculous question|lol|lmao|haha+|ugh|duh|come on|seriously|obviously|whatever|ffs|smh|jeez|geez|bruh|dude|are you serious|are you kidding( me)?|wow|cmon|c mon|good grief|omg|yawn|boring|this is dumb|this is stupid|pfft|meh|that is my answer|end of story|period|done|easy|simple|duh obviously|next please)$/;
  /* A trailing aside after a comma ("..., and I have thought about it a lot", "..., obviously") says nothing about the answer. */
  const TAILF = /^(and |but )?(i have|i ve|i) (thought|prayed|read) (about|on|into) (it|this|that)( a lot| long and hard| for years| plenty| hard)?$|^(and )?(trust me|believe me|honestly|to be honest|if you ask me|for sure|obviously|of course|clearly|period|end of story|that s that|that is that|i guess|i think|i suppose|i would say|i d say|in my opinion|in my view)$/;
  function stripTail(text){
    let raw = String(text).trim();
    for (let k = 0; k < 2; k++){ const ci = raw.lastIndexOf(','); if (ci <= 0) break; const tail = toks(raw.slice(ci + 1)).join(' '); if (tail && (TAILF.test(tail) || FILL.test(tail))) raw = raw.slice(0, ci).trim(); else break; }
    return raw;
  }
  /* laughter around an answer is not part of it: "obviously lol" is "obviously" */
  const LAUGH = /^\s*((lol+|lmao+|lmfao|rofl|haha+|hehe+|xd)\b[\s,.!]*)+|([\s,.!]*\b(lol+|lmao+|lmfao|rofl|haha+|hehe+|xd))+[\s.!]*$/gi;
  function clean(text){
    const t0 = String(text), t1 = t0.replace(LAUGH, '').trim(); text = (t1 || t0).replace(/^\s*no doubt\b|\bno doubt about it\b|\bwithout (a|any) doubt\b|\bno question about it\b/gi, 'certainly');
    const raw = stripTail(text).replace(SWEAR, ''), parts = raw.split(/[.!?;]+/).map(x => x.trim()).filter(Boolean);
    if (parts.length < 2) return raw;
    const keep = parts.filter(p => !FILL.test(toks(p).join(' ')));
    if (!keep.length || keep.length === parts.length) return raw;
    return keep.join('. ');
  }
  function rank(text, opts, label, hidden){
    text = clean(correct(text));
    const tb = bag(text), pol = polarity(text), ts = seq(text), tneg = neg(text), tr = seq(soft(text));
    const pure = bag(unhedge(text).rest).size === 0 || WHOLE.some(re => re.test(' ' + toks(text).join(' ') + ' '));
    if (pure && pol){ tb.clear(); }
    const tv = EMB && !(pure && pol) ? EMB.embed(text) : null;
    const local = opts.map((o, i) => {
      const lt = label(o), lb = bag(lt), ov = overlap(tb, lb), op = optPol(lt);
      let s = (ov.s + fuzzy(tb, lb)) / Math.sqrt(lb.size + 2);
      if (pol && op === pol) s += 3;
      const pre = prefixHit(text, lt); if (pre) s += 3.5;
      const bare = /^(yes|no|i don't know|i do not know|i can't say|i'm not sure|not sure)\.?$/i.test(String(lt).trim());
      if (bare && pol && op === pol && pure) s += 1.2;
      if (bare && pol && op === pol && !pure && /^(yes|yeah|sure|no|nope|nah)$/.test((unhedge(text).used.find(w => /^(yes|yeah|sure|no|nope|nah)$/.test(w))) || '')) s += 1.0;
      /* an alias right after "not" or "never" in the answer does not count: "not certain" is not "certain" */
      const alHits = o.also ? String(o.also).split(',').filter(a => { if (!a.trim()) return false; const k = ts.indexOf(seq(a)); if (k < 0) return false; if (neg(a)) return true; const before = ts.slice(0, k).trim().split(' ').slice(-2); return !before.some(w => /^(not|never|no|nor|hardly|barely)$/.test(w)); }) : [];
      const al = alHits.length > 0, alLen = alHits.reduce((m, a) => Math.max(m, seq(a).trim().split(' ').length), 0);
      const nwt = Math.max(1, ts.trim().split(' ').length), alCov = Math.min(1, alLen / nwt);
      const alKept = []; alHits.map(x => seq(x).trim()).sort((x, y) => y.length - x.length).forEach(x => { if (!alKept.some(k => k.indexOf(x) >= 0)) alKept.push(x); });
      const alSum = Math.min(1, alKept.reduce((m, x) => m + x.split(' ').length, 0) / nwt);
      const lab0 = bag(String(lt).split(/[.!?](\s|$)/)[0]); let inl = lab0.size > 0 && !op; lab0.forEach(w => { if (!tb.has(w)) inl = false; });
      if (!bare && !al && neg(lt) !== tneg && !(op && op === pol)) s -= 0.8;
      if (tv && !bare) s += 3 * Math.max(0, EMB.cos(tv, EMB.embed(lt)) - 0.2);
      if (op && op === pol && !bare){
        const extra = String(lt).replace(/^\s*(yes|no)[.,!]?\s*/i, ''), rest = unhedge(text).rest.trim();
        if (extra && rest){ const eb = bag(extra), rb = bag(rest), ov2 = overlap(rb, eb).hits; const c2 = EMB ? EMB.cos(EMB.embed(rest), EMB.embed(extra)) : 0; if (!ov2 && c2 < 0.35) s -= 1.2; }
      }
      if (al) s += 2.5;
      const aex = [o.also, o.only].some(L => L && String(L).split(',').some(a => a.trim() && (seq(a) === ts || seq(a) === tr)));
      let uni = new Set(tb); lb.forEach(w => uni.add(w)); const jac = uni.size ? ov.hits / uni.size : 0;
      return {o, s, i, exact: same(text, lt) || aex, pol: op, spol: strictPol(lt), al, alLen, alCov, alSum, inl, jac, pre};
    });
    const exact = local.find(x => x.exact);
    const rest = unhedge(text).rest.trim();
    let twins = rest ? local.filter(x => toks(String(label(x.o)).split(/[.!?](\s|$)/)[0]).join(' ') === rest).map(x => x.o) : [];
    /* the answer is the opening words of two or more answers ("No God", "Eleven is too few"): ask which */
    if (twins.length < 2 && rest && rest.split(' ').length >= 2 && !exact){ const pf = local.filter(x => x.pre && !x.al); if (pf.length >= 2 && !local.some(x => x.al && !x.pre)) twins = pf.map(x => x.o); }
    /* look-alikes: a longer answer stays in play only if the reply says something of its extra part ("yes, I'm a Muslim" is not "Yes. A maker who started it all") */
    if (twins.length >= 2 && !exact){
      const rb = bag(text), extra = o => { const L = String(label(o)), k = L.search(/[.!?](\s|$)/); return k >= 0 ? L.slice(k + 1) : ''; };
      const said = twins.filter(o => { const ex = bag(extra(o)); if (!ex.size) return true; let hit = false; ex.forEach(w => { if (rb.has(w)) hit = true; }); return hit; });
      if (said.length === 1 && !bag(extra(said[0])).size) twins = [];
    }
    local.sort((a, b) => (b.s - a.s) || (a.i - b.i));
    const global = G.map(g => {
      const o = g.o;
      if (o.to === 'OWN1' || o.to === 'OR1' || (hidden && hidden(o))) return null;
      const hitA = g.A.filter(a => ts.indexOf(a) >= 0), alias = hitA.length > 0, aliasLen = hitA.reduce((m, a) => Math.max(m, a.trim().split(' ').length), 0);
      const aliasCov = Math.min(1, aliasLen / Math.max(1, ts.trim().split(' ').length));
      /* how much of the reply the objection's phrases cover together: "it's an analogy, analogical predication, not univocal" */
      const kept = []; hitA.slice().sort((x, y) => y.length - x.length).forEach(a => { if (!kept.some(k => k.indexOf(a) >= 0)) kept.push(a); });
      const aliasSum = Math.min(1, kept.reduce((m, a) => m + a.trim().split(' ').length, 0) / Math.max(1, ts.trim().split(' ').length));
      const ov = overlap(tb, g.L), cov = ov.hits >= 2 && ov.s / (wsum(g.L) || 1) >= 0.55;
      if (tv){
        const c = EMB.cos(tv, EMB.embed(o.t));
        let s = c + (cov ? 0.2 : 0);
        if (alias) s = Math.max(s + 0.35, 0.85 + Math.max(0, c) / 2);
        return s >= 0.72 ? {o, s, strong: alias || cov || c >= 0.95, alias, aliasLen, aliasCov, aliasSum} : null;
      }
      return alias || cov ? {o, s: (alias ? 1 : 0) + (cov ? 0.5 : 0)} : null;
    }).filter(Boolean);
    /* between objections, a longer phrase from the reply outranks a single shared word ("you think I'm stupid" over "stupid") */
    const rk = x => x.s + (x.alias ? 0.1 * (Math.min(x.aliasLen || 1, 5) - 1) : 0);
    global.sort((a, b) => rk(b) - rk(a));
    const top = global.length ? rk(global[0]) : 0;
    const keep = global.filter((x, i) => i < 2 && rk(x) >= top - 0.15);
    const unk = pol === 'unk' && !local.some(x => x.pol === 'unk');
    const mix = pol === 'mix';
    return {local, global: keep, exact: exact ? exact.o : null, hit: local.some(x => x.s >= 0.75) || keep.length > 0, unk, mix, twins: twins.length >= 2 ? twins : null, pol, pure};
  }
  function close(a, b){ if (!EMB) return 0; return EMB.cos(EMB.embed(a), EMB.embed(b)); }
  const CHATW = new Set('idk dunno yea yep yup nah nope lol lmao tbh imo okay hmm smh wtf omg ngl fr bc cuz cause gonna wanna kinda sorta yeah ya'.split(' '));
  [YESS, NOS, DK, MIX, HEDGE, NONE3, FILL, TAILF].forEach(re => re.source.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).forEach(w => { if (w.length >= 3) LEX.add(w); }));
  CHATW.forEach(w => LEX.add(w));
  const WHOLE = [YESS, NOS, DK].map(re => new RegExp(re.source.replace(/\) $/, ') $')));
  function known(t){ if (polarity(t)) return true; if (!EMB || !EMB.has) return true; const w = String(t).toLowerCase().match(/[a-z]{2,}/g) || []; return w.length === 0 || w.some(x => EMB.has(x) || STOP.has(x) || CHATW.has(x) || DOM.has(x)); }
  /* The whole reply is one bare yes, no, don't-know or maybe phrase, with nothing else in it. */
  function bare(s){ const raw = ' ' + toks(stripTail(String(s))).join(' ') + ' '; if (raw.trim() === '') return true;
    for (const re of [YESS, NOS, DK, MIX]){ const m = raw.match(re); if (m && m[0].trim() === raw.trim()) return true; } return false; }
  return {rank, polarity, bag, use, close, known, neg, bare, clean: t => clean(correct(t))};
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
  return {embed, cos, has: w => ix.has(w)};
}
if (typeof module !== 'undefined') module.exports.makeEmbedder = makeEmbedder;
