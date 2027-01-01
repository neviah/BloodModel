# Game assets and reference drafts

See the [studio guide](STUDIO.md) for the latest development flags, engine setup and measured comparisons.

This guide covers the local development build after v0.4.0. Use the matching Blood executable, DLL, WebAssembly module and viewer. On Windows, extract the ZIP, open the folder in PowerShell and use the included executable. Node.js 24 runs the optional viewer packager, benchmark host and engine exporter. The prebuilt examples work offline without Node.

## Start from one picture

```powershell
.\bloodmodel.cmd references\lumi.png -Infer figure -Fit -AutoRig -Pbr -Live -Name fig5
.\bloodmodel.cmd references\vase.jpg -Infer object -Fit -Name porcelain
```

Replace the path with a PNG, JPEG or WebP. A single upright neutral figure on a plain or transparent background works best. For a busy background supply a matching white-on-black silhouette with `-Mask`. The generated GLB and atlas contain source pixels. Keep them private unless you have permission to share them.

The [Blood interpreter](project/src/interpret.blood) measures horizontal foreground runs. The figure pass locates the lower gap between legs, estimates the neck from width changes, then makes named 3D cross sections for the skull, torso, limbs and visible appendages. Color samples supply a fallback palette. The object pass estimates a round section at each height for bottle-like objects. Both modes project visible source pixels and emit an editable `.design.json`. For Unix try `bash bloodmodel.sh --infer figure --refine --auto-rig --pbr --live references/lumi.png`.

Inspect `generated/fig5.png` from the side and rear. A contiguous dark shape can merge distinct parts. Hidden sides, thickness and material are estimates. A projected face cannot blink or speak independently. The object mode closes the top and bottom and can include a cast shadow. Use the [modeling guide](GUIDE.md) to add cavities, face layers, hair strands or wings. For buildings use the measured [canal house design](designs/canal-house.mjs) as a starting point.

Copy the generated design to a fresh name under `designs/` before editing. Rebuild the edited recipe with `-Recipe designs/hero.json -AutoRig -Texture -Fit -Name hero`. The regular recipe baker favors the authored palette where the image disagrees with the part. Initial inferred drafts transfer foreground colors directly. Rebuilding from a recipe can therefore change paint. Save a corrected rig separately with `-Rig` when ready. Pass matching `-Side` and `-Back` images to constrain shape and color.

## Compare against an authored model

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Detail -Speech designs\dialogue.json -Refine -Game -Pbr -Live -Engines -Name lumi-studio5
.\bloodmodel.cmd references\canvas.png -Recipe designs\creature.json -AutoRig -Game -Pbr -Live -Name pip
```

Open the generated `.live.html` pages. Select Flap on Pip and rotate the camera to see the wings and leg joints. On Lumi try the wave, rotate the light, then pause and send a gust. A standalone GLB includes materials and baked clips. The interactive solver requires a viewer or host adapter.

- [Game exports](LOD.md) share a skeleton and clips across independently reduced levels. Use `-Game` for full, game and distance versions, or `-Lod 16000` for a separate custom budget.
- [Creature rigs and organic surfaces](CREATURES.md) cover smooth unions, four-legged motion, extra arms, wing controls and articulated tails. Prepare separate named attachments in a neutral pose.
- [Swept contacts](PHYSICS.md) explains the moving sphere, capsule, edge and fabric triangle tests. The engine adapters now use updated sidecars.
- [Benchmarks](BENCHMARK.md) use one set of camera and alignment rules for multiple GLBs or stills. Separate front fit from tests using unseen views.

## Materials

Use `-Pbr` or `--pbr` on a design to add tileable tangent-space normals and packed occlusion, roughness and metal multipliers. Blood generates repeatable pores for skin, thread patterns for fabric, longitudinal hair fibres and brushed detail on metal. Check [the finish rules](project/src/finish.blood) for supported names such as Head, Hair, Jacket and Brass. An authored metal value over 25% selects brushed metal for otherwise unclassified materials. Paint values are RGB or RGB followed by roughness and metal percentages. Explicit colors and projected camera textures can coexist with the surface maps.

The detail UVs are rest-space projections. The browser viewer loads the same maps as a glTF material viewer. The four-view CPU sheet shows base paint and simple lighting. Inspect materials in the interactive viewer. Procedural patterns are approximations. Strongly curved parts can stretch them. Skin pores alone cannot reproduce the light transport or anatomy of a photographed face.

## Reproduce the checks

Run the two authored examples above before the following commands. Pick a fresh benchmark label for a second run.

```powershell
node tools/verify_quality.mjs
node tools/verify_quality.mjs generated/pip
node tools/verify_ccd.mjs
node tools/verify_live.mjs generated/lumi-studio5.glb
node tools/benchmark.mjs levels references/lumi.png front generated/lumi-studio5.glb generated/lumi-studio5.game.glb generated/lumi-studio5.distance.glb
```

The quality check compares all bone transforms, inverse bind matrices and sampled motion tracks, verifies unit tangents and checks the example budgets. The benchmark measures the silhouettes of exported files. Its aligned 512-pixel scores can differ from the fitting report, which uses the original camera before grounding. A score from one camera does not establish accuracy around the rest of the subject.
