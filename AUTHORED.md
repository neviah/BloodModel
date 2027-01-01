# Character reconstruction checks

Use a clean upright front drawing and run the command below. Omit the optional views if unavailable. A left-facing profile helps separate a forward-reaching hand from the chest. Supply the back in the same pose. Inspect the reference masks, the recipe, the GLB and the four-view preview.

```powershell
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Fit -Texture -Name front
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Fit -Texture -Side references\profile.png -Back references\rear.png -Name with-views
```

Blood samples vertical slices for arms extended horizontally or diagonally. A second pass reads the profile near the wrist and estimates the forward bend. For long gloves beside the legs, it tracks the inner and outer silhouette intervals separately. The hands are continuous surfaces with estimated thickness. Fingers, overlapping accessories, strands, and abrupt material boundaries still require editing. Read [automatic facial relief](AUTO_FACE.md), [hidden thighs and hems](DRESS.md) and [cloth timing](SENSING.md).

## Independently authored subjects

These historical results used the experimental fitter before v0.9.0 added deformation limits. The release prioritizes preserving surfaces and may score lower. The scores do not describe the separately authored models.

| Subject | Front only v0.8.0 | Front only new | Three views v0.8.0 | Three views new | BloodLathe spin |
|---|---:|---:|---:|---:|---:|
| pixiv avatar | 74.52% | 79.26% | 76.26% | 91.43% | 83.54% |
| RobotExpressive | 69.36% | 69.26% | 79.86% | 80.61% | 76.73% |
| Cesium Man | 56.36% | 62.31% | 49.51% | 81.22% | 50.98% |
| Rigged Figure | 56.43% | 62.72% | 54.76% | 76.58% | 55.16% |
| Mean | 64.16% | 68.39% | 65.10% | 82.46% | 66.60% |

BloodLathe used the [revision tested for v0.8.0](FIELD.md). The robot regressed slightly on the single view. Its long gloves are still coarse. All four still require manual detail work, particularly around hair, shoulder seams and hands.

The front-only test uses a single front image and averages seven unseen yaw angles in 45° steps. The three-view test supplies front, side and back, then averages four withheld diagonals. BloodLathe spin receives the same views with a mirrored side to fill the last panel. No single-front spin score is inferred. The numbers are raw silhouette intersection over union with holes retained. They measure outline agreement, not texture accuracy. The artists were independent of this project. We inspected results and revised the code during development, so the subjects are regression cases. None is a scan of a real person.

The local test used these source meshes. They are excluded from the distribution. Preserve their credits and terms. The benchmark uses the neutral mesh, with no clip playback. The avatar and Cesium Man input views use unlit embedded base color maps. The diagnostic silhouette renderer ignores textures and treats alpha as opaque.

- [VRM 1.0 constraint sample](https://github.com/pixiv/three-vrm/blob/d381848d37a6342b9e4b0c1dc94a91e0d0b95648/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm), © 2022 pixiv Inc., [VRM Public License 1.0](https://vrm.dev/licenses/1.0/). Save the binary as Avatar.glb.
- [RobotExpressive](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive), Tomás Laulhé and Don McCurdy, CC0. Tested GLB SHA-256 `047f5e5fb3bb6d378bd1df16ca6137f2a596c99b3a1b5690b4020c05aaf6f319`.
- [Cesium Man](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/CesiumMan) and [Rigged Figure](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/RiggedFigure), © 2017 Cesium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The Cesium mark remains the property of its owner. Both models are reprojected and reconstructed for analysis.

## Reproduction

Place the four files inside the project at the paths below. Use Node.js 24, [the same spin revision](FIELD.md) and an extracted v0.8.0 executable as the control. Keep the generated folders private. Use fresh labels each time.

```powershell
node tools/panel.mjs artists path/to/spin.exe path/to/v080/bin/bloodmodel.exe references/Avatar.glb references/RobotExpressive.glb references/CesiumMan.glb references/RiggedFigure.glb
node tools/panel_report.mjs artists
node tools/front_panel.mjs artists solo path/to/v080/bin/bloodmodel.exe
node tools/verify_reach.mjs arm-check
node tools/verify_auto_face.mjs face-check
node tools/verify_outfit.mjs robe-check
```

Open generated/artists/index.html and inspect the report.json files in both folders. The loader supports embedded JPEG and PNG base color maps with ordinary repeating UVs. It uses nearest-neighbor sampling and skips lighting and material extensions. Do not use the diagnostics as a photorealism benchmark.

## Separate reference drawing

On the reference character from AnimePilot, three supplied outlines averaged 95.02% outer silhouette overlap for this build, 95.00% for v0.8.0 and 92.73% for BloodLathe. All three angles were fitting views. Unlike the diagonal tests above this measurement fills enclosed holes.

See [the matched protocol](MATCHED.md) for why the AnimePilot JPEG estimates cannot establish a matched three-way result.
