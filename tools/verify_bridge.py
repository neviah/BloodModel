"""Run from the repository root with Blender --background --python."""
import bpy
import sys
from pathlib import Path
sys.path.insert(0, str(Path('engines/blender').resolve()))
import bloodmodel_live as live

bpy.ops.wm.read_factory_settings(use_empty=True)
stem = Path(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else Path('generated/lumi-motion')
bpy.ops.import_scene.gltf(filepath=str(stem.with_suffix('.glb').resolve()))
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
scarf = arm.pose.bones['Scarf.A3']
scene = bpy.context.scene
live.attach(arm, stem.with_suffix('.physics.json'), 'bin/bloodlive.dll')

def sample(wind):
    arm['bm_wind'] = wind
    for k in range(1, 20):
        scene.frame_set(k)
        bpy.context.view_layer.update()
    return scarf.head.copy()

a = sample(-9)
b = sample(9)
live.detach(arm)
assert (a-b).length > .002, (a,b)
print("PASS live Blender scarf displacement", (a-b).length)
