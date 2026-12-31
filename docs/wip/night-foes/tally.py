# tally.py <workflow output> <truth.json old> <truth.json new> [save]
import json,sys,collections
raw=json.load(open(sys.argv[1])); R=raw.get('result',raw); T={'n1':json.load(open(sys.argv[2])),'n2':json.load(open(sys.argv[3]))}
K=['readability','figures','night','balance','finish','overall']
for j in R['judged']: print(j['id'],{k:(j['old'][k],j['new'][k]) for k in K},j['preferred'],'opened',j['opened'],'LEAK '+j['leak'][:200] if j['leak'].strip() else '')
print('mean',{k:tuple(round(sum(j[v][k] for j in R['judged'])/len(R['judged']),2) for v in ('old','new')) for k in K})
S=collections.defaultdict(list)
for j in R['judged']:
    for s in j['scenes']: S[s['scene'].split('/')[-1].replace('.png','')].append((s['old'],s['new'],s['better']))
for k,v in sorted(S.items()): print(k.ljust(22),round(sum(x[0] for x in v)/len(v),2),round(sum(x[1] for x in v)/len(v),2),[x[2] for x in v])
G={'spearman':'foot soldier','raider':'foot soldier','shield':'foot soldier','cavalry':'rider','boss':'commander','ram':'machine or vehicle','flyer':'aircraft or bird'}
for f in R['found']:
    hit=n=wrong=kind=0; sure=collections.Counter(); miss=[]
    for p in f['pictures']:
        k=p['file'].split('/')[-1].replace('.png',''); t=[q for q in T[f['d']][k] if 0<q['x']<702 and 0<q['y']<398]; n+=len(t); used=set()
        for s in p['foes']:
            b=sorted([(abs(q['x']-s['x'])+abs(q['y']-s['y']),i) for i,q in enumerate(t) if i not in used and abs(q['x']-s['x'])<20 and abs(q['y']-s['y'])<24])
            if b: i=b[0][1]; used.add(i); hit+=1; sure[s['sure']]+=1; kind+=G[t[i]['t']]==s['kind']
            else: wrong+=1
        miss+=[(k,q['t'],round(q['x']),round(q['y'])) for i,q in enumerate(t) if i not in used]
    print(f['id'],f['d'],hit,'of',n,'wrong',wrong,'kind right',kind,dict(sure),'missed',miss)
if len(sys.argv)>4: json.dump(R,open(sys.argv[4],'w'),indent=1)
