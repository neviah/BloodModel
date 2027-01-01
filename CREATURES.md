# Creature rigs and continuous skin

## Onyx

![Onyx walking over ridges in the interactive playground](examples/onyx.png)

[Download the offline playground](https://raw.githubusercontent.com/neviah/BloodModel/main/examples/onyx.html) · [Animated GLB](examples/onyx.glb) · [15-second demonstration](examples/onyx.mp4)

Save the HTML file to your computer and open it in a WebGL 2 browser. No installation is required to play the demo.

From a source checkout with the Blood compiler set up and Node.js 24, run these commands in the project folder.

```powershell
.\bloodmodel.cmd -Build -Test
.\bloodmodel.cmd -BuildLive
node tools/verify_swarm.mjs
node tools/arena.mjs onyx 16 32
```

Open `generated/onyx.html` directly in a WebGL 2 browser. Everything is embedded, including the Blood WebAssembly runtime. The last two arguments select 2–32 segments and 1–64 legs with at most two sockets per segment. Omitting the last number fills every socket. For example, `node tools/arena.mjs scout 9 13` permanently leaves five sockets empty. A one-legged build is a stress test. The controller approximates balance and does not model tipping.

1. Drag to orbit, scroll to zoom and click the ground to steer. Patrol resumes the waypoint circuit. Ridges toggles between the height field and a plane.
2. Shift-click near a foot to remove that leg. Watch adjacent feet widen and the body settle. Lose leg cycles through occupied sockets.
3. Split body cuts the longest section. The front follows your commands and the other sections steer themselves. Regenerate calls them back and regrows missing limbs. Auto repair starts recovery after a delay.
4. Three heads restarts the run. Select Strike to chase moving markers, then sever a head and regenerate. Hits count strikes against these markers. The markers move with the lead section and are practice targets, without enemy AI or combat collisions.

Import `generated/onyx.glb` in a glTF animation viewer. March travels forward for five seconds. Break and Repair shows a three-headed variant losing a leg and head, separating and docking in six seconds. Triple Strike lasts four seconds. Each clip contains world motion sampled at 30 Hz on flat terrain. Animations drive rigid groups, so there is no skinned skeleton, live adaptation or seamless root-motion loop in the GLB. The intermediate `onyx-rest.glb` contains all three heads and every socket for the browser renderer. Use the animated file for playback. The playground batches geometry while the exported file retains many individually editable meshes.

Edit [armor.blood](project/src/armor.blood) for shells, face, tail and limbs. [swarm.blood](live/src/swarm.blood) controls navigation, damage, docking and independent targets. [gait.blood](live/src/gait.blood) handles terrain, stance and two-link inverse kinematics. The [host adapter](live/arena_sim.mjs) advances both kernels at 120 Hz, supplies targets and maps the results to rigid transforms. The [renderer](live/arena_render.js) and [clip writer](tools/armor_clip.mjs) share that map. Keep rest pivots synchronized when changing dimensions. Tight bends can overlap neighboring legs. There is no general self-collision solver or pathfinding around solid obstacles.

## Pip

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
