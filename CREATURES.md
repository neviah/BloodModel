# Creature rigs and continuous skin

Try Pip, an original gliding hatchling. The [design](designs/creature.mjs) uses a [JSON recipe](designs/creature.json) and a blank 1000 × 1000 coordinate canvas. The blank canvas supplies no reference evidence.

```powershell
.\bloodmodel.cmd references\canvas.png -Recipe designs\creature.json -AutoRig -Name creature
node tools/verify_motion.mjs generated/creature.glb
```

Open `generated/creature.glb` in a glTF animation viewer. Inspect Idle, Trot, Bound and Flap. For the interactive browser viewer, add `-Live` to the first command. To edit the skeleton, copy `generated/creature.rig.json` to a new file in `designs` and use `-Rig` with that path. To change the shape, edit the source recipe or run `node designs/creature.mjs` after changing the design script. Rebuild with `-AutoRig` when proportions or part names change.

## Automatic skeletons

Supply a neutral pose in the same axes as the [modeling guide](GUIDE.md). The creature faces positive Z with its own left at increasing X. Separate feet and keep all paws roughly level. Match the following labels exactly, using a space and unique suffix to distinguish repeated parts.

| Part name | What Blood measures |
| --- | --- |
| `Quadruped` | A single torso and four attached legs. The solver finds feet in the four lower quadrants and estimates shoulders and hips from their bounds. Keep head and appendages separate. |
| `Body` or `Torso`, with `Foreleg` and `Hindleg` pairs | A separate trunk and four legs. Each leg extends from shoulder or hip to floor. Include a leg on each side of the body. |
| `Forepaw`, `Hindpaw` | Optional paw or claw meshes attach to the corresponding foot by side. |
| `Head`, `Neck`, `Ear`, `Horn`, `Muzzle`, `Nose`, `Cheek` | Head placement, neck transition and rigid facial features. The eye layer names in [ADVANCED.md](ADVANCED.md) also work. |
| `Wing` | One extended wing mesh per side. The X span defines three controls that flap with a phase lag. Matching `Flight trim` pieces reuse the first wing chain on their side. |
| `Tail` | A five-control chain starts near the hips. Sections across the longest axis estimate its curve. Use a gently curved, extended pose. |
| `Extra arm` | Each additional arm gets a separate shoulder, elbow and hand chain. Use one whole limb per part, extending away from the chest. This also works on the upright humanoid rig. |

Wings, tails and extra arms work on either body plan. Their generated joint names include the part index. Trot uses alternating diagonal pairs. Bound uses successive hind and front pairs. Both solve two-link limb angles from a shared stride length and reverse the foreleg bend. Flap animates wings and vertical bob in place. Custom tracks remain available for a different motion. There is no terrain solver or aerodynamic simulation.

## Sculpting and skinning

Use the `organic` recipe kind for a continuous surface with smooth junctions. Each row describes an ellipsoid as `[x,y,z,rx,ry,rz]`, with an optional seventh number for its blending radius in picture pixels. That radius defaults to 40% of the smallest axis radius and must be positive and at most that smallest radius.

```json
{
  "name": "left_arm",
  "kind": "organic",
  "paint": [192,140,110],
  "rows": [
    [630,310,0,50,94,47],
    [636,395,0,38,70,35,22],
    [635,470,6,32,83,33]
  ]
}
```

Blood combines up to 64 overlapping lobes per part with a smooth minimum and extracts their shared exterior using marching tetrahedra. It reuses vertices along lattice edges and smooths the result. Use generous overlaps so narrow connections survive the grid, which samples the longest dimension over 48 cells. Separated lobes may produce disconnected shells. Keep small facial details, clothing and hard mechanical parts separate. Review the result after mesh optimization.

For a continuous skin spanning several branches, `anatomy` is a rig binding mode alongside `bones`, `ribbon` and `field`. List the root and chains in order. The first listed child defines a branching joint's primary shaft. The nearest four influences blend by distance to the inset shafts. Set `width` to the desired falloff radius in picture pixels. For a single arm, use the ordinary ordered `bones` rule. Overlapping limbs can produce unwanted cross-influence. Inspect transitions in motion.

Auto-rigging adds `Bend.` support joints at knees and humanoid elbows. A support is a sibling of the driven joint at the same pivot. It takes half the joint rotation and shares skin weight near the bend to reduce collapse. External animation retargeting needs to retain or recreate these channels. Large joint angles can still pinch. The generated anchors and weights are starting estimates for the named body plans. Unusual poses and tightly curled limbs need manual adjustment.
