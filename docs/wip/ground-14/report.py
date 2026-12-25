import json,sys
# report.py <task output> <save as>: prints a batch workflow's reports, short
d=json.load(open(sys.argv[1])); r=d.get('result',d)
if isinstance(r,str): r=json.loads(r)
json.dump(r,open(sys.argv[2],'w'),indent=1)
for p in r['painted']:
    if not p: print('## FAILED'); continue
    print('##',p['idea'][:600]); print('LEFT',*[x[:230] for x in p['faultsLeft']],sep='\n - '); print(p['guard'][:200])
j=r['join']
for k in j: print('==',k); print(j[k] if isinstance(j[k],str) else '\n'.join(' - '+x[:400] for x in j[k]))
