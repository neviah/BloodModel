"""Live frame-change bridge for unmodified BloodModel glTF armatures."""
import bpy
import ctypes as ct
import json
from mathutils import Vector
from pathlib import Path

_active = {}


def _basis(pose):
    return pose.matrix.to_3x3() @ pose.bone.matrix_local.to_3x3().inverted()


def _vec(offset):
    return Vector((offset[0], -offset[2], offset[1]))


def attach(armature, sidecar, library):
    """Call with an imported bpy armature and two trusted local file paths."""
    cfg = json.loads(Path(sidecar).read_text(encoding='utf8'))
    if cfg['version'] != 1:
        raise ValueError("Unexpected sidecar version")
    bones = [armature.pose.bones[p['name']] for p in cfg['nodes']]
    data = (ct.c_float * len(cfg['payload']))(*cfg['payload'])
    dll = ct.CDLL(str(Path(library).resolve()))
    step = dll.bm_step
    step.argtypes = [ct.POINTER(ct.c_float), ct.c_size_t, ct.c_uint32, ct.c_uint32,
                     ct.c_uint32, ct.c_float, ct.c_float, ct.c_float, ct.c_float,
                     ct.c_float, ct.c_uint32]
    step.restype = ct.c_uint32
    armature['bm_wind'] = 1.6
    armature['bm_forward'] = 1.0
    armature['bm_stiffness'] = 1.0
    previous = None
    clock = remaining = 0.0

    def update(scene, depsgraph=None):
        nonlocal previous, clock, remaining
        frame = scene.frame_current_final
        reset = previous is None or frame < previous or frame - previous > 4
        seconds = 0.0 if reset else (frame - previous) * scene.render.fps_base / scene.render.fps
        if reset:
            remaining = clock = 0.0
        previous = frame
        remaining += min(0.1, seconds)
        basis = [_basis(b) for b in bones]
        def target(node):
            k = node['anchor']
            return bones[k].head + basis[k] @ _vec(node['offset'])
        def write(k, v):
            data[k], data[k+1], data[k+2] = v.x, v.z, -v.y
        for i, node in enumerate(cfg['nodes']):
            write(12*i+1, target(node))
        for i, ball in enumerate(cfg['balls']):
            j = 12*len(bones) + 4*(cfg['links']+i)
            write(j, target(ball))
            data[j+3] = ball['radius']
        while reset or remaining + 1e-9 >= 1/120:
            if not reset:
                remaining -= 1/120
                clock += 1/120
            if not step(data, len(data), len(bones), cfg['links'], len(cfg['balls']),
                        cfg['height'], clock, armature['bm_wind'], armature['bm_forward'],
                        armature['bm_stiffness'], int(reset)):
                raise RuntimeError('Blood rejected the frame')
            reset = False
        for i, node in enumerate(cfg['nodes']):
            if not node['kind']:
                continue
            b = bones[i]
            j = node['parent']
            # Cancel baked secondary translation, preserving the parent rotation.
            v = _vec(data[12*i+4:12*i+7]) - _vec(data[12*j+4:12*j+7])
            rest = b.bone.head_local - bones[j].bone.head_local
            delta = basis[j].inverted_safe() @ v - rest
            b.location = b.bone.matrix_local.to_3x3().inverted_safe() @ delta
    detach(armature)
    _active[armature] = update
    bpy.app.handlers.frame_change_post.append(update)
    update(bpy.context.scene)
    return update


def detach(armature):
    handler = _active.pop(armature, None)
    if handler in bpy.app.handlers.frame_change_post:
        bpy.app.handlers.frame_change_post.remove(handler)
