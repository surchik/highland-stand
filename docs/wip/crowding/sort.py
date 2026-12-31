# sort.py <output> <countkey> <truth>: of all pairs of foes in a picture, the share whose same/other unit was told right; chance and all-alike lie near 50
import json,sys,itertools,collections
raw=json.load(open(sys.argv[1])); R=raw.get('result',raw); K=json.load(open(sys.argv[2])); T=json.load(open(sys.argv[3])); C=collections.defaultdict(list); E=collections.defaultdict(list); G=collections.defaultdict(lambda:[0,0]); L=[]
for f in R['found']:
    if f.get('leak','').strip(): L.append((f['id'],f['leak'][:200]))
    for p in f.get('pictures',[]):
        k=p['file'].split('/')[-1].replace('.png',''); v='old' if K[f['d']+'/'+k]=='ca' else 'new'; used={}
        for s in p['foes']:
            b=sorted((abs(q[0]-s['x'])+abs(q[1]-s['y']),i) for i,q in enumerate(T[k]) if i not in used and abs(q[0]-s['x'])<34 and abs(q[1]-s['y'])<48)
            if b: used[b[0][1]]=s
        g=[((used[a]['group']==used[b]['group'])==(T[k][a][2]==T[k][b][2])) for a,b in itertools.combinations(used,2)]
        C[k,v].append(round(100*sum(g)/max(1,len(g)))); E[k,v].append((p['kinds'],p['ease'])); G[v][0]+=sum(s['sure'] for s in used.values()); G[v][1]+=len(used)
for k in sorted(T): print(k.ljust(20),'units',len({q[2] for q in T[k]}),*[(v,'right',C[k,v],'kinds/ease',E[k,v]) for v in ('old','new')])
m=lambda x: round(sum(x)/max(1,len(x)),1)
for v in ('old','new'): print(v,'pairs right',m([m(C[k,v]) for k in T]),'ease',m([e for k in T for _,e in E[k,v]]),'sure',round(100*G[v][0]/max(1,G[v][1])),'% of',G[v][1])
print('leak',L)
