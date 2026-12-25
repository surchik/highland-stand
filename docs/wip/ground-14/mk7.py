import re
G='/tmp/claude-0/s/522468275694/scratchpad/g14/'
old=open(G+'b34.html').read(); t=open(G+'b6-joined.html').read()
def marks(k,f): return f'// [{k} {f}]',f'// [/{k} {f}]'
def sec(p,k,f): s,e=marks(k,f); return p[p.index(s):p.index(e)]
def put(p,k,f,x): s,e=marks(k,f); return p[:p.index(s)]+x+p[p.index(e):]
def fn(p,name):
    i=p.index('\nfunction '+name+'(')+1; j=p.index('\n}\n',i)+3
    return p[i:j]
def fnc(p,name):   # with the comment right above
    i=p.index('\nfunction '+name+'(')+1; j=p.index('\n}\n',i)+3
    while True:
        k=p.rfind('\n',0,i-1)+1
        if p[k:i].startswith('//') and '[' not in p[k:k+5] and '-----' not in p[k:i]: i=k
        else: break
    return p[i:j]
for f in ('sardarapat','halidzor'):
    for k in ('land','paint'): t=put(t,k,f,sec(old,k,f))
x=sec(t,'land','sardarapat'); assert x.count('flowers: [[230, 88, 46]')==1
t=put(t,'land','sardarapat',x.replace('flowers: [[230, 88, 46]','flowers: [[250, 106, 34]'))
# the helper that the snow of halidzor asks for
h=fn(old,'terrShapeRadius'); a='function terrShapePath('; assert t.count('\n'+a)==1
t=t.replace('\n'+a,'\n'+h+a,1)
# stepanakert92: the shaded slope again, with the wood on it, no terraces
L=sec(t,'land','stepanakert92'); O=sec(old,'land','stepanakert92')
crest=re.search(r'\n    lines: \{ crest:.*?\},',O).group(0)
L=L.replace('\n    // the snow nobody walked on (at the right below the hill, ',crest+'\n    // the shaded face of the hill, the snow nobody walked on (at the right below it, ',1)
shade=re.search(r'\n      \{ of: "shade", edge: "level", lean: 0\.1.*?\},',O).group(0)
clean=re.search(r'\n      \{ of: "clean", edge: "clean", cut: 6, pts: \[\[1118, 454\].*?\},',O).group(0)
m=re.search(r'\n      \{ of: "clean", edge: "level", cut: 6, lean: 0\.08.*?\},',L).group(0)
L=L.replace(m,clean+shade,1)
slope=re.search(r'\n      \{ paint: terrPaintStepanakert92Slope,.*?\] \},',O).group(0)
te=re.search(r'\n      \{ paint: terrPaintStepanakert92Terraces,.*?\]\]\] \},',L).group(0)
L=L.replace(te,slope,1)
a='''At the right a hill comes down to the flat, and
  // what says so is what grows and stands on it: a dark wood of bare scrub oak on its upper slope, and under that the earth of an old
  // vineyard's terraces (polish 367).'''
assert a in L
L=L.replace(a,'''At the right a hill comes down to the flat:
  // one long crest with the light on it, one face in shade that runs out in broken tongues, and a dark wood of bare scrub oak on
  // its upper slope that says at once it is a hill (polish 367).''')
t=put(t,'land','stepanakert92',L)
P=sec(t,'paint','stepanakert92'); T=fnc(t,'terrPaintStepanakert92Terraces'); assert T in P
P=P.replace(T,fnc(old,'terrPaintStepanakert92Slope'),1)
t=put(t,'paint','stepanakert92',P)
open(G+'b7.html','w').write(t)
