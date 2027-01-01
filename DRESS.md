# Estimate the legs behind a flared garment

Use one upright, front-facing character on a plain or transparent background. Keep the full head, hem and both feet visible.

```powershell
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Fit -AutoRig -Name hero-robe
node tools/verify_outfit.mjs outfit-check
```

Inspect the generated four-view PNG, design JSON and rig. The test uses its own two procedural drawings and requires a fresh folder name. It checks hand placement, a short-hem control, the concealed thighs, the wrap and its 24 rig joints.

When a continuous center silhouette reaches below about 69% of the figure height and flares beyond the waist, the draft can separate a `Robe` from the torso. The wrap has thickness, an open underside, shallow folds and a seam at the back. Blood uses the measured widths along the garment, looks below the hem for the exposed legs and extends them toward an estimated pelvis. This places the automatic hip joint above the hem. Existing open-coat and rigid-body drafts use other rules.

The hidden shapes are guesses. Check each leg's center and radius against the hem from below. In a `section` row the values are X, Y, Z, radius, front depth and rear depth. Each `panel` row stores thickness followed by XYZ triples. Adjust the rows or remove the wrap when a wide object, cloak or crossed legs gave a misleading outline. Rebuild edited designs with `-Recipe`. Any visible motion still needs review for contact, especially where the seam and legs meet. Projection from a front image cannot recover a concealed pattern.

## Single-view check

The local regression used the Mage and Dancer meshes from [the Blender fixture scripts](FIELD.md). Each build received only the front render with figure inference, completion and fitting enabled. The [offline rasterizer](tools/benchmark.mjs) rendered both the Blender original and each resulting GLB from 45° through 315° in 45° increments. The Blood benchmark compared their raw silhouettes. The final two columns average those seven withheld angles.

| Subject | v0.8.0 front | New front | v0.8.0 withheld | New withheld |
|---|---:|---:|---:|---:|
| Dancer | 98.23% | 97.81% | 90.46% | 91.74% |
| Mage | 98.98% | 98.91% | 89.35% | 91.84% |

Both simple figures informed development. Their shoulders can have unnaturally thin connections. This test measures how well the projected shapes hold up as the camera turns. It cannot establish real-world accuracy or recover the exact hidden anatomy.
