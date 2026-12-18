"""Builds a furnished 3BHK apartment in Blender and renders views.
Usage: python build.py --view dollhouse|pano:<room>|still:<room> --state finished|today --w 1600 --h 1000 --spp 96 --out path
"""
import bpy, bmesh, math, sys, json, argparse, random
from mathutils import Vector, Euler

ap=argparse.ArgumentParser();ap.add_argument('--view',default='dollhouse');ap.add_argument('--state',default='finished')
ap.add_argument('--w',type=int,default=1600);ap.add_argument('--h',type=int,default=1000);ap.add_argument('--spp',type=int,default=96)
ap.add_argument('--out',default='/tmp/out.png');ap.add_argument('--meta',default='');ap.add_argument('--probe',default='');ap.add_argument('--pix',default='')
A=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:])
FIN=A.state=='finished';DOLL=A.view=='dollhouse'
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
H=2.9 # floor to ceiling
WH=2.45 if DOLL else H

# ---------------- materials ----------------
MATS={}
def mat(name,color=(0.8,0.8,0.8),rough=0.6,metal=0.0,**kw):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;p=nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    for k,v in kw.items():
        key={'trans':'Transmission Weight','ior':'IOR','coat':'Coat Weight','sheen':'Sheen Weight','emit':'Emission Strength','alpha':'Alpha','sss':'Subsurface Weight'}[k]
        p.inputs[key].default_value=v
    if kw.get('emit'):p.inputs['Emission Color'].default_value=(*color,1)
    MATS[name]=m;return m
def hexc(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4) for x in c)
def nodes(m):
    nt=m.node_tree;return nt,nt.nodes,nt.links,nt.nodes['Principled BSDF']
def coord(nt,scale=(1,1,1),rot=(0,0,0)):
    tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=scale;mp.inputs['Rotation'].default_value=rot
    nt.links.new(tc.outputs['Object'],mp.inputs['Vector']);return mp.outputs['Vector']
def bump(nt,height,strength=0.2,dist=0.01):
    b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=strength;b.inputs['Distance'].default_value=dist
    nt.links.new(height,b.inputs['Height']);nt.links.new(b.outputs['Normal'],nt.nodes['Principled BSDF'].inputs['Normal'])
def wood_floor(name,c1,c2,rot=0):
    if name in MATS:return MATS[name]
    m=mat(name,rough=0.38);nt,N,L,p=nodes(m);v=coord(nt,rot=(0,0,rot))
    br=N.new('ShaderNodeTexBrick');br.inputs['Color1'].default_value=(*hexc(c1),1);br.inputs['Color2'].default_value=(*hexc(c2),1)
    br.inputs['Mortar'].default_value=(*hexc('#3b2a1c'),1);br.inputs['Scale'].default_value=1;br.inputs['Mortar Size'].default_value=0.0025
    br.inputs['Brick Width'].default_value=1.4;br.inputs['Row Height'].default_value=0.19;br.offset=0.37;br.squash=1
    L.new(v,br.inputs['Vector'])
    wv=N.new('ShaderNodeTexWave');wv.inputs['Scale'].default_value=6;wv.inputs['Distortion'].default_value=7;wv.inputs['Detail'].default_value=3
    mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(0.15,4,1);L.new(v,mp.inputs['Vector']);L.new(mp.outputs['Vector'],wv.inputs['Vector'])
    mix=N.new('ShaderNodeMix');mix.data_type='RGBA';mix.blend_type='MULTIPLY';mix.inputs['Factor'].default_value=0.25
    L.new(br.outputs['Color'],mix.inputs[6]);L.new(wv.outputs['Color'],mix.inputs[7]);L.new(mix.outputs[2],p.inputs['Base Color'])
    bump(nt,br.outputs['Fac'],0.35,0.002);return m
def tile(name,c1,c2,size=0.6,ratio=1.0,mortar='#9a9690',rough=0.25,ms=0.003):
    if name in MATS:return MATS[name]
    m=mat(name,rough=rough);nt,N,L,p=nodes(m);v=coord(nt)
    br=N.new('ShaderNodeTexBrick');br.inputs['Color1'].default_value=(*hexc(c1),1);br.inputs['Color2'].default_value=(*hexc(c2),1)
    br.inputs['Mortar'].default_value=(*hexc(mortar),1);br.inputs['Scale'].default_value=1;br.inputs['Mortar Size'].default_value=ms
    br.inputs['Brick Width'].default_value=size*ratio;br.inputs['Row Height'].default_value=size;br.offset=0.0
    L.new(v,br.inputs['Vector']);L.new(br.outputs['Color'],p.inputs['Base Color']);bump(nt,br.outputs['Fac'],0.3,0.002);return m
def marble(name,base,vein,rough=0.15,scale=1.5):
    if name in MATS:return MATS[name]
    m=mat(name,rough=rough);nt,N,L,p=nodes(m);v=coord(nt)
    nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=scale;nz.inputs['Detail'].default_value=12;nz.inputs['Distortion'].default_value=2.5
    L.new(v,nz.inputs['Vector']);cr=N.new('ShaderNodeValToRGB');e=cr.color_ramp.elements
    e[0].position=0.47;e[0].color=(*hexc(base),1);e[1].position=0.5;e[1].color=(*hexc(vein),1)
    e2=e.new(0.53);e2.color=(*hexc(base),1)
    L.new(nz.outputs['Fac'],cr.inputs['Fac']);L.new(cr.outputs['Color'],p.inputs['Base Color']);return m
def fabric(name,c,rough=0.95,scale=180):
    if name in MATS:return MATS[name]
    m=mat(name,hexc(c),rough,sheen=0.6);nt,N,L,p=nodes(m);v=coord(nt)
    nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=scale;L.new(v,nz.inputs['Vector']);bump(nt,nz.outputs['Fac'],0.25,0.002);return m
def noisy(name,c1,c2,scale=4,rough=0.9,bs=0.4):
    if name in MATS:return MATS[name]
    m=mat(name,rough=rough);nt,N,L,p=nodes(m);v=coord(nt)
    nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=scale;nz.inputs['Detail'].default_value=10;L.new(v,nz.inputs['Vector'])
    cr=N.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=(*hexc(c1),1);cr.color_ramp.elements[1].color=(*hexc(c2),1)
    L.new(nz.outputs['Fac'],cr.inputs['Fac']);L.new(cr.outputs['Color'],p.inputs['Base Color'])
    n2=N.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=60;L.new(v,n2.inputs['Vector']);bump(nt,n2.outputs['Fac'],bs,0.003);return m
