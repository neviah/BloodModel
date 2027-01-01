"""Review static, unbatched GLB attachments. Run in factory-startup Blender.

blender -b --factory-startup --python-exit-code 1 -P tools/verify_assembly.py -- generated/studio-robot.glb

An edge means two imported objects have intersecting triangle surfaces in
world space. Every part must have a path back to the main assembly. Isolated
props, floating eyebrows and completely enclosed inserts can legitimately
form separate groups. Review the reported names before changing the model.
This checks surface contact only. Run verify_blender.py for topology checks.
"""
from pathlib import Path
import sys

import bpy
from mathutils.bvhtree import BVHTree


def groups(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    status = bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=True)
    assert status == {"FINISHED"}, status
    assert not any(o.type == "ARMATURE" for o in bpy.context.scene.objects), "Requires a static model"
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    assert len(objects) > 1, "Requires separate editable parts"
    trees = []
    parent = list(range(len(objects)))

    def root(index):
        while index != parent[index]:
            parent[index] = parent[parent[index]]
            index = parent[index]
        return index

    for i, obj in enumerate(objects):
        vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
        triangles = [tuple(t.vertices) for t in obj.data.loop_triangles]
        assert triangles, obj.name
        tree = BVHTree.FromPolygons(vertices, triangles, all_triangles=True)
        for j, other in enumerate(trees):
            if root(i) != root(j) and tree.overlap(other):
                parent[root(j)] = root(i)
        trees.append(tree)
    components = {}
    for i, obj in enumerate(objects):
        components.setdefault(root(i), []).append(obj.name)
    return sorted(components.values(), key=len, reverse=True)


paths = sys.argv[sys.argv.index("--") + 1:]
assert paths, "Supply one or more unbatched static GLBs after --"
issues = []
for arg in paths:
    parts = groups(Path(arg).resolve())
    print(f"{arg} | {len(parts[0])} connected parts in main assembly")
    for part in parts[1:]:
        print(f"Review separate group in {arg} | {', '.join(part)}")
        issues.append(part)
assert not issues, f"{len(issues)} separate groups require visual inspection"
