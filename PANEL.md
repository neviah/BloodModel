# How well do the models hold up at other angles?

Use Node.js 24 and Blender 4.5. The Blender script creates four original test figures with stock primitives. Run it only in a new background instance. Each case has a different combination of body width, arm angle, clothing, head size and luggage. Neither reconstruction system created the targets.

```powershell
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/panel_subjects.py
node tools/panel.mjs trial path/to/spin.exe path/to/v060/bin/bloodmodel.exe generated/panel-subjects/scout.glb generated/panel-subjects/unit.glb generated/panel-subjects/mage.glb generated/panel-subjects/porter.glb
```

Use the [pinned spin implementation and setup](MATCHED.md) and the official v0.6.0 executable. Each method receives front, profile and rear renders. For spin the fourth sheet panel mirrors the side. The same neutral orthographic renderer and Blood scorer compare each reconstruction with the Blender mesh at 45°, 135°, 225° and 315°. The figures below average raw silhouette IoU over those four angles, keeping holes. The mean weights each character equally.

| Blender fixture | v0.6.0 | Development | BloodLathe |
|---|---:|---:|---:|
| Scout | 88.58% | 90.18% | 90.09% |
| Unit | 80.12% | 84.44% | 82.96% |
| Mage | 86.98% | 87.74% | 92.98% |
| Porter | 85.35% | 84.30% | 88.13% |
| Mean | 85.26% | 86.66% | 88.54% |

Run `node tools/panel_report.mjs trial` and open `generated/trial/index.html` for a four-angle comparison. See `generated/trial/report.json` for hashes and scores and `generated/trial-0-current` for the first character's diagonal images. To repeat just the candidate run on the cached inputs, use `node tools/recheck_panel.mjs trial rerun`. Keep those generated files unchanged. The recheck verifies source hashes and repeats the spin scoring.

The development fitter permits a side view to start at 30% when the front already matches at 80% or better. The normal floor is 50%. Four optional 112-band passes can further adjust profile depth with a larger displacement allowance. A final depth check limits isolated spikes using neighboring profile rows. Every proposed step still has to improve the mean and preserve the per-view quality floors.

We changed fitting after seeing the box-shaped unit's initial 49.84% side overlap. The angles were withheld during fitting, but these subjects informed development. This is a regression test. A larger blind evaluation on independently authored characters would carry more weight. These numbers do not measure material, rig, motion or anatomy quality.

## Separate three-view check

On the separate tuning character, the exported layered draft achieved 95.88% front, 95.55% side and 93.55% back. Mean outer silhouette IoU was 95.00% compared with 93.91% for v0.6.0 and 92.75% for BloodLathe. These scores include the three fitting views. The new model separates the lining, hanging panels and legs. Check hip seams, the hem and stretched hair markings before use.

The [matched protocol](MATCHED.md) explains why the AnimePilot still can only provide approximate side and rear estimates. Its camera and pose differ. It supplies no mesh for this panel.
