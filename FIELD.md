# Measuring clothing, rigid shapes and visible loads

The development build follows sustained gaps between the torso and both arms. On wide poses it samples each sleeve separately and stops the hands where they disappear. The middle interval continues to the hem. Straight, parallel boot edges suggest a structured sole. A flat crown with nearly vertical sides and a sharp shoulder transition suggests a rigid head. Those drafts use beveled rings. See [backpacks](PACK.md) for side and rear evidence, [portrait detail](PORTRAIT.md) for authored faces and [cloth contact](SENSING.md) for runtime settings.

```powershell
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Side references\profile.png -Back references\rear.png -Fit -Texture -Name measured
node tools/verify_outfit.mjs sleeves
node tools/verify_pack.mjs loads
```

Omit missing views. Use an upright front and a left-facing profile. The rear view should show the same pose. Check the four-view PNG and edit the design JSON for hidden surfaces. A load concealed in every supplied view cannot be measured. Flat hats can suggest a rigid head. Loose fabric can hide the wrist, and an arm separated from the shoulder in the reference may connect by a thin bridge. Check these joints before rigging.

## Diagonal silhouette tests

| Character | v0.7.0 | Development | BloodLathe |
|---|---:|---:|---:|
| Scout | 90.18% | 95.13% | 90.07% |
| Unit | 84.44% | 92.41% | 82.83% |
| Mage | 87.74% | 92.97% | 92.90% |
| Porter | 84.30% | 94.15% | 87.89% |
| Courier | 81.94% | 95.62% | 89.06% |
| Dancer | 89.72% | 94.65% | 92.90% |
| Guard | 83.80% | 93.00% | 85.10% |
| Mean | 86.02% | 93.99% | 88.68% |

Each number averages raw silhouette intersection over union across 45°, 135°, 225° and 315°. The fitter sees front, side and back. BloodLathe also receives a mirrored side as the fourth sheet panel. Use the same control executable for each baseline. These are synthetic primitive figures made in Blender, with simplified anatomy and occasional gaps at the shoulders. The second set uses new variations of the same construction method. Both sets informed development, so this is a regression suite. It cannot establish performance on natural photographs, all characters, or animation.

### Reproduce

Follow the [panel setup](PANEL.md) for Node.js and Blender and use the v0.7.0 release as the baseline. Run these Blender scripts in fresh background sessions only. Build [BloodLathe spin](https://github.com/Sstobo/bloodlathe/tree/d4133acc87da102064458ad243bd8fd167753f38) separately. The local benchmark used Blood 0.0.28, the model, shapes and spin modules, and ordered views without eye markers.

```powershell
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/panel_subjects.py
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/panel_subjects.py -- --extra
node tools/panel.mjs original path/to/spin.exe path/to/v070/bin/bloodmodel.exe generated/panel-subjects/scout.glb generated/panel-subjects/unit.glb generated/panel-subjects/mage.glb generated/panel-subjects/porter.glb
node tools/panel.mjs extra path/to/spin.exe path/to/v070/bin/bloodmodel.exe generated/panel-subjects/courier.glb generated/panel-subjects/dancer.glb generated/panel-subjects/guard.glb
node tools/panel_report.mjs original
node tools/panel_report.mjs extra
```

For a combined review, run `node tools/panel_report.mjs original extra`. Open the index.html files under generated/original and generated/extra. Running `node tools/recheck_panel.mjs original another path/to/spin.exe` repeats the reconstructions from cached inputs. Omit the last argument to retain the original spin meshes. To compare two successive rechecks, supply the first recheck label as the source. Keep all previous folders intact.

## Three-view reference check

On the separate tuning character, both v0.7.0 and the development build scored 95.00% mean outer silhouette overlap on the three supplied fitting views. BloodLathe scored 92.73%. These scores measure agreement with known outlines. They cannot be compared directly to the unseen angles above.

The [AnimePilot comparison](MATCHED.md) uses a published JPEG. It lacks an aligned front view and uses different cameras. No claim about relative animation, garment simulation or photorealism follows from the silhouette results.
