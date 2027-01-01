# Model the subject in parts

The agent measures and writes a design for each subject. Blood turns that design into a mesh. Use the measurements from `-Study` and optional additional views. Keep one shared scale and mark which depths are estimates. Start with the parts that determine the shape from a diagonal view. A clean outline can conceal a missing face, a fused jacket or a warped joint.

## Choose a construction method

- For mechanical objects, draw the axes of each link. Place rigid housings, pivots and rods as separate solids. Add fasteners and seams where the solids meet. See [the robot](project/src/models/studio_robot.blood).
- For people, construct the head first. Place facial layers along the curvature of the cheeks. Use separate tapered hair locks that overlap the cap. Shape sleeves and hems around the body with enough clearance for the pose. Inspect the back for exposed underlayers. See [the avatar](project/src/models/studio_pix.blood).
- For costumes, create a fitted base and then independent garment panels with thickness. Keep cuffs, lapels, straps and hard details separate. Check profiles and diagonals before any projection. A paint sample is useful for color, but a drawn edge cannot create physical depth.

The [Blood constructors](project/src/construction.blood) also work in JSON and with the matching functions in [model.mjs](tools/model.mjs). Coordinates use the same reference pixels and positive Z toward the camera as other recipes.

| Kind | Rows | Purpose |
|---|---|---|
| `spindle` | Exactly two distinct endpoints `[x,y,z,radius]` | Tapered shafts with beveled end rings along any axis |
| `machined` | Increasing Y sections `[x,y,z,rx,rz]` | Rounded rectangular cross sections for cases and hardware |
| `tailored` | Increasing Y sections `[x,y,z,rx,rz]` | Smooth interpolation between measured sections on soft forms |

Use positive radii. Keep sections evenly spaced and inspect abrupt changes for spline overshoot. The native `tailored` function also accepts an arm direction of +1 or -1 for horizontal sections measured outwards from the canvas center. Use 0 for vertical sections.

## Review before delivery

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Measure -Review -Name lumi-proof
```

Compare the regular four views with `.clay.png` and `.cel.png`. Clay strips the paint and texture. The cel sheet renders both diagonal views, profile and rear with stepped shading and depth contours. These are local review images. GLB viewers use their own lighting. In Bash pass `--review` before the image.

Use `-Measure` to leave authored geometry intact. If trying `-Fit`, save a separate candidate. Fitting now smooths the displacement field, uses 12 and 24 control bands, and bounds cumulative triangle deformation against the starting mesh. Original edge lengths may shrink by up to 20% or grow by 25%. Triangle normals may rotate by up to 45 degrees. These checks do not detect self-intersection or ensure a good likeness. Prefer manual edits on rigid designs.

Optional Blender checks for static GLBs use the following commands. The assembly check expects separate parts and reports surface intersections between parts. Review isolated groups visually, including enclosed inserts. It cannot diagnose excessive overlap.

```powershell
blender -b --factory-startup --offline-mode --python-exit-code 1 -P tools/verify_blender.py -- generated/lumi-proof.glb
blender -b --factory-startup --offline-mode --python-exit-code 1 -P tools/verify_assembly.py -- generated/lumi-proof.glb
blender -b --factory-startup --offline-mode --python-exit-code 1 -P tools/form_review.py -- generated/lumi-proof.glb
```

The last command renders a color and a neutral clay view in Cycles beside the GLB. Use a writable project copy. The same camera direction, normalized framing and lights apply to every file supplied.
