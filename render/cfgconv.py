import sys,os,shutil
from PIL import Image
src,dst=sys.argv[1],sys.argv[2];os.makedirs(dst,exist_ok=True)
for f in sorted(os.listdir(src)):
    p=os.path.join(src,f)
    if f=='mask.png':shutil.copy(p,os.path.join(dst,f));continue
    if not f.endswith('.png'):continue
    im=Image.open(p);o=os.path.join(dst,f[:-4]+'.webp')
    if f.startswith('item_'):im.save(o,'WEBP',quality=88,method=5)
    elif f.startswith(('alb','var_')):im.convert('RGB').save(o,'WEBP',quality=94,method=5)
    else:im.convert('RGB').save(o,'WEBP',quality=88,method=5)
