# Illustrated characters

Build a character from an editable recipe with separate named meshes. The supplied Lumi example works offline after setup.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Facial -Rig designs\lumi.rig.json -Live -Name ink-lumi
```

Omit `-Rig designs\lumi.rig.json` for a static model. Inspect the three close-ups, then open the [live viewer](LIVE.md) to check depth while orbiting.

## Preparing your own recipe

- Use a single head named `Head`, `Face`, `Skull and jaw`, `Skull` or `Cranium`. Model facing positive Z with Y up. Separate the hair and ears from the skin.
- [Hair fitting](project/src/adapt_hair.blood) measures head width and crest height. Use closed, evenly sampled rings running from roots to tips. Labels such as `Hair cap`, `Fringe 1`, `Side lock`, `Ponytail` and `Back lock` select the treatment. The pass adds color across the locks, shapes the parting and tapers suitable ends. Keep clips, bands and other ornaments separate.
- [Ear fitting](project/src/adapt_ears.blood) expects two untextured, unpainted outer shells, such as `Ear.L` and `Ear.R`. Set their material to the subject's skin color. The fit uses the ear axis and each ear's dimensions. Optional existing `Concha L` and `Concha R` details provide internal strokes. Label headsets separately. Tall animal ears and implausible placements are skipped.
- For eye and cheek diagnostics, use two `Eye white` parts, two `Eye pupil` parts and a `Smile`. Number duplicate labels. Check the warning array in the face report. A single merged mesh cannot supply these landmarks.

## Starting with a single image

```powershell
.\bloodmodel.cmd references\lumi.png -Infer figure -Complete -Facial -Fit -AutoRig -Live -Name portrait-draft
```

Use a front-facing upright subject with clear margins. The [topology pass](project/src/topology.blood) varies ring counts with part width and adds sections at supported silhouette or color changes. The [face pass](project/src/reconstruction.blood) looks for paired dark markings, a contrasting bridge, cheeks and a mouth. When supported it builds separate curved eye layers and traces the hairline. Ambiguous faces may stay plain. [Color recovery](project/src/visible_palette.blood) samples the visible interior of each part and uses median RGB values. It cannot recover hidden textures or accessories.

Inspect the generated design JSON and adjust the sections, paint and landmarks before treating the draft as a finished model. Fit and rig options are applied after the editable recipe is written.

## Testing expression and reconstruction

Choose **Reaction** in a compatible assembly viewer. Five weighted controls curve the closed mouth and the brows respond when the rig has brow joints. This clip requires a head with two measured eyes, a lip layer and a compatible Mouth joint. It does not simulate speech.

For a repeatable front-only trial, keep a previous executable under `.build`. Run in a fresh Blender background session and choose an unused seed and output label.

```powershell
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/panel_subjects.py -- --seed 438507
$cases = 'juniper','slate','bay','orchid' | ForEach-Object { "generated/panel-subjects/438507/$_.glb" }
node tools/portrait_trial.mjs new-trial .build/ink-baseline.exe @cases
```

Open `generated/new-trial/index.html` and inspect the raw measurements in `report.json`. Both executables receive the same front render and flags. The host uses the same neutral renderer and Blood scorer for both builds. It also samples stance ankles at 240 Hz over the same ground. Four other views are held back for scoring. These procedural figures test variations in dimensions and clothing within a small family of designs. They cannot establish production character quality.

## Pilot facial study

Use a current source build and the local studio pilot recipe and reference. The private study files are separate from the Windows release.

```powershell
.\bloodmodel.cmd references\anime-pilot\prompt\character\5-front.webp -Recipe designs\studio-pilot.json -Sculpt -Review -Assembly -Name pilot-before
.\bloodmodel.cmd references\anime-pilot\prompt\character\5-front.webp -Recipe designs\studio-pilot.json -Facial -Assembly -Name pilot-ink
```

The launchers enable sculpt and review with `-Facial` or `--facial`. Inspect the front, oblique and profile views in `generated/pilot-ink.face.png`. Check the jaw in `generated/pilot-ink.face-clay.png` and load the GLB independently. The first command produces the basic sculpt. The previous facial build in the comparison was archived before the hair and ear changes.

## Hair, ears and illustrated contours

- Adjust the section edges, depth and thickness in [hair_art.blood](project/src/hair_art.blood) to change the sweep of the bangs. Inspect the profile for eyelid clearance and the oblique view for gaps above the ear.
- [strand_pigment.blood](project/src/strand_pigment.blood) samples the hair near the reflection band and writes vertex colors. The crown part lines are tapered geometry. The highlights move with the locks and stay fixed relative to them as the camera moves.
- [ear_art.blood](project/src/ear_art.blood) sculpts a recessed ear on each side. Four tapered curves follow each shell. Inspect the colored folds in the profile and the lobe where the temple lock overlaps it.
- [preview.blood](project/src/preview.blood) uses the visible part and depth per pixel to ink the cel and portrait sheets. Generic GLB viewers show the modeled strokes, custom normals and vertex colors under their own lighting. Screen-space ink and the sharp cel highlight edge are specific to the Blood renderer.

## Adapting to another character

The pilot uses manually calibrated landmarks from the AnimePilot face sheet. Inspect the face dimensions, ring layout and part names before adapting [the jaw cage](project/src/face_cage.blood), [eye surfaces](project/src/orbit.blood) and [portrait colors](project/src/portrait_palette.blood). The pilot preset depends on its particular mesh. The flag alone cannot infer those controls for an arbitrary photograph.

## Reading the diagnostics

Compare `.face.json` files only with a consistent sampling layout. The peak turn measures the sharpest sampled change of direction along the cheek and jaw at 0 and ±32 degrees. These angles are independent of the portrait cameras. A smaller angle can flag a smoother transition but says little about identity. The pupil check tests the center against facial skin. Inspect the lids, lashes, fringe, ears and profile visually as well.
