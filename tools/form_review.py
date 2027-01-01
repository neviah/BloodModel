"""Render a static GLB under consistent lights in paint and grey clay.
Run with Blender in background mode, followed by -- and one or more file names.
"""
import sys
from pathlib import Path
import bpy
from mathutils import Vector

def proof(src):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(src))
    bpy.context.view_layer.update()
    meshes = [o for o in sc.objects if o.type == "MESH"]
    corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo, hi = [Vector(f(p[i] for p in corners) for i in range(3)) for f in (min,max)]
    center = (hi + lo) * .5
    size = max(hi-lo)
    sc.world = bpy.data.worlds.new("Diffuse")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (.83,.89,1,1)
    bg.inputs[1].default_value = .68
    def aim(o,offset):
        o.location = center + Vector(offset)*size
        o.rotation_euler = (center-o.location).to_track_quat('-Z','Y').to_euler()
    for offset,watts,diameter in [((-1,-1.7,1.45),95,1.4),((1.2,.8,1.1),130,1)]:
        bpy.ops.object.light_add(type='AREA')
        o=bpy.context.object
        o.data.energy=watts*size**2
        o.data.size=diameter*size
        aim(o,offset)
    bpy.ops.object.camera_add()
    cam=sc.camera=bpy.context.object
    aim(cam,(1.68,-2.5,.22))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=1.115*size
    cam.data.clip_start=.001*size
    cam.data.clip_end=20*size
    sc.render.engine='CYCLES'
    sc.cycles.samples=5
    sc.cycles.max_bounces=2
    sc.cycles.use_denoising=True
    sc.render.resolution_percentage=100
    sc.render.resolution_x=sc.render.resolution_y=680
    sc.render.film_transparent=True
    sc.view_settings.view_transform='AgX'
    for suffix in ['lit','form']:
        if suffix=='form':
            mat=bpy.data.materials.new('Neutral')
            mat.diffuse_color=(.48,.50,.54,1)
            mat.roughness=.7
            sc.view_layers[0].material_override=mat
        sc.render.filepath=str(src.with_suffix('.'+suffix+'.png'))
        bpy.ops.render.render(write_still=True)

for arg in sys.argv[sys.argv.index('--')+1:]:
    proof(Path(arg).resolve())
