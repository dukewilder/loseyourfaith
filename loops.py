import json,sys
sys.setrecursionlimit(10000)
t={n['id']:n for n in json.load(open('out/tree.json'))}
hubs={k for k,n in t.items() if 'hub' in n.get('flags',[]) or 'hub2' in n.get('flags',[]) or 'gate' in n.get('flags',[])}
alts={k for k,n in t.items() if n.get('alt')}
skip=hubs|{'T0','T_EX','W0'}|(alts if len(sys.argv)>1 else set())
def edges(k):
    out=[]
    for o in t[k].get('opts',[]):
        to=o.get('to')
        if o.get('hide'):   # once-only options cannot repeat
            continue
        if to in t and to not in skip: out.append((to,o))
        r=o.get('ret')
        if r in t and r not in skip: out.append((r,o))
    return out
# Tarjan SCC
idx={};low={};st=[];on=set();res=[];c=[0]
def sc(v):
    idx[v]=low[v]=c[0];c[0]+=1;st.append(v);on.add(v)
    for w,_ in edges(v):
        if w not in idx: sc(w);low[v]=min(low[v],low[w])
        elif w in on: low[v]=min(low[v],idx[w])
    if low[v]==idx[v]:
        comp=[]
        while True:
            w=st.pop();on.discard(w);comp.append(w)
            if w==v:break
        res.append(comp)
for v in t:
    if v not in skip and v not in idx: sc(v)
cyc=[c_ for c_ in res if len(c_)>1 or any(w==c_[0] for w,_ in edges(c_[0]))]
print('cycles:',len(cyc))
for comp in sorted(cyc,key=len):
    s=set(comp)
    print(len(comp), ' '.join(sorted(comp))[:300])
    if len(comp)<=6:
        for v in sorted(comp):
            for w,o in edges(v):
                if w in s: print('     ',v,'--',o['t'][:44],'-->',w, '(say)' if o.get('say') else '')
