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
    objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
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
    if any(o.data.uv_layers for o in objects):
        textures = [node.image for mat in bpy.data.materials if mat.use_nodes
                    for node in mat.node_tree.nodes if node.type == 'TEX_IMAGE' and node.image]
        print("Textures", [(im.name, tuple(im.size), im.has_data) for im in set(textures)])
        assert textures and all(im.size[0] > 0 and im.has_data for im in textures)
    print(f"PASS {path.name} | {len(objects)} closed meshes | {triangles} triangles")


for arg in sys.argv[sys.argv.index('--') + 1:]:
    verify(Path(arg).resolve())
