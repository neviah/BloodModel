# Comparing exported models

Run from the project root with Node.js 24.24 or later and a matching BloodModel executable under `bin/`. The host uses only built-in Node modules. It reads GLB geometry directly and passes images to the [Blood image scorer](project/src/benchmark.blood). It never runs the modeling tool that generated a candidate.

## Reproduce a comparison

Start with the [three Lumi exports](LOD.md). Give each run a new label. The example uses the same front reference for all three files.

```powershell
node tools/benchmark.mjs lumi-front references/lumi.png front generated/lumi-levels.glb generated/lumi-levels.game.glb generated/lumi-levels.distance.glb
```

To compare different tools, use the **same subject, exact input images, neutral pose and camera**. Supply the GLBs from each tool in one invocation and record the tool versions, prompts, settings, elapsed build times and manual edits separately. Use only references and outputs you may evaluate. The benchmark can also score pre-rendered PNG, JPEG and WebP files. When using these inputs, supply one clean foreground on a transparent or plain background with a margin. The view argument describes an existing render and cannot rotate it. Use equivalent images for all candidates when comparing materials.

```text
node tools/benchmark.mjs LABEL REFERENCE.png front|side|back MODEL.glb [OTHER.glb RENDER.png ...]
```

For GLBs, Y points up. The front camera looks toward −Z, the side camera toward −X with the subject facing image left, and the back camera toward +Z. Reorient mismatched axes or export matched views before comparing. Run the command separately for each reference. Reserve a side or rear image during modeling to test how well geometry matches a view the modeler never saw.

## Read the outputs

- `generated/LABEL.json` records the input and scorer hashes, host environment, per-candidate metrics, files and warnings. Labels must begin with a letter and contain at most 63 letters, digits, hyphens or underscores. Use a fresh label each time to avoid overwriting results.
- `generated/LABEL-0.png` is the first candidate image, with later inputs numbered from 1. GLBs use a 768 × 768 orthographic default-pose render with nested node transforms, skin matrices, base colors and vertex colors. Pre-rendered images are scored in their supplied orientation.
- `generated/LABEL-0.score.png` marks overlap in navy, missing regions in teal and extra regions in orange. Check each image and proof visually before accepting a score. The underlying values are in `.score.json` and in the summary under `models[0].score`.

Blood segments both images and aligns the center and height of their foreground bounds to a 512-pixel subject height. It preserves aspect ratio. This measures shape independently of overall scale and margins.

| Metric | Interpretation |
|---|---|
| `iou` | Intersection divided by union of foreground pixels. Higher is better. |
| `precision`, `recall` | Fractions of candidate and reference foreground covered by the intersection. |
| `boundary_f1` | Harmonic mean of contour matches within three pixels, measured both ways. |
| `rgb_mae` | Mean absolute channel error across the union, with coverage mismatches charged 255. Lower is better. |
| `triangles`, `vertices`, `meshes`, `primitives` | Active scene counts, including each instance. `bytes` measures the complete input file. |
| `joints`, `clips` | Unique active skin joints, clip durations, channel counts, changing keys and maximum first/last value gaps. Rotation uses the shortest equivalent quaternion angle. Translation is measured in local metres. |
| `softwareRaster.medianMs` | Median CPU time for seven z-buffer draws after two warmups. Excludes parsing, pose assembly, projection, PNG encoding and scoring. Compare on the same machine under similar load. |

## Limits

The software renderer intentionally uses two-sided opaque geometry and unlit colors. It omits textures, alpha cutouts, shader effects, physics and animation playback. Texture-heavy models can have misleading RGB scores. For those cases use equivalent pre-rendered images from a shared renderer. Animated channel counts measure changed key values, ignoring interpolation tangents. Endpoint differences flag potential loop jumps. One-shot clips and deliberate root motion can have large endpoint differences.

The GLB reader supports a single embedded binary buffer, uncompressed triangles, packed or interleaved attributes and default-pose skins. Sparse accessors, compressed geometry, GPU instancing and nonzero default morph weights are unsupported. A failed candidate records an error in the summary and the command exits unsuccessfully. No geometry timing or animation statistics are inferred from an image.

A front silhouette alone cannot establish correct depth, visually convincing motion or engine frame rate. A published resource budget is useful for planning. Establishing comparative quality requires actual matching model outputs and a jointly defined test set.
