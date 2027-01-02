# BloodModel NPC trials

The new Blood path is experimental. Use a centered, upright cartoon on white with space between limbs. Start in the repository root or the extracted Windows kit with a generated folder and Node.js installed.

```powershell
.\bin\bloodmodel.exe references/trial04.png auto generated/volt plan
.\bin\bloodmodel.exe references/trial04.png npc generated/volt-auto measure - --review
node tools/cast_proof.mjs generated/volt-auto.glb
```

The source launcher also understands `-Infer npc` and `-Rig npc`. Use the direct commands above to match the untextured test. Avoid projecting a frontal painting when judging depth.

* Inspect the mask and components.json. The detector uses spans, gaps, color changes and paired contrasts to estimate head, crown, eyes, mouth, torso and limb boundaries. It cannot reliably distinguish hair from a hat, or a cloak from arms.
* Read search.json. Blood compares up to four candidates, varying part separation and face marks, and keeps the lowest loss in design.json. It checks front coverage, paint, face color, missing marks, thin masses and isolated bounding boxes. Lower loss ranks drafts. Even an empty flag list can miss severe defects in profile.
* Compare the proof with the source. Rebuild merged parts as separate forms. Start with tools/npc.mjs and designs/trial04.mjs for an example. Assign Head, Body, Mouth, ArmL, HandL, LegL, FootL and right-side equivalents before making the corresponding parts. Left refers to the character. Give rigid props enough overlap with their anchors.

```powershell
node tools/trial.mjs 4 start
node tools/trial.mjs 4
node tools/trial.mjs 4 motion
```

Use numbers 1 through 10 without leading zeros. Start overwrites the two automatic drafts. The second command builds an individually coded design and renders the exported GLB. A separate sculpt candidate is saved on first use. The motion command batches materials, exports the full skin and reduced variants, verifies skin data and renders five poses. For a new recipe use the following pattern.

```powershell
.\bin\bloodmodel.exe references/trial04.png designs/trial04.json generated/volt-motion --batch --game --rig npc
node tools/verify_motion.mjs generated/volt-motion.game.glb
node tools/npc_play.mjs generated/volt-motion.game.glb
```

Inspect Idle, Walk, Run, Combat and Dialogue in your engine. Combat uses a jab where arms exist. Dialogue is silent. The rig uses group labels and spatial estimates. Joint sampling does not verify mesh clearance, ground contact across the sole or gameplay. Look for clipped trim, floating accessories and distortion on characters with short limbs. The 12,000 and 4,000 triangle targets trade detail for cost. Keep the editable version.

## Reading the trial

Open generated/trial.html. Each character started from one front illustration cropped from a shared original lineup. Depth, backs and pose articulation were inferred. Each fresh agent compared a previous automatic figure, the NPC candidate and a manually coded assembly. Revisions went back to the same reviewer. Scores are subjective static visual judgments. The motion samples are separate diagnostics. These ten related cartoon designs do not establish accuracy on unrelated styles or Kaeron Online assets.
For props that must follow the spine as a solid object, use a Body rigid prefix as in designs/trial06.mjs. Run node tools/verify_trials.mjs on the complete set to check both triangle budgets, clip names, selected loss, shin widths and bottle bindings.
In a Git checkout, copy tools/trial-scores.json to generated/trial-scores.json before running the report scripts. Build all ten sets first.
The new trial illustrations are excluded from this public checkpoint. The authoring scripts assume matching 440 × 560 local canvases. For geometry alone, use blank white images at that resolution and disregard measurements. For fresh input, run the NPC commands on your own illustrations.
