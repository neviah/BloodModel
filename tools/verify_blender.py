"""Optional independent import smoke test. Run in factory-startup Blender."""
from pathlib import Path
import sys
import math
import bpy
import bmesh


def verify(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    status = bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=True)
    assert status == {'FINISHED'}, status
    rigs = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    # Blender adds meshes of its own as bone widgets during glTF import.
    widgets = {b.custom_shape for rig in rigs for b in rig.pose.bones if b.custom_shape}
    objects = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in widgets]
    assert objects, "No meshes"
    triangles = 0
    for obj in objects:
        mesh = obj.data
        assert not mesh.validate(verbose=True), obj.name
        assert mesh.materials and all(math.isfinite(c) for v in mesh.vertices for c in v.co)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        # GLB requires a second vertex at a UV seam. Blender may also split
        # it for shading. Join matching positions only on the test copy.
        if mesh.uv_layers:
            bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-8)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges), obj.name
        assert all(f.calc_area() > 0 for f in bm.faces), obj.name
        assert bm.calc_volume(signed=True) > 0, obj.name
        triangles += len(bm.faces)
        bm.free()
    for rig in rigs:
        bound = [o for o in objects if o.find_armature() == rig]
        assert bound and all(o.vertex_groups for o in bound)
        anim = rig.animation_data
        tracks = list(anim.nla_tracks) if anim else []
        print(f"PASS {len(rig.data.bones)} bones | {len(bound)} skinned meshes | {len(tracks)} clips")
        for track in tracks:
            anim.action = track.strips[0].action
            first, last = anim.action.frame_range
            bpy.context.scene.frame_set(round(first + 0.37 * (last - first)))
            deps = bpy.context.evaluated_depsgraph_get()
            for obj in bound:
                mesh = obj.evaluated_get(deps).data
                assert all(math.isfinite(x) for v in mesh.vertices for x in v.co), (obj.name, track.name)
    if any(o.data.uv_layers for o in objects):
        textures = [node.image for mat in bpy.data.materials if mat.use_nodes
                    for node in mat.node_tree.nodes if node.type == 'TEX_IMAGE' and node.image]
        print("Textures", [(im.name, tuple(im.size), im.has_data) for im in set(textures)])
        assert textures and all(im.size[0] > 0 and im.has_data for im in textures)
    print(f"PASS {path.name} | {len(objects)} closed meshes | {triangles} triangles")


for arg in sys.argv[sys.argv.index('--') + 1:]:
    verify(Path(arg).resolve())
