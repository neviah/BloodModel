# Pilot facial study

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
