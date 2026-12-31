# Rigging and animation in BloodModel

Blood builds the skeleton, computes weights, solves poses, simulates secondary motion and writes standard glTF 2.0 skins and animations. A rig is a second JSON file alongside the model recipe. You can edit the two independently. Leave out the rig to keep a static model.

![Idle, wave, sprint and bow from the animated GLB](examples/lumi-poses.png)

## Play the example

Download the [animated Lumi GLB](examples/lumi-motion.glb) or build it in the Windows release folder.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Name lumi-motion
```

On a Unix source build use `bash bloodmodel.sh --rig designs/lumi.rig.json references/lumi.png designs/lumi-studio.json`. The native program accepts `--rig FILE` at the end of its usual arguments.

Open the GLB in a glTF viewer with an animation selector. In Blender, import glTF 2.0, select the BloodModel armature and choose an action in the Dope Sheet’s Action Editor. Use the clip’s frame range for playback. The PNG from the launcher shows the neutral bind pose. Add `-Live` with Node.js 24 to create an [interactive viewer](LIVE.md) with real-time hair, cloth and eye reflections.

| Clips | What to inspect |
| --- | --- |
| Idle, Wave, Bow | Blink, changing gaze and mouth shape, hands, neck, hair tips and scarf |
| Stroll, Walk, Brisk walk | Level planted feet, alternating steps and arm swing |
| Jog, Run, Sprint | Brief airborne phases, knee recovery, torso lean and garment motion |

All nine clips loop in place. To travel in a scene, animate a parent object at the pace of the stance foot. For Lumi the expected straight-line speed in metres per second is twice the hip-to-ankle length times intensity times reach, divided by the product of clip seconds and support fraction. Reach and support fraction are 0.31 and 0.50 for walking, 0.39 and 0.36 for running. There is no built-in path following or terrain adaptation.

## Start from a new picture

For an upright humanoid, first review the pose overlay described in the [README](README.md). Node.js 24 and curl are needed for the optional landmark setup.

```powershell
.\bloodmodel.cmd -SetupPose
.\bloodmodel.cmd references\hero.png -Pose -Name hero
node tools/figure.mjs hero --rig
.\bloodmodel.cmd references\hero.png -Recipe designs\hero-draft.json -Rig designs\hero-draft.rig.json -Name hero-motion
```

Use a fresh name. The helper preserves existing drafts. It writes a rough 15-part figure and a 19-joint rig, with idle and, for upright legs with near-level ankles, walk and run. It uses reviewed outline estimates when present. Large heads, hidden limbs or perspective can confuse pose detection. Inspect joint pivots, clearances and sole heights before refining the model. Author separate hair, eyes and garment pieces to get the detail in the demo. The agent can write both files directly when the subject needs different anatomy or the optional detector is unavailable.

## Write a rig

Use the [complete Lumi rig](designs/lumi.rig.json) as an example. The top level has five arrays. Keep all five, using empty arrays for unused features. A minimal single-joint example rocks the whole model slightly about a point in a 600 × 800 picture.

```json
{
  "joints": [
    {"name":"Hips","parent":"","at":[300,563,0],"kind":"bone"}
  ],
  "bindings": [
    {"parts":["*"],"joints":["Hips"],"mode":"rigid","width":1}
  ],
  "links": [],
  "colliders": [],
  "clips": [{
    "name":"Rock","style":"custom","seconds":2,"intensity":1,"wind":0,
    "tracks":[{"joint":"Hips","frames":[
      [0,0,0,0,0,0,0], [0.5,0,0,5,0,0,0], [1,0,0,0,0,0,0]
    ]}]
  }]
}
```

### Pivots and skin

- List 1 to 192 uniquely named joints, parent first. Use a single root of kind `bone` with an empty parent. Each `at` is an absolute rest coordinate in the same picture pixels as the model. X points right, Y down, Z toward the viewer. The exporter converts to metres and grounds the model. Use `bone` for kinematic controls, `hair` or `cloth` for simulated particles. Place kinematic roots at the scalp or seams. Give each particle a distinct position from its parent.
- Give every mesh a binding. The first matching rule wins. A label matches a full part name or a prefix followed by a space. Put specific labels before generic ones. A final `*` is optional. Exact joint names take priority. A missing joint name is tried with `.L` for a part centered at or right of the root in the picture and `.R` for the other side. Use full names for turned or asymmetric poses.
- Use a positive `width` in pixels. `rigid` attaches to the first joint. `bones` blends across pivots with the given half-width. `ribbon` blends from one particle to the next along a strip. `field` weights the nearest four controls by distance and uses width as a falloff scale. List chain controls in order. Give trim and matching garment panels the same rule.
- Review the rig after fitting. Fitting moves vertices while pivots retain the authored picture coordinates. A fitted static pose can need different joint positions. The one-piece cutout mode cannot be rigged.

### Clips and face

Use up to 16 unique clip names. Duration is 0.4 to 10 seconds, intensity 0 to 1.5 and signed wind −20 to 20. An empty clips list exports an editable skin alone. Styles are `idle`, `walk`, `run` and `custom`. The procedural body controls use the names in the example. Gaits require descending `Thigh.L` → `Shin.L` → `Foot.L` and matching `.R` chains, with thighs parented to the root. Use a roughly vertical, symmetric bind pose. The two-link leg solver works in the forward and vertical plane. Use custom tracks for other body plans.

Key a bone with `[phase, rx, ry, rz, dx, dy, dz]`. Phase rises strictly from 0 to 1. Use the same first and last transform. Rotations are local degrees around X, Y and Z. Translations are parent-space picture pixels, with positive Y down. Tracks ease between keys and are applied over the style pose. Custom starts in the bind pose. The solver samples at about 30 frames per second.

![Gaze, blink and wave close-ups](examples/lumi-face.png)

For movable eyes, layer the whites, pupils, irises, glints and lashes on the curved face. Follow the Eye → Gaze → Glint and Eye → Lid hierarchy for each side. Use a Mouth control for the smile and optional Brow controls. Non-custom clips at least two seconds long add expression motion. Blood shades named Head, Cheek, Eye white, Eye iris and Amber iris surfaces in vertex colors. Eye highlights also use glossy materials. Dense geometry helps close-ups. A layered face with an `Eye iris` part keeps authored head and facial colors when texture baking is enabled. Inspect the atlas and edges near the moving lids. Start with authored colors for animated faces. These controls do not include speech visemes.

### Hair and clothes

Each simulated particle connects to its parent at its rest distance. Add pairs of joint names to `links` to brace adjacent cloth rows and diagonals. Attach collision spheres to moving bones with `{"joint":"Chest","at":[300,453,0],"radius":68}`. Centers and radii use bind-pose pixels. Up to 1,024 extra links and 64 spheres are supported.

The Blood solver integrates inertia, drag, gravity, gusts and a pull toward the moving bind shape. It projects lengths and sphere contacts six times per substep, with four substeps per output frame. Two warm-up cycles precede the recorded cycle. The GLB stores the resulting joint transforms. Ordinary GLB playback uses the precomputed response. [BloodModel’s live viewer](LIVE.md) recomputes motion from the embedded rig and adjustable wind. Neither solver guarantees full fabric self-collision or intersection-free meshes.

## Verify an export

```powershell
.\bloodmodel.cmd -Test
node tools/verify_motion.mjs generated/hero-motion.glb
node tools/verify_motion.mjs generated/lumi-motion.glb --preview
blender --background --factory-startup --python-exit-code 1 --python tools/verify_blender.py -- generated/lumi-motion.glb
```

Blood tests need the source toolchain. The independent Node checker reads packed BloodModel GLBs and checks weights, inverse binds, samples and loop closure. The optional `--preview` mode is specific to the original untextured Lumi demo. It checks the six gaits, dynamic motion and blink, then draws two diagnostic PNGs in `generated/` using the exported skin. The optional Blender check imports the GLB, checks closed meshes and evaluates a pose from each track. Always watch a full cycle and inspect several viewing angles. Numerical checks do not measure resemblance to the reference.
