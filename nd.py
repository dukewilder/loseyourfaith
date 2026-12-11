import re,sys,glob
src={}
for p in sorted(glob.glob('content/[0-9][0-9]_*.txt')):
    if '00_meta' in p: continue
    s=open(p).read()
    for m in re.finditer(r'^(==|\+\+) (\S+).*?(?=^(?:==|\+\+) |\Z)', s, re.M|re.S):
        src.setdefault(m.group(2),[]).append(m.group(0).rstrip())
for i in sys.argv[1:]:
    for b in src.get(i,['?? '+i]): print(b)
    print()
