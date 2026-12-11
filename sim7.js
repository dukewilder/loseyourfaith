// Committed-believer walks. At each screen take the answer a committed believer would most likely tap
// (review/picks.json, from the audit), else the first answer. Vary religion and reason order.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const core_src = html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
const tree = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/tree.json'), 'utf8'));
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/meta.json'), 'utf8'));
const picks = JSON.parse(fs.readFileSync(path.join(__dirname, 'review/picks.json'), 'utf8'));
const core = makeCore = new Function(core_src + '; return makeCore;')()(tree, meta);
const MOVES = {mirror: /\{rfaith\}|\{rpeople\}|\{rbook\}|another religion|other religion/i, takeout: /taken out|taken away/i,
  check: /anyone could|could anyone|anyone check|anyone see|tell .* from/i, wrong: /count as you being wrong|show you wrong|shown wrong/i,
  picture: /picture/i, mean: /what do you mean|what does .* mean|what is .* you mean/i};
function run(relIdx, reasonOrder, maxReasons){
  const S = core.fresh(); const path = []; const src = []; let steps = 0, reasons = 0; const moves = {};
  while (steps++ < 700){
    const n = core.N[S.cur]; path.push(n.id);
    const txt = n.text.join(' ');
    Object.keys(MOVES).forEach(k => { if (MOVES[k].test(txt)) moves[k] = (moves[k] || 0) + 1; });
    if (n.flags.includes('terminal')) break;
    if (n.chips) S.chips[n.chips.key] = n.chips.items.slice(0, 2);
    if (n.input) S.inputs[n.input.key] = 'He loves me and hears my prayers';
    let os = core.opts(S); let o = null;
    if (n.id === 'T0') o = os[0];
    else if (n.id === 'T_REL') o = os[relIdx % os.length];
    else if (n.id === 'H0'){
      const walls = os.filter(x => x.wall);
      if (reasons < maxReasons && walls.length){ o = walls[reasonOrder[reasons] % walls.length]; reasons++; }
      else o = os.find(x => /stand by them|no reasons left/i.test(x.t)) || os[0];
    } else {
      const want = picks[n.id];
      o = (want && os.find(x => x.t === want)) || os.find(x => !x.e) || os[0];
    }
    const before = S.said.length, from = n.id, lab = o.t;
    if (core.choose(S, o) === false){ S.inputs[o.need] = 'He loves me'; core.choose(S, o); }
    if (S.said.length > before) src.push([from, lab]);
  }
  return {rel: relIdx, order: reasonOrder.slice(0, maxReasons), steps, end: S.cur, said: S.said.slice(), src, path, moves};
}
const out = [];
const nrel = core.N['T_REL'].opts.length;
for (let r = 0; r < nrel; r++) for (let a = 0; a < 11; a++) out.push(run(r, [a, (a + 3) % 11, (a + 7) % 11], 3));
fs.writeFileSync(path.join(__dirname, 'review/sim7_runs.json'), JSON.stringify(out));
const st = out.map(x => x.steps).sort((a, b) => a - b);
const ended = out.filter(x => x.end === 'END').length;
const mv = {}; out.forEach(x => Object.keys(x.moves).forEach(k => { mv[k] = (mv[k] || 0) + x.moves[k]; }));
Object.keys(mv).forEach(k => { mv[k] = (mv[k] / out.length).toFixed(1); });
console.log(JSON.stringify({runs: out.length, ended, median: st[st.length >> 1], max: st[st.length - 1], avgSaid: (out.reduce((a, x) => a + x.said.length, 0) / out.length).toFixed(1), movesPerRun: mv}));
