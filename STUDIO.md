# BloodModel studio development build

The Windows development ZIP includes the executable, editable sources and local examples. Extract the entire archive. Open [Lumi](examples/lumi-next.live.html) or [Pip](examples/pip-next.live.html) in a WebGL 2 browser. Try Walk on Lumi or Trot on Pip, drag to an angle and zoom out. The badge tells you which geometry level is active. Turn off **Toon shading & ink** for physically based shading. Pause, send a gust and switch **Mesh cloth** off and on to compare the two solvers.

## Start from a picture

Use PowerShell in the project root. Keep a margin around the subject. The viewer packager needs Node.js 24. The native exporter works offline without Node.

```powershell
.\bloodmodel.cmd references\lumi.png -Infer figure -Complete -Fit -AutoRig -Pbr -Live -Name deep
.\bloodmodel.cmd examples\pip-input.png -Infer creature -Fit -AutoRig -Pbr -Game -Batch -Terrain designs\trail.json -Live -Name found
```

The output stem is under `generated`. Inspect the PNG from four angles, the mask, the editable design JSON, the rig and the GLB. The atlas and baked files include source pixels. Keep private inputs and their derivatives local. The examples use original artwork. The profile input is a side render of the authored Pip model.

- **Humanoid**. Use one upright, front-facing subject. [Blood's completion pass](project/src/complete.blood) estimates separate front and rear curves, scalp, neck, rib cage, legs and heels. Leg spacing constrains torso depth when sleeves merge into the outline. A `section` recipe uses rows of `[x, y, z, halfWidth, frontDepth, backDepth]` in reference pixels, sorted top to bottom. Positive Z faces the camera. Use `-Complete` only during inference. Save the resulting design under a new name before editing. Use [additional views](GUIDE.md) to constrain ambiguous shapes.
- **Creature**. Use a clean, left-facing profile. [Blood's profile pass](project/src/profile.blood) looks for separated supports reaching the ground. It infers mirrored pairs, a head, a trunk and a tail and writes `.anatomy.json`. Two through eight detected support bands can drive paired legs. Without distinct pairs it assumes an axial swimmer. A side pose with the near and far paws offset can double the count. Overlapping legs, wings, horns, unusual postures and asymmetric markings need manual corrections. The axial case can misclassify a bird or a seated subject.
- **Edit a profile**. The recipe uses the original side image coordinates. Use `-Recipe designs\edited.json -Profile -Texture -Fit -AutoRig` to fit and project in that frame before turning the result to +Z forward. The rig uses the final orientation. Lateral textures are mirrored to the opposite side where visibility allows. The score is for the supplied profile. The four-view PNG starts at the new front. Follow [the creature guide](CREATURES.md) to separate wings, ears or extra appendages.

A high input overlap measures a silhouette. It cannot certify hidden surfaces, internal detail or a correct skeleton. The automatic drafts retain projected faces. Add eye layers and mouth geometry for articulation. Compare [the automatic draft](examples/deep.png) with [the authored design](examples/lumi-next.png).

## Rebuild the detailed demonstrations

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Detail -Speech designs\dialogue.json -Pbr -Game -Batch -Terrain designs\trail.json -Live -Name lumi-next
.\bloodmodel.cmd references\canvas.png -Recipe designs\creature.json -AutoRig -Game -Batch -Pbr -Terrain designs\trail.json -Live -Name pip-next
```

Use `-Studio` on either command for an optional Cycles PNG. The [Blender host](tools/studio.py) runs in factory startup and offline mode with embedded scripts disabled. Tested with Blender 4.5. Set `BLOODMODEL_BLENDER` to its executable path if it is somewhere else. The preview uses the bind pose. It adds three area lights, skin subsurface scattering, anisotropic hair highlights and microstructure. These scene settings live in the render script. The GLB contains standard PBR maps. The WebGL viewer uses GGX shading with approximations for skin diffusion and two hair lobes. A stylized mesh remains stylized. A photoreal portrait still needs accurate anatomy, high-quality material measurements and a groom.

After building from source on Unix, the corresponding launcher accepts `--complete`, `--profile`, `--terrain FILE`, `--batch`, `--studio` and `--infer creature`. Example commands follow.

```sh
bash bloodmodel.sh --infer figure --complete --auto-rig --pbr --live references/lumi.png
bash bloodmodel.sh --infer creature --auto-rig --pbr --game --batch --terrain designs/trail.json --live examples/pip-input.png
```

## Cloth and walking

[Mesh cloth](live/src/fabric.blood) operates on every vertex of meshes with cloth weights in the full level. The host welds same-position seams within each mesh, provides skin targets and reconstructs normals. Blood applies pinned constraints, stretch, bending, wind, gravity, moving body contacts and swept point-to-triangle self-contact at 60 Hz. Hair and the underlying rig solver run at 120 Hz. The 930 Lumi cloth particles include 58 pins. Open the live page to run this simulation. A generic GLB player uses the baked joint clips. Existing engine physics adapters use the joint solver. The native DLL and WebAssembly export `bm_fabric` for custom integrations. See [the buffer host](live/fabric.mjs) and [contact guide](PHYSICS.md).

The mesh solver is more expensive. Above 65,536 unique particles, 180,000 triangles or 524,288 links the host falls back to the joint solver. At lower levels the viewer also uses that solver. Pin roots with the rig before exporting. Thin layers, coincident surfaces and extreme velocities can still intersect. Contact uses body proxies and a bounded solver.

[Terrain walking](project/src/terrain.blood) reads a JSON array of 4–512 equally spaced elevations in metres. The first sample follows the last. Use one period per stride, gentle slopes and a scale appropriate for the character. A file of four zeros gives a flat track. The exporter plants the feet during stance, follows local slope with ankle rotation, adjusts pelvis height and solves the hip and knee angles. It stores the ground profile and clip travel in `skins[0].extras.bloodModel`. Walk, run, trot and bound retain the terrain solver's substeps, increasing file size. The viewer scrolls the trail under in-place animation. To move through a scene, translate the root forward by the clip's travel per loop. Fore and hind pairs use the terrain solver. Extra middle legs use procedural motion. There is no live terrain raycast or full sole contact solver.

## Geometry levels and engine integration

`-Batch` merges compatible materials using vertex colors, preserving joint weights, interactive eyes, garment controls and contact boundaries. It changes mesh names. Keep an unbatched export for part-level edits. `-Game` produces sibling full, game and distance GLBs. With `-Live`, the page embeds all three and selects by zoom with hysteresis. The three meshes share animation and simulation state. You can also run `node tools/live.mjs generated/lumi-next.glb --levels`. Use `--levels` only with matching exports.

- **Godot 4.5**. Attach [BloodModelLOD.gd](engines/godot/BloodModelLOD.gd) to a Node3D. Place all three imports directly under it with matching transforms. Assign Full, Game and Distance, set height in metres and animate only Full. The adapter binds the other renderers to the Full skeleton. A camera determines projected height. The default thresholds are 56% and 25% of viewport height.
- **Unity**. Attach [BloodModelLOD.cs](engines/unity/BloodModelLOD.cs) to a common parent. Assign matching, active children and use one Animator on Full. It creates LODGroup entries and remaps bones on Awake. Use an importer with vertex color and skin support. This integration still needs a Unity editor test.

The authored Lumi family contains 154,728, 32,000 and 5,998 triangles. Batching reduced the full export from 205 primitives to 53. A renderer may issue additional draws for shadows, outlines and material passes. The WebGL host already uses an indexed draw for the entire body and a second pass for optional ink. It keeps all levels resident.

## Reproduce the comparisons

The local test used the Windows executable from the previous Game development ZIP as baseline and the Studio development build as candidate. The final evaluation used seeds 9135703 and 621839. The [first four results](examples/studio-a.json) and [second four results](examples/studio-b.json) include both binary hashes. Only the torso and leg estimates from the earlier development experiments informed the final revision. The tests used the same generator with fresh subjects. Two generated sleeve paths initially reversed direction at the shoulder. The fixture generator now interpolates those heights monotonically before producing either input.

| Mean across eight figures | Game build | Studio build |
| --- | ---: | ---: |
| Front silhouette IoU | 93.43% | 93.43% |
| Withheld side silhouette IoU | 70.22% | 81.67% |
| Withheld side boundary F1 | 25.89% | 36.38% |
| Absolute stance ankle height error | 14.000 mm | 0.004 mm |
| Maximum drift per walk, averaged | 0.019 mm | 0.017 mm |

Six side silhouettes improved. Subjects 2 and 8 lost 0.07 and 0.45 percentage points. The subject generator can add a pack on the unseen back. The single-view method has no direct observation of that pack. The ankle results describe numerical tracking of the supplied test path at a fixed stride.

See the [interactive report](examples/comparison-studio.html) and [test protocol](BENCHMARK.md). The input is a single front image. Each run builds four original figures and holds out the side and back renders. Both builds use the same camera, mask rules and fitting options, with texture transfer disabled. The baseline walks on flat ground. The candidate receives the same repeating elevation profile used for scoring both clips. The test samples exported joints at 240 Hz. Ankle height is relative to the bind offset. Drift is horizontal displacement during stance after belt motion. Neither metric measures toe penetration. Front and rear masks coincide under orthographic projection after reflection.

Use a fresh label per run. Append a trusted previous BloodModel executable as the last argument of each holdout command for a historical comparison. Without it, the baseline uses the current executable with completion and terrain disabled.

```powershell
node tools/verify_quality.mjs generated/lumi-next
node tools/verify_quality.mjs generated/pip-next
node tools/verify_studio.mjs generated/lumi-next.glb
node tools/verify_ccd.mjs
node tools/verify_profiles.mjs profiles
node tools/holdout.mjs trial-a 9135703
node tools/holdout.mjs trial-b 621839
node tools/compare_holdouts.mjs results trial-a trial-b
```

Open `generated/results.html`. The two input directories retain designs, masks, GLBs, per-view scores, overlap maps, executable hashes and any failures in their reports. The summary requires complete runs with distinct seeds and matching builds. These are variants from a single synthetic generator. Establishing broader accuracy needs independently authored characters, photographs, creatures and comparable third-party outputs.
