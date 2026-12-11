import re, glob, os
class Tree:
    def __init__(s):
        s.files = {}
        for p in sorted(glob.glob('content/[0-9][0-9]_*.txt')):
            if p.endswith('00_meta.txt'): continue
            s.files[p] = open(p, encoding='utf-8').read()
        s.log = []
    def _blocks(s, nid):
        out = []
        for p, t in s.files.items():
            for m in re.finditer(r'^(== ' + re.escape(nid) + r' \||\+\+ ' + re.escape(nid) + r'\s*$).*?(?=^== |^\+\+ |\Z)', t, re.S | re.M):
                out.append((p, m.start(), m.end()))
        assert out, 'no node ' + nid
        return out
    def _own(s, nid):
        for p, a, b in s._blocks(nid):
            if s.files[p][a:a+2] == '==': return p, a, b
        raise AssertionError('no own block ' + nid)
    def _optline(s, nid, pref):
        hits = []; exact = []
        for p, a, b in s._blocks(nid):
            blk = s.files[p][a:b]
            for m in re.finditer(r'^>\??\s*(.*?)\s*=>.*$', blk, re.M):
                lab = m.group(1).lower()
                if lab == pref.lower(): exact.append((p, a + m.start(), a + m.end()))
                if lab.startswith(pref.lower()): hits.append((p, a + m.start(), a + m.end()))
        if len(exact) == 1: return exact[0]
        assert len(hits) == 1, (nid, pref, len(hits))
        return hits[0]
    def _setline(s, hit, new):
        p, a, b = hit; s.files[p] = s.files[p][:a] + new + s.files[p][b:]
    def say(s, nid, pref, new):
        hit = s._optline(nid, pref); line = s.files[hit[0]][hit[1]:hit[2]]
        segs = [x.strip() for x in line.split(';;')]
        segs = [x for x in segs if not x.startswith('say=')]
        if new: segs.append('say=' + new)
        s._setline(hit, ' ;; '.join(segs))
    def to(s, nid, pref, target):
        hit = s._optline(nid, pref); line = s.files[hit[0]][hit[1]:hit[2]]
        segs = line.split(';;'); head = segs[0]
        head = re.sub(r'=>\s*\S+\s*$', '=> ' + target + ' ', head.rstrip() + ' ')
        s._setline(hit, ';;'.join([head.rstrip() + (' ' if len(segs) > 1 else '')] + segs[1:]))
    def label(s, nid, pref, newlabel):
        hit = s._optline(nid, pref); line = s.files[hit[0]][hit[1]:hit[2]]
        m = re.match(r'^(>\??\s*)(.*?)(\s*=>.*)$', line)
        s._setline(hit, m.group(1) + newlabel + m.group(3))
    def delopt(s, nid, pref):
        p, a, b = s._optline(nid, pref); t = s.files[p]
        if b < len(t) and t[b] == '\n': b += 1
        s.files[p] = t[:a] + t[b:]
    def catchall(s, nid, pref, on=True):
        hit = s._optline(nid, pref); line = s.files[hit[0]][hit[1]:hit[2]]
        line = re.sub(r'^>\??', '>?' if on else '>', line); s._setline(hit, line)
    def text(s, nid, old, new):
        p, a, b = s._own(nid); blk = s.files[p][a:b]
        assert blk.count(old) == 1, (nid, old, blk.count(old))
        s.files[p] = s.files[p][:a] + blk.replace(old, new) + s.files[p][b:]
    def addopt(s, nid, line):
        p, a, b = s._own(nid); blk = s.files[p][a:b]
        lines = blk.rstrip('\n').split('\n')
        idx = None
        for i, l in enumerate(lines):
            if l.startswith('>?') and not line.startswith('>?'): idx = i; break
        if idx is None:
            last = max(i for i, l in enumerate(lines) if l.startswith('>'))
            idx = last + 1
        lines.insert(idx, line)
        s.files[p] = s.files[p][:a] + '\n'.join(lines) + '\n\n' + s.files[p][b:]
    def flag(s, nid, flag):
        p, a, b = s._own(nid); blk = s.files[p][a:b].rstrip('\n')
        if '# ' + flag in blk: return
        s.files[p] = s.files[p][:a] + blk + '\n# ' + flag + '\n\n' + s.files[p][b:]
    def unflag(s, nid, flag):
        p, a, b = s._own(nid); blk = s.files[p][a:b]
        s.files[p] = s.files[p][:a] + blk.replace('# ' + flag + '\n', '') + s.files[p][b:]
    def node(s, nid, block):
        p, a, b = s._own(nid)
        s.files[p] = s.files[p][:a] + block.strip('\n') + '\n\n' + s.files[p][b:]
    def new(s, after_nid, block):
        p, a, b = s._own(after_nid)
        s.files[p] = s.files[p][:b].rstrip('\n') + '\n\n' + block.strip('\n') + '\n\n' + s.files[p][b:]
    def save(s):
        for p, t in s.files.items():
            open(p, 'w', encoding='utf-8').write(re.sub(r'\n{3,}', '\n\n', t))
