import sys
from PIL import Image
# sheet.py <polish> <view> <field>...: old at the left, new at the right
G='/tmp/claude-0/s/522468275694/scratchpad/g14/'; p,v,*fs=sys.argv[1:]
im=Image.new('RGB',(1880,len(fs)*536))
for i,f in enumerate(fs):
    for j,k in enumerate(['old','new']): im.paste(Image.open(G+'pk-%s%s/%s-%s.png'%(k,p,f,v)).convert('RGB').crop((92,0,1497,796)).resize((936,530)),(j*944,i*536))
im.save(G+'sheet-%s-%s.jpg'%(p,v),quality=88)
