import json,collections,sys
raw=json.load(open(sys.argv[1])); R=raw.get('result',raw); K=['readability','figures','place','balance','finish','overall']
for j in R['judged']: print(j['id'],{k:(j['old'][k],j['new'][k]) for k in K},j['preferred'],j['opened'],'LEAK' if j['leak'].strip() else '')
print('mean',{k:tuple(round(sum(j[v][k] for j in R['judged'])/len(R['judged']),2) for v in ('old','new')) for k in K})
S=collections.defaultdict(list)
for j in R['judged']:
    for s in j['scenes']: S[s['scene'].split('/')[-1].replace('.png','')].append((s['old'],s['new'],s['better']))
for k,v in sorted(S.items()): print(k.ljust(26),round(sum(x[0] for x in v)/len(v),2),round(sum(x[1] for x in v)/len(v),2),[x[2] for x in v])
for j in R['judged']:
    print('--',j['id'],j['why'][:450])
    for f in j['faults']:
        if f['in']=='new': print('  ',f['in'],f['severity'],[i[:24] for i in f['images']][:3],f['fault'][:300])
if len(sys.argv)>2: json.dump(R,open(sys.argv[2],'w'),indent=1)
