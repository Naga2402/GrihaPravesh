# Exterior of the family house, with its light worked out in advance.
# First the visibility test, in parallel parts:  blender -b -P tools/bake.py -- <Home/blender> <out dir> vis <part> <parts>
# then the bake:                                  blender -b -P tools/bake.py -- <Home/blender> <out dir> [samples] [size]
# Only faces a guest can see from outside are kept; rooms are left behind (they still block light while baking).
import bpy,sys,os,json,math,time,random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a=sys.argv[sys.argv.index('--')+1:];HOME,OUT=a[0],a[1];PART=(int(a[3]),int(a[4])) if len(a)>4 and a[2]=='vis' else None
SPP=int(a[2]) if len(a)>2 and not PART else 64;SIZE=int(a[3]) if len(a)>3 and not PART else 2048
os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=HOME+'/house.glb')
FOL={'foliage','leaf','bloom','blade','mum','mumR','snake','spider','lush','lime','crot'}
SEE={'leafjali','perf','foliage','sign3'}            # holes: rays pass
DROP={'earth','safe','solar'}
mats={};V=[];F=[];N=[];UV=[];M=[];off=0
rnd=random.Random(3)
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    k=o.data.materials[0].name.split('.')[0]
    if k in DROP:continue
    me=o.data;n=len(me.vertices);co=np.empty(n*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    mw=np.array(o.matrix_world);co=co@mw[:3,:3].T+mw[:3,3]
    li=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',li);tri=li.reshape(-1,3)
    uv=np.zeros(len(li)*2,np.float32)
    if me.uv_layers:me.uv_layers[0].data.foreach_get('uv',uv)
    uv=uv.reshape(-1,3,2);nn=np.empty(len(li)*3,np.float32);me.corner_normals.foreach_get('vector',nn);nn=nn.reshape(-1,3,3)@mw[:3,:3].T
    P=co[tri] # t,3,3
    # loose pieces by welded position
    key=np.round(P.reshape(-1,3)*500).astype(np.int64);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1,3);lab=np.arange(inv.max()+1)
    for _ in range(40):
        mn=lab[inv].min(1);old=lab.copy()
        for q in range(3):np.minimum.at(lab,inv[:,q],mn)
        if (old==lab).all():break
    pl=lab[inv[:,0]]
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ln=np.linalg.norm(fn,axis=1,keepdims=True);good=ln[:,0]>1e-7;fn/=np.maximum(ln,1e-9)
    if k not in FOL and k not in('leafjali','sign3'):P=P+fn[:,None]*(((pl*2654435761)%1009)/1009*.016)[:,None,None]
    keep=good.copy()
    if k in('frame','gslat','dark','steel'): # the sliding gate is built again on the page, where it moves
        for l in np.unique(pl):
            q=pl==l;b0=P[q].reshape(-1,3).min(0);b1=P[q].reshape(-1,3).max(0)
            if b0[1]>-55.85 and b1[1]<-55.3 and b1[2]<7 and b0[0]>13.3 and b1[0]<24.7:keep&=~q
    M.append(np.full(keep.sum(),mats.setdefault(k,len(mats))));V.append(P[keep]);N.append(nn[keep]);UV.append(uv[keep])
V=np.concatenate(V);N=np.concatenate(N);UV=np.concatenate(UV);M=np.concatenate(M);names=list(mats);print('triangles',len(V),flush=True)
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
# ---- what can be seen from outside
see=np.isin(M,[mats[k] for k in SEE if k in mats]);occ=np.where(~see)[0]
bvh=BVHTree.FromPolygons(V[occ].reshape(-1,3).tolist(),[(i*3,i*3+1,i*3+2) for i in range(len(occ))])
C=[]
for el,rs in((2,(75,120)),(12,(60,110)),(28,(60,110)),(50,(90,)),(70,(100,))):
    for r in rs:
        for az in range(-84,85,12):
            e=math.radians(el);z=math.radians(az);C.append(Vector((13+r*math.cos(e)*math.sin(z),-30-r*math.cos(e)*math.cos(z),4+r*math.sin(e))))
C+=[Vector((x,y,z)) for y in(-62,-54,-46,-40,-34,-28) for x in(16,20,23) for z in(3.5,7)]
def samples(p):
    L=max(np.linalg.norm(p[1]-p[0]),np.linalg.norm(p[2]-p[1]),np.linalg.norm(p[0]-p[2]));n=1 if L<.8 else 4 if L<4 else 12 if L<12 else 30;o=[(1/3,1/3)]
    while len(o)<n:
        u,v=rnd.random(),rnd.random()
        if u+v<1:o.append((u,v))
    return [p[0]+(p[1]-p[0])*u+(p[2]-p[0])*v for u,v in o]
