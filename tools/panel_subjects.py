"""Independent primitive fixtures for panel.mjs. Run in a fresh background Blender."""
from pathlib import Path
import bpy
import sys

out = Path(__file__).resolve().parents[1] / 'generated' / 'panel-subjects'
out.mkdir(parents=True, exist_ok=True)

def part(name, center, radii, color, box=False, tilt=0):
    if box:
        bpy.ops.mesh.primitive_cube_add(location=center)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=center)
    obj = bpy.context.object
    obj.name, obj.scale, obj.rotation_euler.y = name, radii, tilt
    mat = bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.diffuse_color = [int(color[j:j+2],16)/255 for j in (0,2,4)] + [1]
    obj.data.materials.append(mat)

fixtures = [
    ('scout', .27, .21, .09, False), ('unit', .32, .20, .24, True),
    ('mage', .24, .29, .38, False), ('porter', .34, .18, .15, False)]
if '--extra' in sys.argv:
    fixtures = [('courier', .25, .215, .20, False),
                ('dancer', .215, .205, .34, False),
                ('guard', .295, .195, .19, True)]
portraits = '--portraits' in sys.argv
if '--seed' in sys.argv:
    import random
    portraits=True
    seed=int(sys.argv[sys.argv.index('--seed')+1])
    rng=random.Random(seed)
    out=out/str(seed)
    out.mkdir()
    fixtures=[(name,rng.uniform(.221,.319),rng.uniform(.184,.269),rng.uniform(.123,.327),name=='slate')
              for name in ('juniper','slate','bay','orchid')]
elif '--final-portraits' in sys.argv:
    portraits=True
    fixtures=[('juniper',.256,.236,.219,False),('slate',.285,.222,.130,True),
              ('bay',.276,.205,.286,False),('orchid',.232,.260,.164,False)]
elif portraits:
    fixtures = [('iris', .238, .248, .138, False), ('copper', .314, .189, .219, True),
                ('reed', .219, .179, .305, False), ('moss', .291, .268, .147, False)]
for name, w, head, reach, block in fixtures:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    part('Body', (0,0,1.06), (w,.18,.41), '154A45',block)
    part('Neck',(0,0,1.48),(.10,.10,.16),'B98656')
    part('Head',(0,-.02,1.57+head*.57),(head,.96*head,head),'B98656',block)
    part('Cap',(0,.005,1.57+head*1.27),(head*1.09,head*1.12,.11),'392637',block)
    for s in (-1,1):
        part('Boot',(.144*s,-.05,.10),(.114,.19,.1),'182235',True)
        part('Leg',(.144*s,0,.49),(.108,.12,.425),'364361',block)
        part('Arm',((w+reach*.53)*s,0,1.10),(.082,.105,.38),'154A45',block,-reach*s*1.25)
        part('Hand',((w+reach)*s,0,.798+reach*.06),(.079,.086,.10),'B98656')
    if name=='mage':
        part('Robe',(0,0,.70),(.37,.25,.43),'3D2343')
    if name in ('porter','scout'):
        part('Pack',(.09 if name=='porter' else 0,.22,1.13),(.26,.146,.286),'593221',True)
    if name=='courier':
        part('Satchel',(-.055,.234,1.05),(.182,.117,.21),'582312',True)
    if name=='dancer':
        bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=.395, radius2=.22, depth=.46, location=(0,0,.71))
        bpy.context.object.scale.y=.68
        bpy.context.object.data.materials.append(bpy.data.materials['154A45'])
    if name=='guard':
        for s in (-1,1):
            part('Pauldron',(.325*s,0,1.39),(.144,.195,.12),'364361')
    if portraits:
        z=1.57+head*.57
        for side in (-1,1):
            part('Sclera',(side*head*.36,-.02-head*(.956 if block else .884),z),(.20*head,.064*head,.135*head),'FFF8F0')
            part('Iris',(side*head*.36,-.02-head*(1.012 if block else .94),z),(.096*head,.04*head,.126*head),'08112A')
            part('Ear',(side*head,0,z-.19*head),(.105*head,.135*head,.20*head),'B98656')
            if name in ('moss','iris','juniper','orchid'):
                part('Temple',(side*head*.91,.024,z-.14*head),(.20*head,.56*head,head*1.08),'392637')
            if name in ('copper','slate'):
                part('Pauldron',(.347*side,0,1.39),(.131,.198,.114),'B04417',True)
        part('Lip',(0,-.02-head*.896,z-.39*head),(.15*head,.095*head,.032*head),'451421')
        part('Belt',(0,0,.90),(.97*w,.184,.047),'35290F',block)
        if name in ('reed','bay'):
            part('Backpack',(0,.209,1.12),(.152,.10,.296),'8D3D17',True)
        if name in ('moss','orchid'):
            part('Skirt',(0,0,.72),(.332,.227,.282),'193159')
        if name=='juniper':
            part('Scarf',(0,-.026,1.434),(.237,.200,.081),'A83C32')
        if name=='orchid':
            part('Ribbon',(.18,-.145,1.90),(.096,.066,.059),'AB2F54')
        if name=='bay':
            part('Hat brim',(0,-.075,1.776),(.251,.250,.025),'634535')
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB')

