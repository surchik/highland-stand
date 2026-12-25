# plots-tally.py <workflow output> <truth-old.json> <truth-new.json> [save]: scores, places found, pairs
import json,sys,collections
raw=json.load(open(sys.argv[1])); R=raw.get('result',raw)
T={'n1':json.load(open(sys.argv[2])),'n2':json.load(open(sys.argv[3]))}
for j in R['judged']:
    print(j['id'],j['old']['overall'],'->',j['new']['overall'],'read',j['old']['readability'],'->',j['new']['readability'],'finish',j['old']['finish'],'->',j['new']['finish'],j['preferred'],'opened',j['opened'],'LEAK' if j['leak'].strip() else '', 'lower:',[f['field'] for f in j['fields'] if f['new']<f['old']])
S=collections.defaultdict(lambda:collections.Counter())
for j in R['judged']:
    for s in j['scenes']: S[s['scene']][s['better']]+=1
c=collections.Counter()
for s in S.values(): c.update(s)
print('scenes',dict(c)); print('old better:',{k:dict(v) for k,v in S.items() if v['old']>=2})
F=collections.defaultdict(lambda:[[],[]])
for j in R['judged']:
    for f in j['fields']: F[f['field']][0].append(f['old']); F[f['field']][1].append(f['new'])
print({k:[round(sum(q)/len(q),2) for q in v] for k,v in F.items()})
for f in R['found']:
    hit=n=wrong=0; sure=collections.Counter(); miss=[]
    for p in f['pictures']:
        k=p['file'].split('/')[-1].replace('.png',''); t=[(x-92,y) for x,y in T[f['d']][k]]; n+=len(t); used=set()
        for s in p['sites']:
            b=[i for i,q in enumerate(t) if i not in used and abs(q[0]-s['x'])<42 and abs(q[1]-s['y'])<30]
            if b: used.add(b[0]); hit+=1; sure[s['sure']]+=1
            else: wrong+=1
        miss+=[(k,)+q for i,q in enumerate(t) if i not in used]
    print(f['id'],f['d'],hit,'of',n,'wrong',wrong,dict(sure),'missed',miss)
for q in ('betterDrawn','moreClearlyABuildingSite','easierToFind'):
    c=collections.Counter()
    for d in R['pairs']:
        for p in d['pairs']:
            k=int(''.join(ch for ch in p['pair'] if ch.isdigit())[-2:]); left='old' if (k%2==1)==(d['d']=='c1') else 'new'
            c['same' if p[q]=='same' else left if p[q]=='left' else 'new' if left=='old' else 'old']+=1
    print(q,dict(c))
if len(sys.argv)>4: json.dump(R,open(sys.argv[4],'w'),indent=1)
