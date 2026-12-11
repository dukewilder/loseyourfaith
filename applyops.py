import json,sys,re,shutil,subprocess
from plib import Tree
import os
BAN=['maybe','perhaps','probably','simply','honestly','truly','really','notice','consider','arithmetic','—','–',';']
_pw=os.path.join(os.path.dirname(os.path.abspath(__file__)),'private','banned.txt')
if os.path.exists(_pw): BAN+=[l.rstrip('\n') for l in open(_pw,encoding='utf-8') if l.strip()]
def lintline(s):
    low=' '+s.lower()+' '
    bad=[b for b in BAN if b in low]
    if re.search(r'(?<!\d):(?!\d)',s): bad.append('colon')
    return bad
log=[]
for f in sys.argv[1:]:
    ops=json.load(open(f))
    for op in ops:
        T=Tree(); k=op.get('op')
        try:
            txt=' '.join(str(op.get(x,'')) for x in ('line','say','new','block'))
            b=lintline(txt.replace(';;','').replace('$ ',''))
            if b and k!='flag': raise ValueError('lint '+','.join(b))
            if k=='addopt': T.addopt(op['node'],op['line'])
            elif k=='say': T.say(op['node'],op['answer'],op.get('say',''))
            elif k=='label': T.label(op['node'],op['answer'],op['new'])
            elif k=='to': T.to(op['node'],op['answer'],op['target'])
            elif k=='text': T.text(op['node'],op['old'],op['new'])
            elif k=='flag': T.flag(op['node'],op['flag'])
            elif k=='newnode':
                first=op['block'].split('\n')[0]; nid=first.split('|')[0].replace('==','').strip()
                with open('content/19_q10.txt','a') as fh: fh.write('\n'+op['block'].strip()+'\n')
                log.append(('ok',f,k,nid)); continue
            else: raise ValueError('unknown op')
            T.save(); log.append(('ok',f,k,op.get('node')))
        except Exception as e:
            log.append(('FAIL',f,k,op.get('node'),str(e)[:80]))
ok=sum(1 for x in log if x[0]=='ok'); print('applied',ok,'failed',len(log)-ok)
for x in log:
    if x[0]=='FAIL': print(' ',x)
