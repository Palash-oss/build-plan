import sys,os
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'):continue
    im=Image.open(os.path.join(src,f));out=os.path.join(dst,f[:-4]+'.webp')
    if f.startswith('doll'):im.save(out,'WEBP',quality=86,method=5)
    elif f.startswith('pano'):im.convert('RGB').save(out,'WEBP',quality=90,method=5)
    else:im.convert('RGB').save(out,'WEBP',quality=84,method=5)
    print(f,os.path.getsize(out)//1024,'KB')