FN=np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]);FN/=np.linalg.norm(FN,axis=1,keepdims=True)
two=np.isin(M,[mats[k] for k in FOL|SEE if k in mats]);vis=np.zeros(len(V),bool);t0=time.time()
if PART:
    CS=rnd.sample(C,len(C))
    for i in range(PART[0],len(V),PART[1]):
        n=Vector(FN[i]);ok=False
        for s in samples(V[i]):
            s=Vector(s)
            for c in CS:
                d=c-s;f=d.dot(n)
                if not two[i] and f<=0:continue
                L=d.length;d/=L;st=s+(n if f>0 else -n)*.012
                if bvh.ray_cast(st,d,L)[0] is None:ok=True;break
            if ok:break
        vis[i]=ok
    np.save(f'{OUT}/vis{PART[0]}.npy',vis);print('part',PART,round(time.time()-t0),'s',flush=True);sys.exit()
import glob
for f in glob.glob(OUT+'/vis*.npy'):vis|=np.load(f)
assert vis.any(),'run the vis parts first'
print('kept',vis.sum(),'of',len(V),round(time.time()-t0),'s',flush=True);print({k:int((vis&(M==i)).sum()) for k,i in mats.items()},flush=True)
def build(name,sel,ns,two_=False):
    me=bpy.data.meshes.new(name);n=len(sel);me.from_pydata(V[sel].reshape(-1,3).tolist(),[],np.arange(n*3).reshape(-1,3).tolist())
    ids=sorted(set(M[sel]));rm={j:i for i,j in enumerate(ids)}
    for j in ids:me.materials.append(ns[names[j]])
    me.polygons.foreach_set('material_index',[rm[j] for j in M[sel]]);u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',UV[sel].ravel())
    me.polygons.foreach_set('use_smooth',[True]*n);me.normals_split_custom_set(N[sel].reshape(-1,3).tolist());o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
# rough bounce colours, no shine: only diffuse light is stored
COL=dict(wall=(.8,.8,.77),teak=(.4,.17,.05),frame=(.03,.04,.04),stone=(.48,.45,.4),slate=(.17,.18,.19),marble=(.75,.7,.62),tile=(.63,.67,.67),steel=(.5,.5,.5),timber=(.28,.12,.06),white=(.8,.8,.8),mist=(.4,.47,.5),brown=(.14,.09,.05),
 foliage=(.09,.2,.04),leaf=(.08,.17,.04),bloom=(.35,.07,.04),blade=(.11,.19,.04),lush=(.05,.13,.03),lime=(.3,.4,.08),crot=(.3,.08,.03),fair=(.09,.09,.09),split=(.3,.25,.2),gslat=(.2,.08,.04),compound=(.75,.75,.74),kerb=(.4,.38,.34),sett=(.2,.18,.16),grass=(.13,.24,.07),drive=(.52,.48,.42),cream=(.8,.73,.6),slab=(.8,.77,.7),wtile=(.4,.18,.1),deck=(.26,.17,.1),plaster=(.46,.42,.31))
ns={}
for k in names:
    m=bpy.data.materials.new('B_'+k);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*COL.get(k,(.35,.33,.3)),1);b.inputs['Roughness'].default_value=1;b.inputs['Specular IOR Level'].default_value=0
    if k=='glass':b.inputs['Alpha'].default_value=.15
    if k in SEE:b.inputs['Alpha'].default_value=.5
    ns[k]=m
fol=np.isin(M,[mats[k] for k in FOL if k in mats]);house=build('house',np.where(vis&~fol)[0],ns);green=build('green',np.where(vis&fol)[0],ns);rest=build('rest',np.where(~vis)[0],ns)
for o in(house,green,rest):print(o.name,len(o.data.polygons),flush=True)
g0=(-90.,-160.,115.,70.);me=bpy.data.meshes.new('ground');me.from_pydata([(g0[0],g0[1],-.32),(g0[2],g0[1],-.32),(g0[2],g0[3],-.32),(g0[0],g0[3],-.32)],[],[(0,1,2,3)]);u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',[0,0,1,0,1,1,0,1])
gm=bpy.data.materials.new('B_ground');gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.2,.13,.09,1);me.materials.append(gm);ground=bpy.data.objects.new('ground',me);S.collection.objects.link(ground)
# ---- second set of coordinates for the light
def only(o):
    for q in S.objects:q.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