def brickwall(name):
    if name in MATS:return MATS[name]
    m=mat(name,rough=0.95);nt,N,L,p=nodes(m);v=coord(nt)
    # bricks on both x and y faces: use object coords with a 45 deg trick: map (x+y, z)
    sep=N.new('ShaderNodeSeparateXYZ');L.new(v,sep.inputs['Vector']);ad=N.new('ShaderNodeMath');ad.operation='ADD';L.new(sep.outputs['X'],ad.inputs[0]);L.new(sep.outputs['Y'],ad.inputs[1])
    cmb=N.new('ShaderNodeCombineXYZ');L.new(ad.outputs[0],cmb.inputs['X']);L.new(sep.outputs['Z'],cmb.inputs['Y'])
    br=N.new('ShaderNodeTexBrick');br.inputs['Color1'].default_value=(*hexc('#9c4a30'),1);br.inputs['Color2'].default_value=(*hexc('#b8653f'),1)
    br.inputs['Mortar'].default_value=(*hexc('#a9a196'),1);br.inputs['Scale'].default_value=1;br.inputs['Mortar Size'].default_value=0.012
    br.inputs['Brick Width'].default_value=0.23;br.inputs['Row Height'].default_value=0.085;br.inputs['Bias'].default_value=0.0
    L.new(cmb.outputs['Vector'],br.inputs['Vector']);
    nz=N.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=40;L.new(v,nz.inputs['Vector'])
    mix=N.new('ShaderNodeMix');mix.data_type='RGBA';mix.blend_type='MULTIPLY';mix.inputs['Factor'].default_value=0.35
    L.new(br.outputs['Color'],mix.inputs[6]);L.new(nz.outputs['Color'],mix.inputs[7]);L.new(mix.outputs[2],p.inputs['Base Color'])
    bump(nt,br.outputs['Fac'],0.6,0.006);return m
def facade(name):
    if name in MATS:return MATS[name]
    m=mat(name,rough=0.5);nt,N,L,p=nodes(m);v=coord(nt)
    sep=N.new('ShaderNodeSeparateXYZ');L.new(v,sep.inputs['Vector']);ad=N.new('ShaderNodeMath');ad.operation='ADD';L.new(sep.outputs['X'],ad.inputs[0]);L.new(sep.outputs['Y'],ad.inputs[1])
    cmb=N.new('ShaderNodeCombineXYZ');L.new(ad.outputs[0],cmb.inputs['X']);L.new(sep.outputs['Z'],cmb.inputs['Y'])
    br=N.new('ShaderNodeTexBrick');br.inputs['Color1'].default_value=(*hexc('#4a5560'),1);br.inputs['Color2'].default_value=(*hexc('#6b7782'),1)
    br.inputs['Mortar'].default_value=(*hexc('#d9d4ca'),1);br.inputs['Scale'].default_value=1;br.inputs['Mortar Size'].default_value=0.5
    br.inputs['Brick Width'].default_value=3.2;br.inputs['Row Height'].default_value=3.0;br.offset=0
    L.new(cmb.outputs['Vector'],br.inputs['Vector']);L.new(br.outputs['Color'],p.inputs['Base Color']);return m

if FIN:
    M=dict(wall=mat('paint',hexc('#EFEDE9'),0.92),ceil=mat('ceil',hexc('#F7F6F3'),0.95),
      floor=wood_floor('oak','#B48A62','#9E7550'),tilef=tile('ftile','#D9D6D0','#D2CFC8',0.6),btile=tile('btile','#EEECE8','#E9E6E1',0.3,2.0,'#c9c4bb',0.12,0.002),
      skirt=mat('skirt',hexc('#F4F2EE'),0.5),glass=mat('glass',(1,1,1),0.0,trans=1.0,ior=1.45),frame=mat('frame',hexc('#2B2C2E'),0.4,0.6),
      door=mat('doorw',hexc('#8E6A4C'),0.45),slat=wood_floor('slat','#6E4E36','#5E422D',math.pi/2))
else:
    M=dict(wall=brickwall('brick'),ceil=noisy('conc_c','#8F8B84','#A6A29A',3,0.95),floor=noisy('screed','#8C877F','#A39E95',2.5,0.95,0.6),
      tilef=noisy('screed','#8C877F','#A39E95'),btile=brickwall('brick'),skirt=noisy('screed','#8C877F','#A39E95'),glass=None,frame=mat('steel',hexc('#3a3d40'),0.5,0.8),door=None,slat=None)

