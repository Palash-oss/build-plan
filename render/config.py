"""Configurator renders for one camera view.
Usage: python config.py -- --cview liv_sofa|liv_tv|kitchen --outdir DIR [--spp 64] [--lspp 40] [--quick]
Outputs (PNG): base.png (beauty without swappable items), alb.png (albedo), mask.png (group ids in R),
 var_<group>_<option>.png (albedo variants), item_<name>.png (RGBA layer with shadows), meta.json
"""
import sys,os,json,math
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def arg(k,d=None):
    return argv[argv.index(k)+1] if k in argv else d
CV=arg('--cview','liv_sofa');OUT=arg('--outdir','/tmp/cfg');SPP=int(arg('--spp',64));LSPP=int(arg('--lspp',40));QUICK='--quick' in argv
RW,RH=(800,500) if QUICK else (1600,1000)
os.makedirs(OUT,exist_ok=True)
src=open('/home/claude/apt/build.py').read();cut=src.index('# ---------------- camera ----------------')
sys.argv=['build.py','--','--view','still:living','--state','finished']
exec(compile(src[:cut],'build_scene','exec'))
from mathutils import Vector
import bpy
# ---- remove/hide existing swappable items, then build item variants ----
HIDE=('tv','flb','flp','fls','fl','pcord','pshade','pd','fridge')
for o in list(COL.objects):
    base=o.name.split('.')[0]
    if base in HIDE:o.hide_render=True;o.hide_viewport=True
ITEMS={}
def item(name,objs):
    for o in objs:o['item']=name
    ITEMS.setdefault(name,[]).extend(objs)
STEEL=MATS['steelb'];BLK=MATS['black'];BRASS=MATS['brass'];WHITE=MATS['lac'];TV=MATS['tvs']
LAMP=MATS['lampsh']
def light(name,loc,e,col=(1,0.82,0.6),r=0.1):
    l=bpy.data.lights.new(name,'POINT');l.energy=e;l.color=col;l.shadow_soft_size=r;o=bpy.data.objects.new(name,l);o.location=loc;COL.objects.link(o);return o
# TVs on the slat wall, centred y=2.8
for nm,w,h in (('tv55',1.24,0.72),('tv65',1.45,0.84),('tv75',1.68,0.97)):
    z0=1.05;item(nm,[F(nm+'_s',0.12,2.8-w/2,z0,0.165,2.8+w/2,z0+h,TV,0.005),F(nm+'_b',0.1,2.8-w/2+0.02,z0+0.02,0.12,2.8+w/2-0.02,z0+h-0.02,BLK)])
item('soundbar',[F('sb',0.12,2.35,0.7,0.24,3.25,0.78,BLK,0.02)])
item('ac',[F('ac_b',0.1,2.25,2.3,0.34,3.35,2.62,mat('acw',hexc('#F2F2EF'),0.35),0.03,3),F('ac_v',0.33,2.3,2.32,0.345,3.3,2.36,mat('acg',hexc('#C9CAC8'),0.4))])
fan=[cyl('fan_rod',2.4,2.8,2.55,H,0.015,BRASS,12),cyl('fan_hub',2.4,2.8,2.45,2.58,0.11,BRASS,32)]
for i in range(3):
    b=F('fan_bl',2.4+0.1,2.8-0.07,2.5,2.4+0.78,2.8+0.07,2.515,mat('fanw',hexc('#6B4A33'),0.5),0.01);rotz(b,i*120,(2.4,2.8,0));fan.append(b)
item('fan',fan)
item('floorlamp',[cyl('flb2',3.4,4.75,0,0.02,0.16,BLK),cyl('flp2',3.4,4.75,0.02,1.55,0.012,BRASS,12),cyl('fls2',3.4,4.75,1.4,1.75,0.22,LAMP,48,0.17),light('fll',(3.4,4.75,1.5),60)])
pend=[]
for py in (2.4,3.4):pend+=[cyl('pc2',6.3,py,1.95,H,0.004,BLK,6),cyl('ps2',6.3,py,1.75,1.95,0.22,BRASS,48,0.04),light('pdl',(6.3,py,1.7),45,(1,0.8,0.55),0.08)]
item('pendants',pend)
# kitchen
item('fridge_single',[F('fs',9.75,3.65,0,10.35,4.3,1.6,STEEL,0.01),F('fsh',9.73,3.7,0.9,9.75,3.75,1.4,BLK)])
item('fridge_double',[F('fd',9.65,3.55,0,10.35,4.3,1.85,STEEL,0.01),F('fdh',9.63,3.6,0.95,9.65,3.65,1.6,BLK),F('fdh2',9.63,3.6,0.3,9.65,3.65,0.8,BLK)])
item('fridge_sbs',[F('fb',9.55,3.4,0,10.35,4.3,1.85,mat('blksteel',hexc('#3A3D40'),0.3,0.8),0.01),F('fbl',9.53,3.84,0.4,9.55,3.86,1.6,STEEL)])
item('microwave',[F('mw',9.8,2.5,0.9,10.3,3.05,1.2,BLK,0.01),F('mwd',9.79,2.55,0.95,9.8,2.9,1.15,mat('mwg',hexc('#15171a'),0.1))])
item('dishwasher',[F('dw',7.85,0.66,0.1,8.45,0.68,0.84,STEEL,0.003)])
# ---- groups for recolouring ----
GROUP={'paint':1,'slatw':2,'oak':3,'sofaf':4,'rugf':5,'walnut':7,'ceil':8,'lac':9,'mrb':10,'spl':11,'ftile':12}
SHELL={'w','sill','head','corner','slab','fr','mull','glass','ledge','df','leaf','sk','slats_bg','slat','backspl','bt','balc_floor','balc_slab','rail_g','rail_t','rail_s','ground','tower','tree','dl'}
# ---- views ----
VIEWS={'liv_sofa':((0.75,0.45,1.42),(5.6,4.2,0.95),20,['floorlamp','pendants']),
 'liv_tv':((6.9,4.3,1.5),(0.3,2.0,1.05),19,['tv55','tv65','tv75','soundbar','ac','fan','floorlamp']),
 'kitchen':((7.75,2.3,1.6),(10.3,2.0,1.0),16,['fridge_single','fridge_double','fridge_sbs','microwave','dishwasher'])}
