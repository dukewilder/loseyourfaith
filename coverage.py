import json
t={n['id']:n for n in json.load(open('out/tree.json'))}
m=json.load(open('out/meta.json'))
L=["# Coverage table\n","Generated from the built tree. Each row is a kind of reader or answer, and where the tool takes it.\n","## Who the reader is\n"]
for nid in ['T0','T_REL','T_XN','T_OTH']:
    for o in t[nid]['opts']:
        s=o.get('set') or {}; L.append(f"- {nid} '{o['t']}' -> {o['to']}"+(f" | rival {s['rfaith']}" if 'rfaith' in s else ''))
L.append("\nPlayed through 'Another' with a general rival: Shinto, Taoist, Confucian, Zoroastrian, Rastafari, Unitarian, Druze, Yazidi, folk and tribal religions.\n")
L.append("## Reasons for believing\n")
for o in t['H0']['opts']: L.append(f"- '{o['t']}' -> {o['to']}"+(f" (only if {o['show']})" if o.get('show') else ''))
L.append("\n## What the reader means by God\n")
for o in t['W6']['opts']: L.append(f"- '{o['t']}' -> {o['to']}"+(f" (only if {o['show']})" if o.get('show') else ''))
L.append("\n## Objections and escapes, reachable from every screen\n")
for o in m['objections']: L.append(f"- '{o['t']}' -> {o['to']}")
open('review/COVERAGE.md','w').write('\n'.join(L)+'\n'); print(len(L))
