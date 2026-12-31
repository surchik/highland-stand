# tally.py <workflow output> <countkey.json> <truth old> <truth new> [save]: the judges' scores, and how many of the foes in each picture the counters marked
import json,sys,collections
raw=json.load(open(sys.argv[1])); R=raw.get('result',raw); KEY=json.load(open(sys.argv[2])); T={'ca':json.load(open(sys.argv[3])),'cb':json.load(open(sys.argv[4]))}
K=['readability','figures','place','balance','finish','overall']
for j in R['judged']: print(j['id'],{k:(j['old'][k],j['new'][k]) for k in K},j['preferred'],'opened',j['opened'],'LEAK '+j['leak'][:200] if j['leak'].strip() else '')
print('mean',{k:tuple(round(sum(j[v][k] for j in R['judged'])/len(R['judged']),2) for v in ('old','new')) for k in K})
S=collections.defaultdict(list)
for j in R['judged']:
    for s in j['scenes']: S[s['scene'].split('/')[-1].replace('.png','')].append((s['old'],s['new'],s['better']))
for k,v in sorted(S.items()): print(k.ljust(26),round(sum(x[0] for x in v)/len(v),2),round(sum(x[1] for x in v)/len(v),2),[x[2] for x in v])
C=collections.defaultdict(lambda: collections.defaultdict(list)); W=collections.Counter(); N=collections.Counter(); H=collections.Counter(); A=collections.Counter()
for f in R['found']:
    for p in f.get('pictures',[]):
        k=p['file'].split('/')[-1].replace('.png',''); v=KEY[f['d']+'/'+k]; t=T[v][k]; used=set(); once=0
        for s in p['foes']:
            b=sorted((abs(q[0]-s['x'])+abs(q[1]-s['y']),i) for i,q in enumerate(t) if i not in used and abs(q[0]-s['x'])<34 and abs(q[1]-s['y'])<48)
            if b: used.add(b[0][1]); once+=s['sure']=='at once'
            else: W[v]+=1
        N[v]+=len(t); H[v]+=len(used); A[v]+=once; C[k][v].append(len(used)/max(1,len(t)))
for v,n in (('ca','old'),('cb','new')): print(n,'found',H[v],'of',N[v],round(H[v]/N[v]*100,1),'%  at once',round(A[v]/N[v]*100,1),'%  marks with no foe',W[v])
for k,v in sorted(C.items()): print(k.ljust(22),{('old' if a=='ca' else 'new'):[round(x*100) for x in b] for a,b in v.items()})
print('\nFAULTS of the new or of both')
for j in R['judged']:
    print('--',j['id'],j['why'][:500])
    for f in j['faults']:
        if f['in']!='old': print('  ',f['in'],f['severity'],[i[:24] for i in f['images']][:5],f['fault'][:260],'| FIX',f['fix'][:170])
if len(sys.argv)>5: json.dump(R,open(sys.argv[5],'w'),indent=1)