p,t,lens,its=VIEWS[CV]
cd=bpy.data.cameras.new('cam');co=bpy.data.objects.new('cam',cd);COL.objects.link(co);S.camera=co
co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();cd.lens=lens;cd.sensor_width=36;cd.clip_end=500
S.render.engine='CYCLES';cy=S.cycles;cy.device='CPU';cy.use_adaptive_sampling=True;cy.adaptive_threshold=0.03
cy.max_bounces=6;cy.diffuse_bounces=3;cy.glossy_bounces=3;cy.transmission_bounces=6;cy.sample_clamp_indirect=6;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.use_light_tree=True
S.render.dither_intensity=0;S.render.resolution_x=RW;S.render.resolution_y=RH;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG'
def beauty_mode():
    S.view_settings.view_transform='AgX'
    try:S.view_settings.look='AgX - Medium High Contrast'
    except Exception:pass
    S.view_settings.exposure=0.6;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.filter_width=1.5;cy.max_bounces=6
def flat_mode(spp,fw):
    S.view_settings.view_transform='Standard';S.view_settings.look='None';S.view_settings.exposure=0;S.view_settings.gamma=1
    cy.samples=spp;cy.use_denoising=False;cy.filter_width=fw;cy.max_bounces=0;cy.use_adaptive_sampling=False
def render(path):
    S.render.filepath=os.path.join(OUT,path);bpy.ops.render.render(write_still=True);print('WROTE',path,flush=True)
def set_items(visible):
    for n,objs in ITEMS.items():
        for o in objs:o.hide_render=n not in visible
ONLY=arg('--items');ONLY=ONLY.split(',') if ONLY else None
# 1. base beauty without items
if not ONLY:set_items(set());beauty_mode();cy.samples=SPP;S.render.film_transparent=False;render('base.png')
# 2. albedo + 3. mask : swap surface outputs
saved={}
def surf_link(m):
    nt=m.node_tree;out=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0];return nt,out
def albedo_override():
    for m in list(bpy.data.materials):
        if not m.node_tree:continue
        nt,out=surf_link(m);p=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED']
        if not p:continue
        p=p[0];em=nt.nodes.new('ShaderNodeEmission');em.name='ALB'
        bc=p.inputs['Base Color']
        if bc.is_linked:nt.links.new(bc.links[0].from_socket,em.inputs['Color'])
        else:em.inputs['Color'].default_value=bc.default_value
        saved[m.name]=out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].is_linked else None
        nt.links.new(em.outputs['Emission'],out.inputs['Surface'])
def restore():
    for m in bpy.data.materials:
        if m.name in saved and saved[m.name] is not None:
            nt,out=surf_link(m);nt.links.new(saved[m.name],out.inputs['Surface'])
        if m.node_tree:
            for n in [n for n in m.node_tree.nodes if n.name.startswith(('ALB','MSK'))]:m.node_tree.nodes.remove(n)
    saved.clear()
def s2l(c):return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
def mask_override():
    for m in list(bpy.data.materials):
        if not m.node_tree:continue
        nt,out=surf_link(m);g=0
        for k,v in GROUP.items():
            if m.name==k or m.name.startswith(k+'.'):g=v
        em=nt.nodes.new('ShaderNodeEmission');em.name='MSK';val=s2l(g*16/255);em.inputs['Color'].default_value=(val,0,0,1)
        saved[m.name]=out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].is_linked else None
        nt.links.new(em.outputs['Emission'],out.inputs['Surface'])
