import json,sys
t=json.load(open('out/tree.json'))
for tgt in sys.argv[1:]:
    hits=[f"{v['id']}|{o['t'][:38]}" for v in t for o in v.get('opts',[]) if o.get('to')==tgt or o.get('empty')==tgt]
    print('->',tgt,':',' ;; '.join(hits))
