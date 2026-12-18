from PIL import Image
import numpy as np
D='/home/claude/apt/cfg/liv_tv/'
b=np.asarray(Image.open(D+'base.png').convert('RGB')).astype(float);a=np.asarray(Image.open(D+'alb.png').convert('RGB')).astype(float)
m=np.round(np.asarray(Image.open(D+'mask.png').convert('RGB'))[...,0]/16).astype(int)
soft=lambda x:np.where(x<190,x,190+65*(1-np.exp(-(x-190)/65)))
def recolor(out,g,h):
    c=np.array([int(h[i:i+2],16) for i in (1,3,5)])/255;sel=m==g;lum=(a*[.2126,.7152,.0722]).sum(-1)/255;ml=lum[sel].mean()
    na=c*(lum/ml)[...,None]*255;r=np.minimum(4,na/np.maximum(a,10));out[sel]=soft(b[sel]*r[sel])
def var(out,g,f):
    v=np.asarray(Image.open(D+f).convert('RGB')).astype(float);sel=m==g;r=np.minimum(4,v/np.maximum(a,10));out[sel]=soft(b[sel]*r[sel])
def make(fn,ops,items):
    o=b.copy()
    for op in ops:op(o)
    im=Image.fromarray(np.clip(o,0,255).astype('uint8')).convert('RGBA')
    for it in items:im.alpha_composite(Image.open(D+f'item_{it}.png').convert('RGBA'))
    im.convert('RGB').save('/home/claude/lh2/img/'+fn,'WEBP',quality=86)
make('studio_a.webp',[lambda o:recolor(o,1,'#A3B198'),lambda o:var(o,3,'var_oak_walnut.png'),lambda o:recolor(o,4,'#4E6650')],['tv55'])
make('studio_b.webp',[lambda o:recolor(o,1,'#B8653F'),lambda o:var(o,3,'var_oak_marble.png'),lambda o:recolor(o,7,'#B08A63'),lambda o:recolor(o,5,'#6F7378')],['tv65','soundbar','ac','fan'])
print('ok')