wstr=S.world.node_tree.nodes['Background'].inputs['Strength'];w0=wstr.default_value
hidden_lights=[o for o in COL.objects if o.type=='LIGHT' and not o.hide_render]
for o in hidden_lights:o.hide_render=True
wstr.default_value=0
if not ONLY:
    albedo_override();flat_mode(8,1.5);render('alb.png');restore()
    mask_override();flat_mode(1,0.01);render('mask.png');restore()
# 4. albedo variants
def swap_mat(old,new):
    for o in COL.objects:
        if o.type=='MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name==old.name:o.data.materials[0]=new
VAR={}
if CV.startswith('liv'):
    VAR['oak']={'walnut':wood_floor('fl_walnut','#6B4A33','#5A3D2A'),'marble':marble('fl_marble','#E9E6E0','#B5AEA4',0.12,1.2),'kota':noisy('fl_kota','#6E7D72','#7F8D80',3,0.6,0.15),'tile':tile('fl_tile','#CFCBC4','#C8C4BC',0.8)}
else:
    VAR['mrb']={'granite':noisy('ct_granite','#1D1E20','#3A3B3E',60,0.2,0.05),'quartz':marble('ct_quartz','#E8DFD0','#CDBEA6',0.15,3)}
    VAR['ftile']={'white':tile('kt_white','#EEEDEA','#E8E7E3',0.6),'terrazzo':noisy('kt_terr','#D9D3C8','#B9AE9E',40,0.3,0.05)}
for g,opts in (VAR.items() if not ONLY else []):
    base=MATS[g]
    for on,nm in opts.items():
        swap_mat(base,nm);albedo_override();flat_mode(8,1.5);render(f'var_{g}_{on}.png');restore();swap_mat(nm,base)
for o in hidden_lights:o.hide_render=False
wstr.default_value=w0
# 5. item layers: render the real scene with the item (same seed as base) + an exact item mask; combined offline
from bpy_extras.object_utils import world_to_camera_view
def border_for(it):
    pts=[]
    for o in ITEMS[it]:
        if o.type!='MESH':continue
        for c in o.bound_box:
            v=o.matrix_world@Vector(c)
            for dx in (-0.6,0.6):
                for dy in (-0.6,0.6):
                    for z in (v.z,0.0):pts.append(Vector((v.x+dx,v.y+dy,z)))
    uv=[world_to_camera_view(S,co,p) for p in pts]
    uv=[u for u in uv if u.z>0]
    if not uv:return None
    xs=[min(1,max(0,u.x)) for u in uv];ys=[min(1,max(0,u.y)) for u in uv]
    return max(0,min(xs)-0.04),min(1,max(xs)+0.04),max(0,min(ys)-0.04),min(1,max(ys)+0.04)
WHITE_E=bpy.data.materials.new('MSKW');WHITE_E.use_nodes=True;nt=WHITE_E.node_tree;out=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0];em=nt.nodes.new('ShaderNodeEmission');em.inputs['Color'].default_value=(1,1,1,1);nt.links.new(em.outputs[0],out.inputs['Surface'])
BLACK_E=bpy.data.materials.new('MSKB');BLACK_E.use_nodes=True;nt=BLACK_E.node_tree;out=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0];em=nt.nodes.new('ShaderNodeEmission');em.inputs['Color'].default_value=(0,0,0,1);nt.links.new(em.outputs[0],out.inputs['Surface'])
S.render.use_crop_to_border=False;S.render.image_settings.color_mode='RGBA'
for it in (ONLY or its):
    set_items({it});b=border_for(it)
    if b:S.render.use_border=True;S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=b
    S.render.film_transparent=False;beauty_mode();cy.samples=SPP;cy.use_adaptive_sampling=True;cy.max_bounces=6
    render(f'with_{it}.png')
    keep={}
    for o in COL.objects:
        if o.type=='MESH' and not o.hide_render:
            keep[o.name]=[m for m in o.data.materials];mm=WHITE_E if o.get('item')==it else BLACK_E
            for i in range(len(o.data.materials)):o.data.materials[i]=mm
            if not o.data.materials:o.data.materials.append(mm);keep[o.name]=[]
    hl=[o for o in COL.objects if o.type=='LIGHT' and not o.hide_render]
    for o in hl:o.hide_render=True
    w0b=wstr.default_value;wstr.default_value=0
    flat_mode(6,1.0);render(f'imask_{it}.png')
    wstr.default_value=w0b
    for o in hl:o.hide_render=False
    for o in COL.objects:
        if o.name in keep:
            ms=keep[o.name]
            if not ms:o.data.materials.clear()
            else:
                for i in range(len(ms)):o.data.materials[i]=ms[i]
    S.render.use_border=False
json.dump({'view':CV,'w':RW,'h':RH,'groups':GROUP,'variants':{g:list(o.keys()) for g,o in VAR.items()},'items':its},open(os.path.join(OUT,'meta.json'),'w'))
print('CFGDONE',CV)
