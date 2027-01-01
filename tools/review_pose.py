"""Evaluate BloodModel assembly clips in Blender and render the main gesture.
Pass GLB paths after --. Output goes beside the source as .pose.png.
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def frame_at(scene, start, end, phase):
    frame = start + phase * (end - start)
    scene.frame_set(math.floor(frame), subframe=frame - math.floor(frame))


def review(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    assert bpy.ops.import_scene.gltf(filepath=str(path)) == {"FINISHED"}
    rig, = [o for o in scene.objects if o.type == 'ARMATURE']
    objects = [o for o in scene.objects if o.type == 'MESH' and o.find_armature() == rig]
    assert objects
    anim = rig.animation_data
    tracks = {t.name: t.strips[0].action for t in anim.nla_tracks}
    assert len(tracks) == 2, tracks
    for t in anim.nla_tracks:
        t.mute = True
    bones = rig.pose.bones
    anchors = [bones['Foot.' + side] for side in 'LR']
    for name, action in tracks.items():
        anim.action = action
        start, end = action.frame_range
        frame_at(scene, start, end, 0)
        rest = [b.matrix.translation.copy() for b in anchors]
        initial = bones['Head'].matrix.copy()
        head_turn = 0.
        minimum = 1.
        # Evaluate played motion in the imported armature and check the
        # placement of the foot bones at every sample, including the seam.
        for sample in range(101):
            frame_at(scene, start, end, sample / 100)
            for bone, foot in zip(anchors, rest):
                assert (bone.matrix.translation - foot).length < 1e-5
            head_turn = max(head_turn, initial.to_quaternion().rotation_difference(
                bones['Head'].matrix.to_quaternion()).angle)
            if 'Eye.L' in bones:
                # The importer can realign a bone's local Y to its child.
                minimum = min(minimum, min(bones['Eye.L'].scale))
        assert head_turn > .04, (name, head_turn)
        if 'Eye.L' in bones:
            assert minimum < .12, (name, minimum)
        print('PLAYED', path.name, name, round(math.degrees(head_turn), 2),
              'degrees, minimum eye scale', round(minimum, 3))
    anim.action = next(action for name, action in tracks.items() if name in ('Greeting','Signal'))
    frame_at(scene, *anim.action.frame_range, .48)
    deps = bpy.context.evaluated_depsgraph_get()
    corners = [obj.matrix_world @ Vector(c) for obj in objects
               for c in obj.evaluated_get(deps).bound_box]
    low, high = [Vector(f(p[i] for p in corners) for i in range(3)) for f in (min, max)]
    center = (low + high) * .5
    size = max(high - low)
    scene.world = bpy.data.worlds.new('Skylight')
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (.83, .89, 1, 1)
    bg.inputs[1].default_value = .7

    def aim(obj, offset):
        obj.location = center + Vector(offset) * size
        obj.rotation_euler = (center-obj.location).to_track_quat('-Z','Y').to_euler()

    for offset, watts, radius in [((-1,-1.7,1.45),95,1.4),((1.2,.8,1.1),125,1.)]:
        bpy.ops.object.light_add(type='AREA')
        lamp = bpy.context.object
        lamp.data.energy = watts * size**2
        lamp.data.size = radius * size
        aim(lamp, offset)
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    # The mechanical and long-sleeve gestures extend toward +Z. View
    # them across the reach so the hand does not obscure its own elbow.
    transverse = 'Gaze.L' in bones and 'Cotton jersey' in bpy.data.objects
    aim(cam, (1.25 if transverse else -1.25, -3., .2))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1.18 * size
    cam.data.clip_start = .001 * size
    cam.data.clip_end = 20 * size
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = scene.render.resolution_y = 880
    scene.render.filepath = str(path.with_suffix('.pose.png'))
    bpy.ops.render.render(write_still=True)


for arg in sys.argv[sys.argv.index('--') + 1:]:
    review(Path(arg).resolve())