only(house);lm=house.data.uv_layers.new(name='light');house.data.uv_layers.active=lm;lm.active_render=False
import bmesh
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004)
bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=0,area_weight=0,correct_aspect=False,scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();t0=time.time();bpy.ops.uv.pack_islands(rotate=True,margin_method='ADD',margin=1.6/SIZE,shape_method='CONVEX');bpy.ops.object.mode_set(mode='OBJECT');print('packed',round(time.time()-t0),'s verts',len(house.data.vertices),flush=True)
uv=np.empty(len(house.data.loops)*2,np.float32);house.data.uv_layers['light'].data.foreach_get('uv',uv);uv=uv.reshape(-1,3,2);d1=uv[:,1]-uv[:,0];d2=uv[:,2]-uv[:,0];print('atlas used',float(np.abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]).sum()/2),'range',uv.min(),uv.max(),flush=True)
# ---- bake
for k in('house','green','rest','ground'):pass
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(1,1,1,1)
S.render.engine='CYCLES';y=S.cycles;y.device='CPU';y.samples=SPP;y.use_adaptive_sampling=False;y.max_bounces=5;y.diffuse_bounces=4;y.transparent_max_bounces=10;y.sample_clamp_indirect=4;y.caustics_reflective=y.caustics_refractive=False
S.render.threads_mode='FIXED';S.render.threads=max(4,(os.cpu_count() or 8)-3);b=S.render.bake;b.use_pass_direct=b.use_pass_indirect=True;b.use_pass_color=False;b.margin=4;b.margin_type='EXTEND';b.use_clear=True
im={'house':bpy.data.images.new('lh',SIZE,SIZE,float_buffer=True),'ground':bpy.data.images.new('lg',1024,1024,float_buffer=True)}
for i in im.values():i.colorspace_settings.name='Non-Color'
def target(o,i):
    for m in o.data.materials:
        t=m.node_tree.nodes.get('T') or m.node_tree.nodes.new('ShaderNodeTexImage');t.name='T';t.image=i;m.node_tree.nodes.active=t
S.use_nodes=False
def denoise(i,path):
    n=i.size[0];px=np.empty(n*n*4,np.float32);i.pixels.foreach_get(px);return px.reshape(n,n,4)[::-1,:,:3].copy()
raw={}
SUN=(-78,46,92) # page axes x, up, z(south): low, front left, warm
for SET in('sky','sun','lamps'):
    for o in [o for o in bpy.data.objects if o.type=='LIGHT']:bpy.data.objects.remove(o)
    bg.inputs[1].default_value=1 if SET=='sky' else 0;y.samples=SPP
    if SET=='sun':l=bpy.data.lights.new('sun','SUN');l.energy=3;l.angle=.02;o=bpy.data.objects.new('sun',l);S.collection.objects.link(o);o.rotation_euler=Vector((SUN[0],-SUN[2],SUN[1])).to_track_quat('Z','Y').to_euler()
    if SET=='lamps':
        for x,z,yy in [q for q in json.load(open(HOME+'/lights.json')) if abs(q[0]-12)<30 and abs(q[2]-26)<40]:l=bpy.data.lights.new('l','POINT');l.energy=900;l.shadow_soft_size=.5;o=bpy.data.objects.new('l',l);S.collection.objects.link(o);o.location=(x,-yy,z)
    for o in(house,ground):
        t0=time.time();target(o,im[o.name]);only(o)
        if o is house:o.data.uv_layers.active=o.data.uv_layers['light']
        b.target='IMAGE_TEXTURES';bpy.ops.object.bake(type='DIFFUSE');raw[f'{o.name}_{SET}']=denoise(im[o.name],0);im[o.name].filepath_raw=f'{OUT}/{o.name}_{SET}.exr';im[o.name].file_format='OPEN_EXR';im[o.name].save();print(SET,o.name,round(time.time()-t0),'s',flush=True)
    t0=time.time();only(green);c=green.data.color_attributes.new('c_'+SET,'FLOAT_COLOR','CORNER');green.data.color_attributes.active_color=c;b.target='VERTEX_COLORS';bpy.ops.object.bake(type='DIFFUSE')
    q=np.empty(len(green.data.loops)*4,np.float32);c.data.foreach_get('color',q);raw['green_'+SET]=q.reshape(-1,4)[:,:3];print(SET,'green',round(time.time()-t0),'s',flush=True)
    np.savez(OUT+'/raw.npz',**raw)
np.savez(OUT+'/raw.npz',**raw)
# ---- plants carry sun, sky and lamps in one vertex colour
hi={s:float(np.percentile(raw['house_'+s].max(-1)[raw['house_'+s].max(-1)>0],99.5)) for s in('sky','sun','lamps')};print(hi)
for s in('sky','sun','lamps'):green.data.color_attributes.remove(green.data.color_attributes['c_'+s])
c=green.data.color_attributes.new('Color','FLOAT_COLOR','CORNER');q=np.ones((len(green.data.loops),4),np.float32)
for i,s in enumerate(('sun','sky','lamps')):q[:,i]=np.sqrt(np.clip(raw['green_'+s].mean(-1)/hi[s],0,1))
c.data.foreach_set('color',q.ravel());json.dump(dict(hi=hi,sun=SUN,ground=g0),open(OUT+'/light.json','w'))
# ---- export with plain named materials
for o in(house,green):
    for i,m in enumerate(o.data.materials):
        k=m.name[2:];p=bpy.data.materials.get(k) or bpy.data.materials.new(k);o.data.materials[i]=p
for o in(rest,ground):bpy.data.objects.remove(o)
for o in(house,green):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT+'/house-raw.glb',export_format='GLB',use_selection=True,export_yup=True,export_texcoords=True,export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_animations=False)
print('done',flush=True)
