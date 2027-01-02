# Automatic NPC fitting

Use a clean front drawing with the whole standing figure in frame and a plain background. Separate the arms and legs visibly. Work from the BloodModel project root with a current Windows build and Node.js 24. Build the current source as described in the README. Substitute your own image path for references/wave01.png.

```powershell
.\bin\bloodmodel.exe references/wave01.png npc generated/example measure - - - on - - --review
node tools/cast_proof.mjs generated/example.glb
.\bin\bloodmodel.exe references/wave01.png npc generated/example-motion measure - - - on - - --batch --game --rig npc
node tools/npc_play.mjs generated/example-motion.game.glb
```

The source checkout also supports `-Infer npc -Review` through the Windows launcher. Keep the texture option enabled for illustrated results. The embedded texture includes parts of the original image. Keep private artwork and its products local.

## What changed

The generator uses evidence from the image to select parts. Facial relief uses local highlights, pupil contrast and a curved surface fit. A short bob, a pair of braids, a knotted head covering and a beard use different shapes. A stem above a contrasting display can trigger rigid sockets and machine joints. For the other characters, a split mask can reveal ear contours and the negative space between fingers or legs. Hidden garment seams follow the body cross sections. Cuffs, ribbons and soles use the limb measurements.

The rig binds the torso and sewn pieces together through the spine. This reduces stretching during twists but limits flexibility. Separate shoulder and hip sections extend underneath adjoining pieces. Check the arm motion, hands and profile before using an NPC in a game. The current code assumes a clean front-facing picture. It can miss props or infer a garment where a band is only decoration. Results for this development set are based on repeated review and revisions to shared code. A new held-out set is needed to estimate performance on other subjects.

## Local benchmark kit

The ten illustrations, output files and recorded judgments are private and omitted from GitHub. The following steps describe the local kit. For your own ten illustrations, place wave01.png through wave10.png in references and create the generated directory. The gallery and ZIP tools also require the previous exports, source lineup and local review files.

Run `node tools/wave.mjs 1` through `node tools/wave.mjs 10` sequentially to regenerate the current files. The preserved before files come from the previous executable using the same textured NPC settings. Run `node tools/verify_waves.mjs` after the ten exports. Open generated/wave.html locally. The review scores are recorded judgments, not measurements produced by those commands.

* Each input is an individual front drawing cropped from one original lineup. No per-character landmarks, scripts or manual mesh repairs are supplied to the generator.
* Blood infers the upper centerline, neck and stance using silhouette runs, paired contrast and widths. It estimates sleeve and clothing boundaries from gaps and ink. A reusable library of contour sections fits three variants. The selected editable recipe is saved in design.json. The search ranks outline and color errors plus geometric checks. The checks use ring projections in the front, profile and opposite oblique directions. Missing detail on the unseen side remains uncertain.
* The atlas assigns visible pixels to their frontmost part and extends estimated material colors over hidden regions. The quality report runs **before** the bake and will flag missing sculpted eyes or mouth even when painted eyes and mouth are present. For a plain geometry inspection use the clay image. For final appearance use the proof rendered from the exported GLB.
* The head uses paired highlights and contrast to fit facial relief when supported by the drawing. Bilateral ears, directional hair, garment seams, and finger groups depend on visible evidence. A stable torso binding keeps sewn details aligned during turns. The rig tests swept samples of arm and glove paths against approximate body volumes and adjusts shoulders if penetration decreases. This covers only some collisions. The five animation samples are diagnostics, separate from the static visual scores. Dialogue has no speech track. Inspect clips in the target engine before shipping.
* Angled views are essential. A high front silhouette score can hide deep changes to the model. Texture projection can stretch on the sides. Narrow attachments, complex hands, overlapping garments, tails and hair are challenging. This system assumes a roughly upright biped and invents hidden surfaces.
