import json,sys
# tally.py <task output> <save as>: reads a judge workflow's result, saves the judges' cards, prints the sums
d=json.load(open(sys.argv[1])); r=d.get('result',d)
if isinstance(r,str): r=json.loads(r)
g=[x for x in r['judged'] if x and not x.get('failed')]; json.dump(g,open(sys.argv[2],'w'),indent=1)
n=len(g)
for x in g: print(x['id'],'prefers',x['preferred'],'opened',x['opened'],x['old']['overall'],'->',x['new']['overall'],x['labels'],'NOT new:',[s['scene']+':'+s['better'] for s in x['scenes'] if s['better']!='new'])
for k in g[0]['old']: print(k.ljust(12),round(sum(x['old'][k] for x in g)/n,2),round(sum(x['new'][k] for x in g)/n,2),'LOWER' if any(x['new'][k]<x['old'][k] for x in g) else '')
fs={}
for x in g:
    for f in x.get('fields',[]): fs.setdefault(f['field'].split()[0].lower(),[]).append((f['old'],f['new']))
for k,v in fs.items(): print(k.ljust(14),round(sum(a for a,b in v)/len(v),2),round(sum(b for a,b in v)/len(v),2),v)
for x in g:
    for f in x['faults']:
        if f['in']!='old': print(f['in'],x['id'],f['severity'],','.join(i[:18] for i in f['images'][:4]),'|',f['fault'][:300])
