import json,re,sys,collections
t={n['id']:n for n in json.load(open('out/tree.json'))}
rel=t['T_REL']['opts']
def reach(vars_):
    seen=set(); st=['H0','W0','WR','Z0']+[o['to'] for o in t['T0']['opts'] if o['to'] not in ('T_REL',)]
    st=['T_CERT','H0']
    v=dict(vars_)
    while st:
        x=st.pop()
        if x in ('HUB',): x='H0'
        if x not in t or x in seen: continue
        seen.add(x)
        for o in t[x]['opts']:
            if o.get('show') and not v.get(o['show']): continue
            for k,val in (o.get('set') or {}).items():
                if k in ('fam',) : continue
                if k in ('evan','cath','orth','main','lds','jw','isl','jew','hin','sik','bud','bah','jain','pag','xn'): continue
            st.append(o['to']); 
            if o.get('ret'): st.append(o['ret'])
        if t[x].get('pick'): st.append(t[x]['pick'])
    return seen
SPEC={'xn':r"\b(your church|your Bible|the Gospels?|your pastor|Jesus rose|the cross|baptis|the Trinity|your priest)\b",
'isl':r"\b(your mosque|your Quran|your imam|the Prophet|hadith)\b",'lds':r"\b(Book of Mormon|Joseph Smith|your bishop|temple garment)\b",
'jw':r"\b(Kingdom Hall|Watchtower|your elders)\b",'jew':r"\b(your synagogue|your rabbi|the Torah you)\b",'hin':r"\b(your guru|Krishna|Gita)\b",'sik':r"\b(Guru Granth|gurdwara)\b"}
fams={}
for o in rel:
    v={k:val for k,val in (o.get('set') or {}).items()}
    fams[o['t'][:22]]=(v,reach(v))
for name,(v,r) in fams.items():
    hits=[]
    for nid in sorted(r):
        n=t[nid]; txt=' '.join(n['text'])
        for var,p in SPEC.items():
            if v.get(var) or (var=='xn' and v.get('xn')): continue
            if re.search(p,txt,re.I) and '[[m:' not in txt: hits.append((nid,var))
    print(f"{name:24} reach={len(r):5} wrong-faith screens={len(hits)}", hits[:14])