# ---------------- geometry helpers ----------------
COL=bpy.data.collections.new('apt');S.collection.children.link(COL)
def box(name,x0,y0,z0,x1,y1,z1,m=None,bev=0.0,seg=2,sub=0):
    me=bpy.data.meshes.new(name);bm=bmesh.new()
    vs=[bm.verts.new((x,y,z)) for z in (z0,z1) for y in (y0,y1) for x in (x0,x1)]
    for f in ((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):bm.faces.new([vs[i] for i in f])
    bm.normal_update();bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(me);bm.free()
    o=bpy.data.objects.new(name,me);COL.objects.link(o)
    if m:o.data.materials.append(m)
    if bev>0:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;b.limit_method='NONE'
    if sub:
        s=o.modifiers.new('s','SUBSURF');s.levels=sub;s.render_levels=sub
    return o
def cyl(name,x,y,z0,z1,r,m,verts=48,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r,radius2=r if r2 is None else r2,depth=z1-z0,location=(x,y,(z0+z1)/2))
    o=bpy.context.active_object;o.name=name;
    for c in o.users_collection:c.objects.unlink(o)
    COL.objects.link(o);o.data.materials.append(m);bpy.ops.object.shade_smooth() if False else None
    for p in o.data.polygons:p.use_smooth=True
    return o
def sphere(name,x,y,z,r,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=(x,y,z));o=bpy.context.active_object;o.name=name;o.scale=sc
    for c in o.users_collection:c.objects.unlink(o)
    COL.objects.link(o);o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def rotz(o,deg,pivot=None):
    import mathutils
    if pivot is None:o.rotation_euler[2]=math.radians(deg);return o
    # rotate mesh about pivot by moving origin
    mw=o.matrix_world.copy();T=mathutils.Matrix.Translation(Vector(pivot));R=mathutils.Matrix.Rotation(math.radians(deg),4,'Z')
    o.matrix_world=T@R@T.inverted()@mw;return o

# ---------------- plan ----------------
W=14.0;D=10.0
ROOMS={ # x0,y0,x1,y1,floor
 'living':(0,0,7.6,5.6,'floor','Living and dining'),'kitchen':(7.6,0,10.4,4.4,'tilef','Kitchen'),'bed2':(10.4,0,14,4.4,'floor','Bedroom 2'),
 'corridor':(7.6,4.4,14,5.6,'floor','Corridor'),'foyer':(7.0,5.6,9.0,10,'floor','Entrance'),'bath2':(9.0,5.6,11.0,8.4,'tilef','Bathroom 2'),
 'store':(9.0,8.4,11.0,10,'tilef','Store'),'bed3':(11.0,5.6,14,10,'floor','Bedroom 3'),'master':(0,5.6,4.6,10,'floor','Main bedroom'),
 'dress':(4.6,5.6,7.0,7.6,'floor','Dressing'),'mbath':(4.6,7.6,7.0,10,'tilef','Main bathroom')}
# openings: (axis,coord,a,b,kind,sill,head)  axis 'y' = wall on y=coord spanning x a..b ; 'x' = wall on x=coord spanning y a..b
OPEN=[('y',0,0.6,5.4,'slide',0,2.4),('y',0,8.3,9.8,'win',1.05,2.2),('y',0,11.2,13.2,'win',0.6,2.3),('x',14,1.2,3.0,'win',0.9,2.3),
 ('y',10,11.3,12.8,'win',0.6,2.3),('x',14,6.8,9.0,'win',0.9,2.3),('x',0,6.6,9.0,'win',0.5,2.3),('y',10,1.0,3.4,'win',0.9,2.3),('y',10,5.3,6.4,'win',1.6,2.2),
 ('x',7.6,1.6,2.9,'arch',0,2.2),('x',7.6,4.4,5.6,'open',0,9),('y',5.6,7.0,9.0,'open',0,9),('y',5.6,9.0,11.0,'openx',0,9),
 ('y',4.4,11.0,11.9,'door',0,2.1),('y',5.6,12.0,12.9,'door',0,2.1),('y',5.6,9.6,10.4,'door',0,2.1),('x',9.0,8.8,9.6,'door',0,2.1),
 ('y',5.6,3.4,4.3,'door',0,2.1),('x',4.6,5.9,6.9,'arch',0,2.2),('y',7.6,5.3,6.1,'door',0,2.1),('y',10,7.5,8.5,'main',0,2.2)]
OPEN=[o for o in OPEN if o[4]!='openx']
# collect wall lines from room rects
lines={}
def addseg(axis,c,a,b):
    lines.setdefault((axis,round(c,3)),[]).append((a,b))
for k,(x0,y0,x1,y1,*_) in ROOMS.items():
    addseg('y',y0,x0,x1);addseg('y',y1,x0,x1);addseg('x',x0,y0,y1);addseg('x',x1,y0,y1)
def merge(iv):
    iv=sorted(iv);out=[]
    for a,b in iv:
        if out and a<=out[-1][1]+1e-6:out[-1]=(out[-1][0],max(out[-1][1],b))
        else:out.append((a,b))
    return out
# remove open edges that are not walls: corridor<->bath2 north side handled by door; corridor to foyer open
NOWALL=[('y',5.6,7.0,9.0),('x',7.6,4.4,5.6)]
def subtract(iv,a,b):
    out=[]
    for x,y in iv:
        if b<=x or a>=y:out.append((x,y));continue
        if a>x:out.append((x,a))
        if b<y:out.append((b,y))
    return out
WALLS=[]
for (axis,c),iv in lines.items():
    iv=merge(iv)
    for ax,cc,a,b in NOWALL:
        if ax==axis and abs(cc-c)<1e-6:iv=subtract(iv,a,b)
    ext=(axis=='y' and c in (0,D)) or (axis=='x' and c in (0,W))
    t=0.23 if ext else 0.12
    for a,b in iv:
        if b-a<0.05:continue
        WALLS.append((axis,c,a,b,t,ext))
def wallbox(axis,c,a,b,t,z0,z1,ext,name='w',ea=True,eb=True):
    if z1<=z0+1e-4:return
    if not ext:
        if ea:a-=t/2-0.006
        if eb:b+=t/2-0.006
    if axis=='y':
        y0,y1=(c-t,c) if (ext and c==0) else ((c,c+t) if (ext and c==D) else (c-t/2,c+t/2))
        return box(name,a,y0,z0,b,y1,z1,M['wall'])
    else:
        x0,x1=(c-t,c) if (ext and c==0) else ((c,c+t) if (ext and c==W) else (c-t/2,c+t/2))
        return box(name,x0,a,z0,x1,b,z1,M['wall'])
for axis,c,a,b,t,ext in WALLS:
    ops=sorted([o for o in OPEN if o[0]==axis and abs(o[1]-c)<1e-6 and o[2]<b and o[3]>a],key=lambda o:o[2])
    cur=a
    for o in ops:
        oa,ob=max(o[2],a),min(o[3],b)
        if oa>cur:wallbox(axis,c,cur,oa,t,0,WH,ext,'w',cur==a,False)
        kind,sill,head=o[4],o[5],o[6]
        if kind not in('open',):
            if sill>0:wallbox(axis,c,oa,ob,t,0,min(sill,WH),ext,'sill',oa==a and oa>a-1,ob==b)
            wallbox(axis,c,oa,ob,t,min(head,WH),WH,ext,'head',False,False)
        o_=(axis,c,oa,ob,t,ext,kind,sill,head);OPEN_DONE=o_
        # frames, glass, doors
        if FIN and kind in('win','slide'):
            th=0.05
            if axis=='y':
                yy=(c-t/2 if c==0 else c+t/2) if ext else c
                fr=[box('fr',oa,yy-th,sill,oa+0.05,yy+th,head,M['frame']),box('fr',ob-0.05,yy-th,sill,ob,yy+th,head,M['frame']),
                    box('fr',oa,yy-th,head-0.05,ob,yy+th,head,M['frame']),box('fr',oa,yy-th,sill,ob,yy+th,sill+0.05,M['frame'])]
                n=max(1,round((ob-oa)/1.3))
                for i in range(1,n):xm=oa+(ob-oa)*i/n;box('mull',xm-0.025,yy-th,sill,xm+0.025,yy+th,head,M['frame'])
                box('glass',oa,yy-0.006,sill,ob,yy+0.006,head,M['glass'])
                if sill>0.3:box('ledge',oa-0.05,yy+th if c==0 else yy-th-0.18,sill-0.02,ob+0.05,yy+th+0.18 if c==0 else yy-th,sill+0.01,M['skirt'])
            else:
                xx=c-(t/2) if ext and c==0 else (c+t/2 if ext else c)
                box('fr',xx-th,oa,sill,xx+th,oa+0.05,head,M['frame']);box('fr',xx-th,ob-0.05,sill,xx+th,ob,head,M['frame'])
                box('fr',xx-th,oa,head-0.05,xx+th,ob,head,M['frame']);box('fr',xx-th,oa,sill,xx+th,ob,sill+0.05,M['frame'])
                n=max(1,round((ob-oa)/1.3))
                for i in range(1,n):ym=oa+(ob-oa)*i/n;box('mull',xx-th,ym-0.025,sill,xx+th,ym+0.025,head,M['frame'])
                box('glass',xx-0.006,oa,sill,xx+0.006,ob,head,M['glass'])
                if sill>0.3:box('ledge',xx+th if c==0 else xx-th-0.18,oa-0.05,sill-0.02,xx+th+0.18 if c==0 else xx-th,ob+0.05,sill+0.01,M['skirt'])
        if FIN and kind in('door','main'):
            # frame + leaf open 70deg
            w=ob-oa;fm=M['skirt'] if kind=='door' else M['frame']
            if axis=='y':
                box('df',oa-0.04,c-t/2-0.01,0,oa,c+t/2+0.01,head+0.04,fm);box('df',ob,c-t/2-0.01,0,ob+0.04,c+t/2+0.01,head+0.04,fm);box('df',oa-0.04,c-t/2-0.01,head,ob+0.04,c+t/2+0.01,head+0.04,fm)
                lf=box('leaf',oa,c-0.02,0.01,ob-0.01,c+0.02,head-0.01,M['door'],0.004)
                sgn=1 if kind=='door' else -1
                rotz(lf,70*sgn,(oa,c,0))
            else:
                box('df',c-t/2-0.01,oa-0.04,0,c+t/2+0.01,oa,head+0.04,fm);box('df',c-t/2-0.01,ob,0,c+t/2+0.01,ob+0.04,head+0.04,fm);box('df',c-t/2-0.01,oa-0.04,head,c+t/2+0.01,ob+0.04,head+0.04,fm)
                lf=box('leaf',c-0.02,oa,0.01,c+0.02,ob-0.01,head-0.01,M['door'],0.004);rotz(lf,-70,(c,oa,0))
        cur=ob
    if cur<b:wallbox(axis,c,cur,b,t,0,WH,ext,'w',cur==a,True)

for (cx,cy) in ((0,0),(W,0),(0,D),(W,D)):box('corner',cx-0.23 if cx==0 else cx,cy-0.23 if cy==0 else cy,0,cx if cx==0 else cx+0.23,cy if cy==0 else cy+0.23,WH,M['wall'])
# floors / ceilings
for k,(x0,y0,x1,y1,fl,label) in ROOMS.items():
    box('floor_'+k,x0,y0,-0.05,x1,y1,0.0,M[fl])
    if not DOLL:box('ceil_'+k,x0,y0,H,x1,y1,H+0.1,M['ceil'])
box('slab',-0.3,-0.3,-0.35,W+0.3,D+0.3,-0.05,mat('slabedge',hexc('#CFCAC0'),0.9))
# skirting
if FIN:
    for axis,c,a0,b0,t,ext in WALLS:
      ivs=[(a0,b0)]
      for o in OPEN:
        if o[0]==axis and abs(o[1]-c)<1e-6 and o[4] in('door','main','arch','open','slide'):ivs=subtract(ivs,o[2],o[3])
      for a,b in ivs:
        for side in (-1,1):
            if axis=='y':
                yy=c+side*(t/2+0.006) if not ext else (c+0.006 if c==0 else c-0.006)
                if ext and side==1:continue
                box('sk',a,yy-0.006,0,b,yy+0.006,0.08,M['skirt'])
            else:
                xx=c+side*(t/2+0.006) if not ext else (c+0.006 if c==0 else c-0.006)
                if ext and side==1:continue
                box('sk',xx-0.006,a,0,xx+0.006,b,0.08,M['skirt'])

# ---------------- balcony + outside ----------------
box('balc_floor',0.5,-1.6,-0.08,5.5,0,0.0,wood_floor('deck','#7E5A3E','#6E4E35') if FIN else M['floor'])
box('balc_slab',0.4,-1.7,-0.35,5.6,0,-0.08,mat('slabedge',hexc('#CFCAC0'),0.9))
if FIN:
    box('rail_g',0.5,-1.62,0,5.5,-1.58,1.05,M['glass']);box('rail_t',0.5,-1.64,1.05,5.5,-1.56,1.09,M['frame'])
    for x in (0.5,5.46):box('rail_s',x,-1.6,0,x+0.04,0,1.09,M['frame'])
else:
    for z in (0.5,1.0):box('rope',0.5,-1.6,z,5.5,-1.58,z+0.02,mat('rope',hexc('#E8742C'),0.7))
# city: ground far below, towers
box('ground',-200,-200,-26,220,220,-25.5,noisy('groundm','#5E6B52','#7D8A6E',0.05,1))
fm=facade('fac');random.seed(9)
for i in range(26):
    ang=random.uniform(math.pi*0.9,math.pi*2.1) if i<20 else random.uniform(0,math.pi)
    r=random.uniform(45,140);cx=7+math.cos(ang)*r;cy=5+math.sin(ang)*r;w=random.uniform(14,26);h=random.uniform(20,75)
    box('tower',cx-w/2,cy-w/2,-25.5,cx+w/2,cy+w/2,-25.5+h,fm)
for i in range(60):
    x=random.uniform(-60,80);y=random.uniform(-90,-25);s=random.uniform(2,4)
    sphere('tree',x,y,-24+s*0.4,s,noisy('leaf','#3f5a32','#5b7a45',1.5,0.9),(1,1,0.85))

# ---------------- furniture (finished) ----------------
def F(name,*a,**k):return box(name,*a,**k)
if FIN:
    W1=mat('walnut',hexc('#5C4130'),0.45);OAK=mat('oakf',hexc('#B08A63'),0.5);BLK=mat('black',hexc('#1E1F21'),0.5);BRASS=mat('brass',hexc('#C8A165'),0.25,1.0)
    WHITE=mat('lac',hexc('#F1EFEA'),0.35);STONE=marble('mrb','#ECE9E3','#A9A39A',0.12);STEEL=mat('steelb',hexc('#B9BCBF'),0.3,1.0)
    SOFA=fabric('sofaf','#8F8A82');CUSH=[fabric('c1','#2F4A56'),fabric('c2','#D9CDB8'),fabric('c3','#A9673F')];RUG=fabric('rugf','#CFC6B6',1.0,90)
    BED=fabric('linen','#EEEBE5');THROW=fabric('throw','#7D8B72');LEAF=mat('leafm',hexc('#3E6B37'),0.6,sss=0.15);POT=mat('pot',hexc('#BFB8AC'),0.8)
    LAMP=mat('lampsh',hexc('#F5EBDC'),0.9,emit=2.2);GLOW=mat('glow',hexc('#FFD9A8'),0.5,emit=6)
    TV=mat('tvs',hexc('#0D0E10'),0.08)
    def plant(x,y,h=1.4,s=1.0):
        cyl('pot',x,y,0,0.42*s,0.2*s,POT,32,0.16*s)
        for i in range(26):
            a=random.uniform(0,6.28);r=random.uniform(0.05,0.32)*s;z=0.5*s+random.uniform(0,h-0.5)*s
            l=sphere('lf',x+math.cos(a)*r,y+math.sin(a)*r,z,0.14*s,LEAF,(1.0,0.32,0.06));l.rotation_euler=(random.uniform(-0.6,0.6),random.uniform(-0.5,0.5),a)
        cyl('stem',x,y,0.4*s,(h-0.1)*s,0.012,W1,8)
    def sofa(x0,y0,length,depth,rot=0,c=None):
        g=[F('sofa_base',x0,y0,0.12,x0+length,y0+depth,0.42,SOFA,0.03,3),F('sofa_back',x0,y0+depth-0.22,0.4,x0+length,y0+depth,0.82,SOFA,0.06,4),
           F('arm',x0,y0,0.4,x0+0.2,y0+depth,0.62,SOFA,0.06,4),F('arm',x0+length-0.2,y0,0.4,x0+length,y0+depth,0.62,SOFA,0.06,4)]
        n=3;cw=(length-0.4)/n
        for i in range(n):
            g.append(F('seat',x0+0.2+i*cw+0.01,y0+0.03,0.42,x0+0.2+(i+1)*cw-0.01,y0+depth-0.2,0.58,SOFA,0.06,5))
            g.append(F('backc',x0+0.2+i*cw+0.02,y0+depth-0.38,0.56,x0+0.2+(i+1)*cw-0.02,y0+depth-0.2,0.98,SOFA,0.08,5))
        for i,cm in enumerate(CUSH):
            cx=x0+0.35+i*(length-0.7)/2;cu=F('cush',cx-0.21,y0+depth-0.48,0.6,cx+0.21,y0+depth-0.34,1.0,cm,0.06,5);cu.rotation_euler=(math.radians(-14),0,math.radians(random.uniform(-8,8)));g.append(cu)
        for (lx,ly) in ((x0+0.08,y0+0.08),(x0+length-0.12,y0+0.08),(x0+0.08,y0+depth-0.12),(x0+length-0.12,y0+depth-0.12)):g.append(F('leg',lx,ly,0,lx+0.04,ly+0.04,0.12,BLK))
        if rot:
            for o in g:rotz(o,rot,(x0+length/2,y0+depth/2,0))
        return g
    # living: TV wall on west (x=0), sofa facing west
    F('slats_bg',0.0,1.4,0,0.05,4.2,H,W1)
    for i in range(28):y=1.42+i*0.1;F('slat',0.05,y,0,0.09,y+0.06,H,mat('slatw',hexc('#7A5638'),0.5))
    F('tvunit',0.1,1.7,0.25,0.55,3.9,0.65,W1,0.01);F('tvunit_top',0.1,1.7,0.65,0.56,3.9,0.68,STONE)
    F('tv',0.12,2.1,1.0,0.17,3.5,1.8,TV,0.005)
    plant(0.5,0.6,1.7,1.1)
    sofa(3.6,1.4,2.8,0.95,-90)
    F('rug',1.2,1.2,0,3.6,4.4,0.012,RUG)
    cyl('ctable',2.4,2.8,0.38,0.42,0.55,STONE,64);cyl('ctbase',2.4,2.8,0,0.38,0.38,W1,64)
    F('book',2.25,2.6,0.42,2.55,2.82,0.46,CUSH[1]);F('book',2.27,2.62,0.46,2.52,2.8,0.48,CUSH[0])
    cyl('vase',2.6,3.0,0.42,0.62,0.07,mat('cer',hexc('#E7E2D8'),0.3),32,0.05)
    # armchair
    ac=[F('ac',1.5,0.55,0.12,2.3,1.35,0.42,CUSH[0],0.05,4),F('acb',1.5,0.55,0.4,2.3,0.75,0.85,CUSH[0],0.06,4),F('aca',1.5,0.55,0.4,1.65,1.35,0.62,CUSH[0],0.05,4),F('aca',2.15,0.55,0.4,2.3,1.35,0.62,CUSH[0],0.05,4)]
    for o in ac:rotz(o,-35,(1.9,0.95,0))
    # floor lamp
    cyl('flb',3.4,4.75,0,0.02,0.16,BLK);cyl('flp',3.4,4.75,0.02,1.55,0.012,BRASS,12);cyl('fls',3.4,4.75,1.4,1.75,0.22,LAMP,48,0.17)
    pl=bpy.data.lights.new('fl','POINT');pl.energy=60;pl.color=(1,0.82,0.6);pl.shadow_soft_size=0.15;o=bpy.data.objects.new('fl',pl);o.location=(3.4,4.75,1.5);COL.objects.link(o)
    # dining
    F('dtable',5.75,1.9,0.72,6.85,3.9,0.76,W1,0.01)
    for (lx,ly) in ((5.85,2.0),(6.7,2.0),(5.85,3.75),(6.7,3.75)):F('dleg',lx,ly,0,lx+0.06,ly+0.06,0.72,W1)
    for (cx,cy,r) in ((5.45,2.35,0),(5.45,2.95,0),(5.45,3.55,0),(7.15,2.35,180),(7.15,2.95,180),(7.15,3.55,180)):
        g=[F('chs',cx-0.22,cy-0.22,0.44,cx+0.22,cy+0.22,0.48,OAK,0.02),F('chb',cx-0.24,cy-0.2,0.48,cx-0.2,cy+0.2,0.9,OAK,0.015)]
        for lx,ly in ((cx-0.2,cy-0.2),(cx+0.17,cy-0.2),(cx-0.2,cy+0.17),(cx+0.17,cy+0.17)):g.append(F('chl',lx,ly,0,lx+0.03,ly+0.03,0.44,OAK))
        if r:
            for o in g:rotz(o,180,(cx,cy,0))
    for py in (2.4,3.4):
        cyl('pcord',6.3,py,1.95,H,0.004,BLK,6);cyl('pshade',6.3,py,1.75,1.95,0.22,BRASS,48,0.04)
        pl=bpy.data.lights.new('pd','POINT');pl.energy=45;pl.color=(1,0.8,0.55);pl.shadow_soft_size=0.08;o=bpy.data.objects.new('pd',pl);o.location=(6.3,py,1.7);COL.objects.link(o)
    # sideboard north wall + art
    F('sideb',5.0,5.1,0.1,7.4,5.54,0.85,W1,0.01);plant(7.1,5.2,0.9,0.6)
    F('art',5.4,5.53,1.25,6.9,5.55,2.25,BLK);F('artc',5.45,5.52,1.3,6.85,5.53,2.2,marble('artm','#C9B79C','#3E4C57',0.8,0.6))
    # bookshelf near master door, west part of north wall
    F('shelfback',0.4,5.5,0,2.9,5.54,2.2,OAK);F('shelfL',0.4,5.2,0,0.44,5.54,2.2,OAK);F('shelfR',2.86,5.2,0,2.9,5.54,2.2,OAK);F('shelfT',0.4,5.2,2.18,2.9,5.54,2.22,OAK)
    for s in range(5):
        z=0.35+s*0.42;F('shelfin',0.45,5.22,z,2.85,5.5,z+0.02,W1)
        xx=0.5
        while xx<2.7:
            bw=random.uniform(0.03,0.06);bh=random.uniform(0.22,0.33);F('bk',xx,5.28,z+0.02,xx+bw,5.48,z+0.02+bh,random.choice(CUSH+[BED,W1]));xx+=bw+0.005
            if random.random()<0.08:xx+=0.2
    # balcony
    plant(0.9,-1.2,1.3,0.9);plant(5.1,-1.25,1.0,0.7)
    for cx in (2.4,3.4):F('bchair',cx-0.3,-1.3,0.2,cx+0.3,-0.75,0.45,fabric('bc','#B9AE9B'),0.05,3);F('bchb',cx-0.3,-1.3,0.45,cx+0.3,-1.2,0.8,fabric('bc','#B9AE9B'),0.04,3)
    cyl('btable',2.9,-1.0,0,0.45,0.25,BLK,32)
    # kitchen
    F('kbase',7.7,0.05,0.1,10.35,0.65,0.86,WHITE,0.005);F('kplinth',7.7,0.1,0,10.35,0.6,0.1,BLK);F('ktop',7.68,0.03,0.86,10.37,0.67,0.9,STONE)
    F('kbase2',9.75,0.65,0.1,10.35,3.3,0.86,WHITE,0.005);F('ktop2',9.73,0.65,0.86,10.37,3.3,0.9,STONE)
    for x in (8.3,8.9,9.5):F('kh',x-0.15,0.655,0.75,x+0.15,0.67,0.77,BRASS)
    F('sink',8.6,0.15,0.82,9.3,0.55,0.9,STEEL);cyl('tap',8.95,0.12,0.9,1.2,0.015,STEEL,12)
    F('hob',9.85,1.4,0.9,10.3,2.2,0.905,BLK);F('chim',9.9,1.45,1.6,10.37,2.15,1.75,STEEL);F('chimd',10.15,1.7,1.75,10.37,1.9,H,STEEL)
    F('kwall',9.98,0.0,1.45,10.37,1.35,2.25,WHITE,0.005);F('kwall2',9.98,2.25,1.45,10.37,3.3,2.25,WHITE,0.005)
    F('fridge',9.65,3.55,0,10.35,4.3,1.85,STEEL,0.01)
    F('backspl',7.7,0.0,0.9,10.37,0.02,1.45,tile('spl','#E9E4DA','#E3DED3',0.075,2.0,'#cfc8bb',0.1,0.0015))
    for y in (1.2,2.8):
        pl=bpy.data.lights.new('kl','POINT');pl.energy=40;pl.color=(1,0.88,0.72);o=bpy.data.objects.new('kl',pl);o.location=(8.8,y,2.75);COL.objects.link(o)
    # bed helper
    def bed(cx,cy,rot,w=1.8,l=2.1,throw=True):
        g=[F('bframe',cx-w/2-0.05,cy-l/2,0,cx+w/2+0.05,cy+l/2,0.3,OAK,0.01),F('mattress',cx-w/2,cy-l/2+0.05,0.3,cx+w/2,cy+l/2,0.52,BED,0.05,4),
           F('duvet',cx-w/2-0.03,cy-l/2+0.1,0.5,cx+w/2+0.03,cy+l/2-0.55,0.6,BED,0.06,5),F('head',cx-w/2-0.1,cy+l/2,0,cx+w/2+0.1,cy+l/2+0.1,1.15,fabric('hb','#6E665C'),0.03,3)]
        for px in (-0.45,0.45):p=F('pillow',cx+px-0.33,cy+l/2-0.52,0.52,cx+px+0.33,cy+l/2-0.12,0.68,BED,0.07,5);p.rotation_euler[0]=math.radians(-12);g.append(p)
        if throw:g.append(F('throw',cx-w/2-0.04,cy-l/2+0.35,0.58,cx+w/2+0.04,cy-l/2+0.85,0.63,THROW,0.02,3))
        for sx in (-1,1):
            tx=cx+sx*(w/2+0.35);g.append(F('nst',tx-0.25,cy+l/2-0.45,0,tx+0.25,cy+l/2-0.02,0.5,W1,0.01))
            g+= [cyl('lb',tx,cy+l/2-0.24,0.5,0.85,0.06,BRASS,16),cyl('ls',tx,cy+l/2-0.24,0.8,1.05,0.15,LAMP,40,0.12)]
            pl=bpy.data.lights.new('bl','POINT');pl.energy=18;pl.color=(1,0.8,0.6);lo=bpy.data.objects.new('bl',pl);lo.location=(tx,cy+l/2-0.24,0.9);COL.objects.link(lo);g.append(lo)
        for o in g:rotz(o,rot,(cx,cy,0))
    # master: headboard on east wall x=4.6, bed centered y=7.9 pointing west
    bed(3.4,7.9,90,1.9,2.1);F('mrug',1.6,6.6,0,3.3,9.2,0.012,fabric('mr','#BDB2A1',1,80))
    F('bench',1.85,7.3,0,2.25,8.5,0.45,fabric('bn','#6E665C'),0.03,3)
    ac2=[F('ac',0.4,8.9,0.12,1.2,9.7,0.42,CUSH[1],0.05,4),F('acb',0.4,9.5,0.4,1.2,9.7,0.85,CUSH[1],0.06,4)];[rotz(o,30,(0.8,9.3,0)) for o in ac2]
    plant(0.45,6.1,1.4,0.8)
    # dressing shelves
    F('wardL',4.75,5.7,0,5.3,7.5,2.4,WHITE,0.005);F('wardR',6.35,5.7,0,6.9,7.5,2.4,WHITE,0.005)
    # bedroom 2: headboard west wall x=10.4
    bed(11.6,2.2,-90,1.5,2.0);F('ward2',12.1,3.75,0,13.85,4.3,2.4,OAK,0.005)
    for x in (12.6,13.1,13.6):F('wh',x,3.735,1.0,x+0.02,3.75,1.5,BRASS)
    F('desk',12.0,0.25,0.72,13.6,0.85,0.76,W1,0.01);[F('dl',x,y,0,x+0.04,y+0.04,0.72,BLK) for x in (12.05,13.5) for y in (0.3,0.78)]
    F('dchair',12.6,0.95,0.44,13.05,1.4,0.5,fabric('dc','#2F4A56'),0.03,3);F('dchb',12.6,1.35,0.5,13.05,1.42,0.95,fabric('dc','#2F4A56'),0.03,3)
    # bedroom 3: headboard west wall x=11.0
    bed(12.1,8.0,-90,1.6,2.0);F('ward3',13.0,5.72,0,13.9,6.3,2.4,WHITE,0.005);plant(13.6,9.5,1.2,0.7)
    # bathrooms
    def bath(x0,y0,x1,y1,vanity_wall):
        for (a,b,c_,d_) in ((x0,y0,x1,y0+0.01),(x0,y1-0.01,x1,y1),(x0,y0,x0+0.01,y1),(x1-0.01,y0,x1,y1)):F('bt',a,b,0,c_,d_,2.1,M['btile'])
        # vanity on west wall
        F('van',x0+0.02,y0+0.4,0.45,x0+0.55,y0+1.4,0.85,W1,0.01);F('vtop',x0+0.02,y0+0.4,0.85,x0+0.57,y0+1.4,0.88,STONE)
        cyl('basin',x0+0.3,y0+0.9,0.88,1.0,0.2,WHITE,40,0.18);F('mirror',x0+0.02,y0+0.45,1.15,x0+0.04,y0+1.35,1.95,mat('mir',(0.95,0.95,0.95),0.02,1.0))
        F('wc',x0+0.2,y1-1.0,0,x0+0.6,y1-0.55,0.4,WHITE,0.08,4);F('wct',x0+0.02,y1-0.98,0.3,x0+0.2,y1-0.57,0.75,WHITE,0.03,3)
        F('showerg',x1-1.0,y0+0.02,0,x1-0.99,y0+1.0,2.0,M['glass']);F('showerf',x1-1.0,y0+0.02,0,x1-0.02,y0+1.0,0.03,tile('sfl','#9E9A94','#96928b',0.1))
        cyl('showerh',x1-0.5,y0+0.5,2.05,2.08,0.12,STEEL,32)
        pl=bpy.data.lights.new('bl','POINT');pl.energy=35;pl.color=(1,0.9,0.78);o=bpy.data.objects.new('bl',pl);o.location=((x0+x1)/2,(y0+y1)/2,2.7);COL.objects.link(o)
    bath(9.0,5.6,11.0,8.4,'w');bath(4.6,7.6,7.0,10.0,'w')
    # foyer
    F('shoe',7.05,8.6,0.15,7.45,9.8,0.9,W1,0.01);F('fmirror',7.03,8.8,1.2,7.05,9.6,2.0,mat('mir',(0.95,0.95,0.95),0.02,1.0));plant(8.75,9.6,1.0,0.6)
    # corridor art
    for x in (10.2,12.7):F('cart',x,5.53,1.3,x+0.9,5.55,2.0,marble('artm2','#D8CDBB','#8C5A3C',0.8,0.9))
    # ceiling downlights (emissive discs) + area lights
    for k,(x0,y0,x1,y1,*_) in ROOMS.items():
        if DOLL:continue
        nx=max(1,round((x1-x0)/2.2));ny=max(1,round((y1-y0)/2.2))
        for i in range(nx):
            for j in range(ny):
                cx=x0+(i+0.5)*(x1-x0)/nx;cy=y0+(j+0.5)*(y1-y0)/ny
                cyl('dl',cx,cy,H-0.01,H,0.05,GLOW,24)
                al=bpy.data.lights.new('al','AREA');al.energy=7;al.size=0.12;al.color=(1,0.93,0.84);o=bpy.data.objects.new('al',al);o.location=(cx,cy,H-0.02);COL.objects.link(o)
else:
    # construction site props
    BR=brickwall('brick');CEM=mat('cement',hexc('#D8D3C8'),0.95);SAND=noisy('sand','#B59A6E','#CDB58A',8,1);ST=mat('rebar',hexc('#4a3c34'),0.6,0.7)
    CON=mat('conduit',hexc('#E06A28'),0.55);WOOD=noisy('ply','#B48D5F','#C9A274',3,0.8)
    def stack(x,y,nx,ny,nz):
        for i in range(nx):
            for j in range(ny):
                for k in range(nz):F('brk',x+i*0.235,y+j*0.115,k*0.085,x+i*0.235+0.225,y+j*0.115+0.105,k*0.085+0.08,BR,0.005)
    stack(5.4,1.0,5,6,5);stack(11.0,6.4,4,5,4);stack(1.0,7.0,4,4,6)
    for i,(x,y) in enumerate(((2.0,1.0),(2.1,1.45),(9.0,2.5),(12.5,2.0),(1.5,8.6))):
        F('bag',x,y,0,x+0.6,y+0.4,0.15,CEM,0.05,4);F('bag',x+0.05,y+0.02,0.15,x+0.65,y+0.42,0.3,CEM,0.05,4)
    cyl('sandheap',3.4,3.6,0,0.55,1.0,SAND,48,0.05);cyl('sandheap2',12.4,8.4,0,0.45,0.8,SAND,48,0.05)
    for i in range(14):F('rod',8.0,3.0+i*0.04,0.02,13.5,3.02+i*0.04,0.04,ST)
    # ladder
    for sx in (0,0.45):o=F('lad',6.0+sx,4.6,0,6.04+sx,4.64,2.6,WOOD);o.rotation_euler[0]=math.radians(-12)
    # plank on trestles
    F('plank',2.5,4.2,0.9,5.0,4.5,0.95,WOOD);[F('tr',x,4.15,0,x+0.05,4.55,0.9,ST) for x in (2.7,4.7)]
    cyl('bucket',4.2,2.4,0,0.32,0.16,mat('bkt',hexc('#2d3035'),0.6),32,0.13)
    # wiring stage: conduits chased into walls
    for (x0,y0,x1,y1) in ((0.02,1.5,0.05,1.53),(0.02,3.8,0.05,3.83),(7.55,0.4,7.58,0.43),(10.36,1.2,10.39,1.23),(4.57,8.0,4.6,8.03),(13.98,2.0,13.99,2.03)):
        F('cv',x0,y0,0.3,x1,y1,2.9,CON)
    F('ch',0.02,1.5,0.28,0.05,3.83,0.31,CON);F('ch2',0.02,1.5,2.5,0.05,3.83,2.53,CON)
    for (x,y) in ((0.04,1.45),(0.04,3.78),(7.56,0.35)):F('swbox',x-0.02,y-0.04,1.1,x+0.02,y+0.08,1.2,mat('box',hexc('#e9e7e2'),0.5))
    if not DOLL:
        for k,(x0,y0,x1,y1,*_) in ROOMS.items():
            pl=bpy.data.lights.new('bulb','POINT');pl.energy=25;pl.color=(1,0.85,0.6);pl.shadow_soft_size=0.03;o=bpy.data.objects.new('b',pl);o.location=((x0+x1)/2,(y0+y1)/2,2.5);COL.objects.link(o)
            sphere('bulbg',(x0+x1)/2,(y0+y1)/2,2.5,0.04,mat('bulbm',(1,0.9,0.7),0.3,emit=20));cyl('cord',(x0+x1)/2,(y0+y1)/2,2.5,H,0.004,mat('black',hexc('#1E1F21'),0.5),6)

# ---------------- world + sun ----------------
wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;wn=wd.node_tree;bg=wn.nodes['Background']
sk=wn.nodes.new('ShaderNodeTexSky');sk.sky_type='MULTIPLE_SCATTERING'
SUN_EL=math.radians(24 if not DOLL else 38);SUN_ROT=math.radians(200)
try:
    sk.sun_elevation=SUN_EL;sk.sun_rotation=SUN_ROT;sk.sun_disc=False;sk.altitude=60
except Exception as e:print('sky',e)
wn.links.new(sk.outputs['Color'],bg.inputs['Color']);bg.inputs['Strength'].default_value=0.9
sl=bpy.data.lights.new('sun','SUN');sl.energy=5.5;sl.angle=math.radians(0.8);sl.color=(1,0.93,0.84)
so=bpy.data.objects.new('sun',sl);COL.objects.link(so)
d=Vector((math.cos(SUN_EL)*math.sin(SUN_ROT),-math.cos(SUN_EL)*math.cos(SUN_ROT),math.sin(SUN_EL)))
so.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
# sky portals on big openings help interior noise
if not DOLL:
    for o in OPEN:
        if o[4] in('win','slide'):
            axis,c,a,b,kind,sill,head=o
            pl=bpy.data.lights.new('portal','AREA');pl.cycles.is_portal=True;pl.shape='RECTANGLE'
            ob=bpy.data.objects.new('portal',pl);COL.objects.link(ob)
            pl.size=b-a;pl.size_y=head-sill
            if axis=='y':ob.location=((a+b)/2,(c-0.3 if c==0 else c+0.3),(sill+head)/2);dv=Vector((0,1 if c==0 else -1,0))
            else:ob.location=((c-0.3 if c==0 else c+0.3),(a+b)/2,(sill+head)/2);dv=Vector((1 if c==0 else -1,0,0))
            ob.rotation_euler=dv.to_track_quat('-Z','Z' if False else 'Y').to_euler() if axis=='x' else dv.to_track_quat('-Z','X').to_euler()

# ---------------- camera ----------------
cd=bpy.data.cameras.new('cam');co=bpy.data.objects.new('cam',cd);COL.objects.link(co);S.camera=co
PANO={'living':(5.0,4.4,1.45),'kitchen':(8.7,2.6,1.5),'master':(1.5,6.4,1.45),'bed2':(13.2,3.1,1.45),'bed3':(13.3,6.9,1.45),'mbath':(5.8,8.6,1.5),'balcony':(3.0,-0.75,1.45),'foyer':(8.0,8.2,1.5),'corridor':(11.5,5.0,1.5),'bath2':(10.2,7.2,1.5)}
STILL={'living':((0.75,0.45,1.4),(5.6,4.2,0.95),20),'kitchen':((7.9,4.2,1.5),(10.0,0.6,1.0),20),'master':((0.3,5.9,1.45),(4.2,8.6,0.8),22)}
if DOLL:
    cd.type='ORTHO';cd.ortho_scale=22
    tgt=Vector((7.95,5.75,0.0));co.location=tgt+Vector((-17,-21,24))
    S.render.film_transparent=True
    for o in list(COL.objects):
        if o.name.startswith(('ground','tower','tree')):o.hide_render=True
    co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler()
    cd.clip_end=300
elif A.view.startswith('pano:'):
    r=A.view.split(':')[1];cd.type='PANO';cd.panorama_type='EQUIRECTANGULAR';co.location=PANO[r];co.rotation_euler=(math.radians(90),0,math.radians(-90))
    cd.clip_end=500
else:
    r=A.view.split(':')[1];p,t,lens=STILL[r];co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();cd.lens=lens;cd.clip_end=500;cd.sensor_width=36

# ---------------- render ----------------
S.render.engine='CYCLES';cy=S.cycles;cy.device='CPU';cy.samples=A.spp;cy.use_adaptive_sampling=True;cy.adaptive_threshold=0.03
cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE'
cy.max_bounces=6;cy.diffuse_bounces=3;cy.glossy_bounces=3;cy.transmission_bounces=6;cy.transparent_max_bounces=6;cy.sample_clamp_indirect=6;cy.caustics_reflective=False;cy.caustics_refractive=False
cy.use_light_tree=True
S.render.resolution_x=A.w;S.render.resolution_y=A.h;S.render.resolution_percentage=100
S.view_settings.view_transform='AgX';
try:S.view_settings.look='AgX - Medium High Contrast'
except Exception as e:print('look',e)
S.view_settings.exposure=0.6 if not DOLL else 0.1
S.render.image_settings.file_format='PNG'
S.render.filepath=A.out
S.render.threads_mode='AUTO'
if A.pix:
    dg=bpy.context.evaluated_depsgraph_get();S.render.resolution_x=A.w;S.render.resolution_y=A.h
    fr=[co.matrix_world@v for v in cd.view_frame(scene=S)]  # tr,br,bl,tl
    for pp in A.pix.split(';'):
        px,py=map(float,pp.split(','));u=px/A.w;v=py/A.h
        top=fr[3].lerp(fr[0],u);bot=fr[2].lerp(fr[1],u);pt=top.lerp(bot,v);o=co.matrix_world.translation;d=(pt-o).normalized()
        hit,loc,nor,idx,ob,_=S.ray_cast(dg,o,d)
        print('PIX',pp,hit and ob.name,ob and ob.data.materials and ob.data.materials[0].name,[round(x,2) for x in loc],[round(x,2) for x in nor])
    sys.exit(0)
if A.probe:
    x0,y0,x1,y1=map(float,A.probe.split(','))
    for o in COL.objects:
        if o.type!='MESH':continue
        bb=[o.matrix_world@Vector(c) for c in o.bound_box];xs=[v.x for v in bb];ys=[v.y for v in bb];zs=[v.z for v in bb]
        if max(xs)>=x0 and min(xs)<=x1 and max(ys)>=y0 and min(ys)<=y1:print('OBJ',o.name,o.data.materials[0].name if o.data.materials else '-',[round(min(xs),2),round(max(xs),2),round(min(ys),2),round(max(ys),2),round(min(zs),2),round(max(zs),2)])
    sys.exit(0)
bpy.ops.render.render(write_still=True)
if A.meta:
    from bpy_extras.object_utils import world_to_camera_view
    meta={'rooms':{}}
    for k,(x0,y0,x1,y1,fl,label) in ROOMS.items():
        v=world_to_camera_view(S,co,Vector(((x0+x1)/2,(y0+y1)/2,0.05)));meta['rooms'][k]={'label':label,'u':round(v.x,4),'v':round(1-v.y,4),'area':round((x1-x0)*(y1-y0),1)}
    meta['pano']={k:list(v) for k,v in PANO.items()}
    json.dump(meta,open(A.meta,'w'),indent=1)
print('DONE',A.out)
