# Matched silhouette tests

See [the development panel](PANEL.md) for the subsequent fitting changes and tests.

## Local results

The automatic three-view run used the same front, side and rear reference files for both BloodModel builds and BloodLathe. The fitter now refines 24 horizontal bands at 48 and 96 bands and gives profile depth extra iterations. The thresholds were developed while looking at this subject. The table reports outer silhouette overlap on the exported model.

| Method | Front | Side | Rear | Three-view mean |
| --- | ---: | ---: | ---: | ---: |
| BloodModel v0.5.0 automatic | 94.80% | 85.37% | 92.80% | 90.99% |
| BloodModel v0.6.0 automatic | 94.89% | 94.05% | 92.78% | 93.91% |
| BloodLathe spin | 91.84% | 93.60% | 92.80% | 92.75% |
| AnimePilot JPEG estimate | unavailable | 81.18% | 89.95% | unavailable |

The automatic draft has 21,360 triangles and projects the eyes and clothing onto simple volumes. It visibly distorts markings and merges some boot and coat shapes. An individually authored BloodModel design scored 92.57% on the same mean despite much more detailed geometry. The score alone cannot rank visual quality. The AnimePilot still is a separate approximate reference.

### Unseen angles

A second test used the first synthetic subject from seed 9135703 in the Studio harness. Both methods received the three cardinal views, then the scorer compared their meshes to the source mesh at four diagonal angles. Average raw silhouette overlap was 93.30% for BloodModel and 92.56% for BloodLathe. The source is one simple procedural BloodModel character. This test has a home-tool bias. An independent collection would give stronger evidence.

```powershell
node tools/withheld.mjs angles original.glb generated/trial.glb generated/aligned/body.glb
```

These are local development tools. Supply only assets you are allowed to use. Generated sheets and renders include source pixels and stay private. The distribution contains no competitor code or models.

## Protocol

Use a clean front, left-facing side and back in the same pose. The [sheet tool](tools/turntable.mjs) segments each input with BloodModel's native study pass. It writes transparent PNGs plus a 1536 × 1536 four-panel sheet on blue. The last panel mirrors the supplied side and supplies no new information. Verify each mask before using the scores.

```powershell
node tools/turntable.mjs aligned front.png side.png back.png
.\bloodmodel.cmd generated/aligned/front.png -Infer figure -Complete -Side generated/aligned/side.png -Back generated/aligned/back.png -Fit -Name trial
```

Use [BloodLathe](https://github.com/Sstobo/bloodlathe/tree/8c72c366a2272f6547c8d1011f8f5242d1ff0ea5) separately. Build its spin entry point with its matching model and shapes dependencies. The local comparison compiled these three packages with Blood 0.0.28, using a workspace limited to those members. Use ordered angles for orthographic drawings and disable socket extraction on images without magenta eye markers. Supply your actual path to spin.

```powershell
.\spin.exe generated/aligned --ordered --no-eyes
node tools/matched.mjs comparison generated/aligned generated/trial.glb generated/aligned/body.glb
```

Open `generated/comparison/index.html` and `report.json`. To compare an authored character, run the first build with `-Recipe designs/your-design.json` in place of `-Infer figure -Complete` and give the model and comparison fresh names. Report the extra modeling work separately.

## Interpretation

Both static GLBs go through the same neutral pose, unlit orthographic rasterizer and Blood silhouette scorer. Each image uses the same height and horizontal centering rule. The report records raw IoU, raw boundary F1 and filled outer silhouette IoU. The HTML uses filled masks to avoid counting background-colored garment markings as holes. The overlap maps color missing regions teal and excess orange.

An optional last argument to the scoring command accepts the original 1924 × 1080 [AnimePilot still](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/docs/pilot.jpg) **only** for its corresponding [character references](https://github.com/andrewtdiz/anime-pilot/tree/acd77b1dc71295ae664a1c0c40779b85bf34cda2/prompt/character). The script takes the largest connected foreground component in its side and rear panels at three background thresholds. The central threshold is 15 levels per channel. No straight front is reported. Its published pose, camera and segmentation differ from the GLB renders. This is an approximate external check. Do not interpret the still as a matched third GLB or as an animation benchmark.

The inputs are fitting views. Scores measure agreement with supplied outlines. They cannot establish depth, material quality, artistic fidelity, unseen-view accuracy, motion quality or a global winner. Run [the separate withheld-view evaluation](STUDIO.md) for single-picture reconstruction.
