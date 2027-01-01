"""Optional Cycles host for a local GLB exported by BloodModel."""
import math
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

src, dest = (Path(x).resolve() for x in sys.argv[sys.argv.index("--") + 1:])
if src.suffix.lower() != ".glb" or dest.suffix.lower() != ".png":
    raise ValueError("Pass an input GLB and a separate PNG output")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(src), merge_vertices=False)
rigs = [o for o in scene.objects if o.type == "ARMATURE"]
for rig in rigs:
    rig.data.pose_position = "REST"
widgets = {b.custom_shape for rig in rigs for b in rig.pose.bones if b.custom_shape}
for obj in widgets:
    obj.hide_render = True
bpy.context.view_layer.update()
meshes = [o for o in scene.objects if o.type == "MESH" and o not in widgets]
corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo, hi = [Vector(f(p[i] for p in corners) for i in range(3)) for f in (min, max)]
center = (hi + lo) * .5
size = max(hi - lo)
if not math.isfinite(size) or size < 1e-6:
    raise ValueError("Empty scene")

# Leave Blood's paint, tangents, normal, roughness and occlusion maps intact.
seen = set()
for obj in meshes:
    for mat in obj.data.materials:
        if mat in seen or not mat or not mat.use_nodes:
            continue
        seen.add(mat)
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not shader:
            continue
        bs = shader.inputs
        name = obj.name.lower()
        skin = re.match(r"head|skin|neck|nose|cheek|finger|hand|thumb|face", name)
        hair = re.match(r"hair|fringe|braid|side (tail|fringe|layer)|back lock|ponytail", name)
        cloth = re.match(r"skirt|tunic|scarf|jacket|fabric|sleeve|robe|shirt|cape", name)
        if skin:
            bs["Subsurface Weight"].default_value = .29
            bs["Subsurface Scale"].default_value = .003 * size
            bs["Subsurface Radius"].default_value = (1., .48, .24)
            bs["IOR"].default_value = 1.4
        elif hair:
            bs["Anisotropic"].default_value = .72
            bs["Sheen Weight"].default_value = .18
            bs["Coat Weight"].default_value = .12
            bs["Coat Roughness"].default_value = .29
            tangent = nodes.new("ShaderNodeTangent")
            tangent.direction_type = "UV_MAP" if obj.data.uv_layers else "RADIAL"
            links.new(tangent.outputs[0], bs["Tangent"])
        elif cloth:
            bs["Sheen Weight"].default_value = .22
            bs["Sheen Roughness"].default_value = .65
        if not (skin or hair):
            continue
        pos = nodes.new("ShaderNodeTexCoord")
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (1., 1., .045) if hair else (1., 1., 1.)
        links.new(pos.outputs["Object"], scale.inputs[0])
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = (820 if hair else 530) / size
        noise.inputs["Detail"].default_value = 2.
        links.new(scale.outputs[0], noise.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .18 if hair else .09
        bump.inputs["Distance"].default_value = .00024 * size
        links.new(noise.outputs["Fac"], bump.inputs["Height"])
        if bs["Normal"].is_linked:
            links.new(bs["Normal"].links[0].from_socket, bump.inputs["Normal"])
        links.new(bump.outputs[0], bs["Normal"])

scene.world = bpy.data.worlds.new("Skylight")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (.62, .72, .92, 1)
bg.inputs[1].default_value = .48
bpy.ops.mesh.primitive_plane_add(size=200 * size, location=(center.x, center.y, lo.z-.0001*size))
floor = bpy.data.materials.new("Seamless grey")
floor.diffuse_color = (.38, .445, .56, 1)
bpy.context.object.data.materials.append(floor)

def aim(obj, offset):
    obj.location = center + Vector(offset) * size
    obj.rotation_euler = (center - obj.location).to_track_quat("-Z", "Y").to_euler()

for offset, watts, radius, color in [
        ((-1.2, -1.4, 1.7), 105, 1.28, (1., .85, .73)),
        ((1.6, -.9, .4), 48, 1.65, (.73, .86, 1.)),
        ((.6, 1.1, 1.3), 145, 1.05, (.84, .92, 1.))]:
    bpy.ops.object.light_add(type="AREA")
    lamp = bpy.context.object
    aim(lamp, offset)
    lamp.data.energy = watts * size**2
    lamp.data.shape = "DISK"
    lamp.data.size = radius * size
    lamp.data.color = color

bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
aim(camera, (.91, -2.8, .31))
camera.data.type = "ORTHO"
camera.data.clip_start = .001 * size
camera.data.clip_end = 150 * size
bpy.context.view_layer.update()
projected = [camera.matrix_world.inverted() @ p for p in corners]
camera.data.ortho_scale = 2.15 * max(max(abs(v.x), abs(v.y)) for v in projected)
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 12
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = True
scene.cycles.seed = 42
scene.render.resolution_x = scene.render.resolution_y = 880
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(dest)
scene.render.use_file_extension = False
bpy.ops.render.render(write_still=True)
