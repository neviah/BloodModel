# Automatic NPC fitting

Use a clean front drawing with the whole standing figure in frame and a plain background. Separate the arms and legs visibly. Work from the BloodModel project root with a current Windows build and Node.js 24. The included kit has a compiled executable.

```powershell
.\bin\bloodmodel.exe references/round01.png npc generated/example measure - - - on - - --review
node tools/cast_proof.mjs generated/example.glb
.\bin\bloodmodel.exe references/round01.png npc generated/example-motion measure - - - on - - --batch --game --rig npc
node tools/npc_play.mjs generated/example-motion.game.glb
```

The source checkout also supports `-Infer npc -Review` through the Windows launcher. Keep the texture option enabled for illustrated results. The embedded texture includes parts of the original image. Keep private artwork and its products local.

## Reproduce this set

Run `node tools/round.mjs 1` through `node tools/round.mjs 10` sequentially to regenerate the current files. The preserved before files come from the previous executable using the untextured NPC benchmark settings. Run `node tools/verify_rounds.mjs` after the ten exports. Open generated/round.html locally. The review scores are recorded judgments, not measurements produced by those commands.

* Each input is an individual front drawing cropped from one original lineup. No per-character landmarks, scripts or manual mesh repairs are supplied to the generator.
* Blood infers the upper centerline, neck and stance using silhouette runs, paired contrast and widths. It estimates sleeve and clothing boundaries from gaps and ink. A reusable library of contour sections fits three variants. The selected editable recipe is saved in design.json. The search ranks outline and color errors plus geometric checks. The checks use ring projections in the front, profile and opposite oblique directions. Missing detail on the unseen side remains uncertain.
* The atlas assigns visible pixels to their frontmost part and extends estimated material colors over hidden regions. The quality report runs **before** the bake and will flag missing sculpted eyes or mouth even when painted eyes and mouth are present. For a plain geometry inspection use the clay image. For final appearance use the proof rendered from the exported GLB.
* The rig tests swept samples of arm and glove paths against approximate body volumes and adjusts shoulders if penetration decreases. This covers only some collisions. The five animation samples are diagnostics, separate from the static visual scores. Dialogue has no speech track. Inspect clips in the target engine before shipping.
* Angled views are essential. A high front silhouette score can hide deep changes to the model. Texture projection can stretch on the sides. Narrow attachments, complex hands, overlapping garments, tails and hair are challenging. This system assumes a roughly upright biped and invents hidden surfaces.
The benchmark illustrations, original outputs and local review data are private and excluded from GitHub. Use your own image paths with the commands above. Reproduction of the exact trial requires those local files.
