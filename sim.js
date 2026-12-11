const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const core_src = html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
const tree = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/tree.json'), 'utf8'));
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/meta.json'), 'utf8'));
const makeCore = new Function(core_src + '; return makeCore;')();
const core = makeCore(tree, meta);
let seed = 12345; const undef0 = 0; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
function walk(withObj){
  let S = core.fresh(), steps = 1; const visited = new Set([S.cur]);
  while (steps < 6000){
    const n = core.N[S.cur];
    const defd = k => (S.chips[k] && S.chips[k].length) || (S.inputs[k] != null && String(S.inputs[k]).trim()) || S.vars[k];
    const scan = (txt, where) => { (String(txt).match(/\{(\w+)\}/g) || []).forEach(m => { const k = m.slice(1, -1); if (!defd(k)) undef[where + ' {' + k + '}'] = (undef[where + ' {' + k + '}'] || 0) + 1; }); };
    n.text.forEach(p => scan(p, n.id)); (S.seen[n.id] ? n.alt : []).forEach(p => scan(p, n.id));
    const blocks = core.expand(S, n);
    if (!blocks.some(b => b.k === 'p')) throw new Error('empty screen ' + n.id);
    blocks.forEach(b => { if (b.k === 'p' && /\[\[|\]\]|\{\w+\}/.test(b.t)) throw new Error('unresolved token in ' + n.id + ': ' + b.t); });
    if (n.flags.includes('terminal')) break;
    if (n.chips && rnd() < 0.8){ S.chips[n.chips.key] = n.chips.items.filter(() => rnd() < 0.3); }
    if (n.input && rnd() < 0.6){ S.inputs[n.input.key] = 'a test answer'; }
    const os = core.opts(S);
    if (!os.length) throw new Error('no visible options at ' + n.id);
    const r = rnd();
    if (withObj && r < 0.05) core.object(S, pick(meta.objections).to);
    else if (withObj && r < 0.12 && S.stack.length) core.ret(S);
    else if (withObj && r < 0.14 && S.hist.length){ const before = S.hist.length; S = core.undo(S); if (S.hist.length !== before - 1) throw new Error('undo'); }
    else { const o = pick(os); os.forEach(x => scan(x.t, n.id + ' opt')); if (o.say && !(o.need && !String(S.inputs[o.need] || '').trim())) scan(o.say, n.id + ' say'); os.forEach(x => { const l = core.fill(S, x.t); if (/\{\w+\}/.test(l)) throw new Error('unresolved label at ' + n.id); }); if (core.choose(S, o) === false){ S.inputs[o.need] = 'a test answer'; core.choose(S, o); } S.said.forEach(x => { if (/\{\w+\}/.test(x)) throw new Error('unresolved say: ' + x); }); }
    if (!core.N[S.cur]) throw new Error('landed on missing node');
    visited.add(S.cur); steps++;
  }
  if (S.cur !== 'END') throw new Error('walk did not end at END, stuck at ' + S.cur);
  if (!S.gate) throw new Error('reached END without the gate');
  JSON.stringify(S);
  return {steps, visited};
}
const undef = {};
const all = new Set(); let tot = 0, mx = 0, mn = 1e9; const W = 20000;
for (let i = 0; i < W; i++){ const r = walk(i % 2 === 0); r.visited.forEach(v => all.add(v)); tot += r.steps; mx = Math.max(mx, r.steps); mn = Math.min(mn, r.steps); }
const missing = tree.map(n => n.id).filter(id => !all.has(id));
const res = {walks: W, avg: Math.round(tot / W), max: mx, min: mn, coverage: all.size + '/' + tree.length, missing};
fs.writeFileSync(path.join(__dirname, 'out/sim.json'), JSON.stringify({walks: W, avg: res.avg, max: mx, min: mn}));
console.log(JSON.stringify(res));
const uk = Object.keys(undef); if (uk.length){ console.log('UNDEFINED VARS: ' + uk.map(k => k + ' x' + undef[k]).join(' | ')); process.exitCode = 1; }
