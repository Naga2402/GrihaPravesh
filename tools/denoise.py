# Cleans the grain out of the baked light: blender -b -P tools/denoise.py -- <bake dir>
import bpy,sys,os
import numpy as np
O=sys.argv[-1];raw=dict(np.load(O+'/raw.npz'));S=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
S.camera=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(S.camera)
S.render.engine='BLENDER_WORKBENCH';S.render.resolution_percentage=100;S.use_nodes=True;n=S.node_tree;n.nodes.clear();S.view_settings.view_transform='Raw';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='32'
I=n.nodes.new('CompositorNodeImage');D=n.nodes.new('CompositorNodeDenoise');C=n.nodes.new('CompositorNodeComposite');D.use_hdr=True;n.links.new(I.outputs[0],D.inputs[0]);n.links.new(D.outputs[0],C.inputs[0])
for k in [k for k in raw if not k.startswith('green')]:
    im=bpy.data.images.load(f'{O}/{k}.exr');im.colorspace_settings.name='Non-Color';I.image=im;w=im.size[0];S.render.resolution_x=S.render.resolution_y=w;S.render.filepath=f'{O}/dn_{k}.exr';bpy.ops.render.render(write_still=True)
    r=bpy.data.images.load(f'{O}/dn_{k}.exr');r.colorspace_settings.name='Non-Color';p=np.empty(w*w*4,np.float32);r.pixels.foreach_get(p);a=p.reshape(w,w,4)[::-1,:,:3].copy();print(k,'mean before',float(raw[k].mean()),'after',float(a.mean()),flush=True);raw[k]=a
np.savez(O+'/raw.npz',**raw)
