# Packs what bake.py made into small web files: python tools/pack.py <Home/blender> <bake dir> <assets/film/house>
import sys,json,struct,io,os,subprocess,shutil
from concurrent.futures import ThreadPoolExecutor
JOBS=ThreadPoolExecutor(4);later=[]
import numpy as np
from PIL import Image
HOME,B,O=sys.argv[1:4];os.makedirs(O,exist_ok=True)
f=open(HOME+'/house.glb','rb').read();n=struct.unpack('<I',f[12:16])[0];j=json.loads(f[20:20+n]);bin_=f[28+n:]
g=open(B+'/house-raw.glb','rb').read();n2=struct.unpack('<I',g[12:16])[0];used={m['name'] for m in json.loads(g[20:20+n2])['materials']}
mats={}
for m in j['materials']:
    if m['name'] not in used:continue
    p=m.get('pbrMetallicRoughness',{});e=dict(c=[round(x,3) for x in p.get('baseColorFactor',[1,1,1])[:3]],r=round(p.get('roughnessFactor',1),2),m=round(p.get('metallicFactor',1),2));t=p.get('baseColorTexture')
    if t:
        im=j['images'][j['textures'][t['index']]['source']];b=j['bufferViews'][im['bufferView']];o=b.get('byteOffset',0);x=Image.open(io.BytesIO(bin_[o:o+b['byteLength']]))
        a=m.get('alphaMode');x=x if m['name'] in('foliage','leafjali','perf','sign3') else x.convert('RGB');dst=f"{O}/{m['name']}.webp"
        if not os.path.exists(dst):x.save(dst,quality=74,method=4)
        e['t']=1;e['s']=t.get('extensions',{}).get('KHR_texture_transform',{}).get('scale',[1,1])
    mats[m['name']]=e
z=np.load(B+'/raw.npz');L=json.load(open(B+'/light.json'))
def save(a,q,name):Image.fromarray((np.sqrt(np.clip(a/q,0,1))*255+.5).astype(np.uint8)).save(f'{O}/{name}.webp',quality=82,method=4);print(name,round(q,3),os.path.getsize(f'{O}/{name}.webp')//1024,'KB')
try:
    import cv2;soft=lambda a:cv2.bilateralFilter(a.astype(np.float32),5,.12*float(np.percentile(a,98)),1.6)
except ImportError:soft=lambda a:a
for s in('sky','sun','lamps'):
    later+=[JOBS.submit(lambda a,q,n:save(soft(a),q,n),z[o+'_'+s],L['hi'][s],n) for o,n in(('house',s),('ground','ground_'+s))]
json.dump(dict(mats=mats,hi=L['hi'],sun=L['sun'],ground=L['ground']),open(O+'/house.json','w'),separators=(',',':'))
npx=shutil.which('npx');r=subprocess.run([npx,'--yes','@gltf-transform/cli@4.1.1','optimize',B+'/house-raw.glb',O+'/house.glb','--compress','meshopt','--texture-compress','false','--simplify','false','--palette','false','--flatten','false','--join','false','--instance','false','--prune','false'],capture_output=True);print(r.stdout[-300:],r.stderr[-300:])
for f in later:f.result()
print(sorted((x,os.path.getsize(O+'/'+x)//1024) for x in os.listdir(O)))
