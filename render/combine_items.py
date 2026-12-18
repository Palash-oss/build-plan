"""Combine with_<it>.png + imask_<it>.png + base.png into item_<it>.png (RGBA, straight alpha).
Item pixels come from the real render; elsewhere only the darkening the item causes (its shadow) is kept."""
import sys,os
import numpy as np
from PIL import Image
D=sys.argv[1]
base=np.asarray(Image.open(os.path.join(D,'base.png')).convert('RGB')).astype(np.float32)
bl=base@np.array([.2126,.7152,.0722],np.float32)
for f in sorted(os.listdir(D)):
    if not f.startswith('with_'):continue
    it=f[5:-4];w=np.asarray(Image.open(os.path.join(D,f)).convert('RGBA')).astype(np.float32)
    region=w[...,3]>250;wr=w[...,:3]
    mk=np.asarray(Image.open(os.path.join(D,'imask_'+it+'.png')).convert('L')).astype(np.float32)/255
    mk=np.where(region,mk,0)
    wl=wr@np.array([.2126,.7152,.0722],np.float32)
    ratio=np.clip(wl/np.maximum(bl,1),0,1)
    ratio=np.where(region,ratio,1)
    # ignore denoiser noise: small differences count as no shadow, then ease in
    sh=np.clip((0.97-ratio)/0.97,0,1)
    sh=np.where(ratio>0.93,0,1-ratio)
    a=np.maximum(mk,sh*(1-mk))
    prem=wr*mk[...,None]
    col=np.where(a[...,None]>1e-4,prem/np.maximum(a,1e-4)[...,None],0)
    out=np.dstack([np.clip(col,0,255),np.clip(a*255,0,255)]).astype(np.uint8)
    Image.fromarray(out,'RGBA').save(os.path.join(D,'item_'+it+'.png'))
    print('item',it,'mask px',int((mk>0.5).sum()),'shadow px',int((sh>0.05).sum()))
