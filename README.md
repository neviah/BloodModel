# BloodModel

The current source includes [automatic illustrated NPC fitting](WAVE.md) with fitted facial features, hair, fingers, costume layers and rigged game exports. Build from source to use the latest changes.

Try [Onyx, the armored centipede](CREATURES.md#onyx) in the development build. Walk on ridges, remove legs, split the chain, regrow heads and export three animation clips.

The development build includes a [facial sculpt and close-up review guide](FACIAL.md) for the studio pilot.

**Turn reference pictures into editable 3D models with a coding agent.** BloodModel builds meshes, fits them to drawings and exports self-contained GLB files. The geometry, rigging, animation and physics code is written in [Blood](https://github.com/anomalyco/blood). It runs locally on the CPU.

[Download for Windows x64](https://github.com/neviah/BloodModel/releases/latest/download/BloodModel-Windows.zip) · [Modeling guide](GUIDE.md) · [Rigging and animation](MOTION.md) · [Live viewer](LIVE.md) · [Agent instructions](AGENTS.md) · [MIT license](LICENSE)

![Lumi shown from the front, three-quarter, side and rear](examples/lumi-studio.png)

[Original drawing](references/lumi.png) · [Download Lumi](examples/lumi-studio.glb) · [Textured GLB](examples/lumi-baked.glb) · [Editable design](designs/lumi-studio.mjs)

## Development after v0.9.0

The local build adds [image-based planning, facial relief, layered garments and hair](PLANNING.md) and [assembly animation](ASSEMBLY.md). The public v0.9.0 ZIP predates those flags.

## New in v0.9.0

This release adds [subject-specific construction and visual review](CONSTRUCTION.md). Earlier silhouette tables are historical measurements from before the fitting changes.

Try [artist-created character tests](AUTHORED.md), [automatic facial relief](AUTO_FACE.md), [hidden legs and robes](DRESS.md) and [the faster cloth viewer](examples/ridge-flux.live.html). Extract the entire Windows ZIP to keep the executable and its runtime together.

## New in v0.8.0

See [the seven-character tests](FIELD.md), [visible pack reconstruction](PACK.md), [Rowan's facial detail](examples/rowan-relief.studio.png) and [the cloth demo](examples/ridge-drape.live.html). Use the matching v0.8.0 runtime and executable. Earlier demos retain their original embedded runtimes.

## New in v0.7.0

Try [coat reconstruction](GEOMETRY_NEXT.md), [the new Rowan portrait](examples/rowan-next.studio.png), [the full-edge cloth demo](examples/ridge-tree.live.html) and [the independent Blender tests](PANEL.md). The complete v0.7.0 archive is available on GitHub.

## New in v0.6.0

[Open the terrain demo](examples/ridge.live.html) · [Download Rowan](examples/rowan.glb) · [Inspect the portrait render](examples/rowan.studio.png) · [Inspect a single-view draft](examples/geo-hair1.png)

Try [hidden hair and silhouette-based creature poses](PROFILE_POSE.md), [the Rowan portrait and strand groom](PORTRAIT.md), [live terrain and cloth edges](SENSING.md) and the [matched comparison protocol](MATCHED.md). Use the development binary and runtime together. Rebuild viewers to pick up the new WebAssembly module.

## New in v0.5.0

The [studio guide](STUDIO.md) covers front-only depth estimates, creature profiles, material rendering, mesh cloth, terrain walking, batching and automatic geometry levels. Try [Lumi on a trail](examples/lumi-next.live.html), [Pip in motion](examples/pip-next.live.html) and the [eight-character comparison](examples/comparison-studio.html) in the development ZIP. Open the extracted HTML locally.

![Lumi walking on the test trail in BloodModel](examples/trail-preview.png)

```powershell
.\bloodmodel.cmd references\lumi.png -Infer figure -Complete -Fit -AutoRig -Terrain designs\trail.json -Pbr -Game -Batch -Live -Name hero
```

This command creates a draft from one image. The detailed Lumi demonstration uses the [authored model](designs/lumi-studio.mjs) and [rig](designs/lumi.rig.json).

Read the [development guide](DEVELOPMENT.md) for picture-only drafts, game exports, organic surfaces, creature rigs, material maps, swept contacts and cross-tool comparisons. The Windows link above downloads the latest public release.

![Pip, an original winged quadruped with continuous body geometry](examples/pip.png)

[Open Pip](examples/pip.live.html) · [Open Lumi](examples/lumi-studio5.live.html) · [Game GLB](examples/lumi-studio5.game.glb) · [Distance GLB](examples/lumi-studio5.distance.glb)

## New in v0.4.0

The [advanced guide](ADVANCED.md) covers the new character detail pass, automatic rigging from named mesh parts, speech timing, toon materials, garment contacts, color refinement and live physics bridges for Blender, Godot .NET and Unity. Open `examples/lumi-plus.live.html` from the Windows release to try the new features.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Detail -Speech designs\dialogue.json -Refine -Engines -Live -Name lumi-plus
```

## Start with a picture

1. Extract the Windows ZIP into its own folder. Open it in a coding agent that can see pictures, write files and run terminal commands.
2. Attach a picture, or put it in `references/`. Include side and back views if you have them. A single subject against a plain or transparent background gives the cleanest outline.
3. Give the agent this prompt if it does not automatically read [AGENTS.md](AGENTS.md).

> Read AGENTS.md. Build a detailed static 3D model of the picture I supplied. Match the silhouette, face, materials and distinctive details. Inspect all four views and refine the fit. Give me the GLB, preview and editable design.

Find the results in `generated/`. Open the GLB in Blender or another glTF viewer. The Windows package includes the compiled engine. No GPU, Blender installation, API key or npm packages are needed to run the included designs.

**What the agent does** — It interprets the subject, authors parts in code, chooses plausible depth and reviews the result. A single photograph leaves the far side and hidden details uncertain. The agent and the quality of the references matter. For animation, the agent adds a skeleton and binds the separate parts using a rig file.

**What the engine does** — It reads PNG, JPEG and WebP files, builds and shades geometry, measures projected outlines, fits the model and writes a GLB and four-view PNG. Dropping an image on `bloodmodel.cmd` alone makes a quick inflated cutout with repeated artwork on the back. Use an agent for separate limbs, hair, costume and surfaces.

## Try real-time motion

Open `examples/lumi-motion.live.html` from the extracted package. Pause Lumi, send a gust through her hair and scarf, then select **Eyes** and drag to orbit. Change the light angle to move the catchlights. The page runs offline in a WebGL 2 browser.

![BloodModel live motion studio](examples/lumi-studio-live.png)

To make your own viewer, add `-Live` to a rigged export. Packaging uses Node.js 24. The [live viewer guide](LIVE.md) covers authoring, the WebAssembly build and checks. The GLB contains standard baked clips plus the rig metadata needed by BloodModel. The companion HTML runs the Blood physics and eye renderer as you interact.

## Make a character move

![Lumi idling, walking and sprinting in place, rendered from the exported GLB](examples/lumi-motion.gif)

[Animated GLB](examples/lumi-motion.glb) · [Wave preview](examples/lumi-wave.gif) · [Face close-up](examples/lumi-face.png) · [Rig source](designs/lumi.rig.json) · [Rigging guide](MOTION.md)

> Read AGENTS.md and MOTION.md. Model the character in my picture, make an editable rig, add a blink and a wave, and simulate the loose hair and clothing. Check the exported poses and return the animated GLB and source.

Rebuild the original Lumi demo in PowerShell.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Name lumi-motion
```

Open `generated/lumi-motion.glb` in an animation-capable glTF viewer and select a clip. Lumi has nine loops with six in-place gaits, an idle, a wave and a bow. The companion PNG shows the rest pose. Hair, scarf and skirt motion is simulated during export and stored in the animation. Playback requires no physics plugin. A new character needs its own measurements and bindings.

## Try the examples

From the extracted folder, run these commands in PowerShell.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Fit -Texture -Name demo
.\bloodmodel.cmd references\vase.jpg -Recipe designs\vase.json -Name porcelain
.\bloodmodel.cmd references\canvas.png -Recipe designs\canal-house.json -Name canal
```

| Subject | How it was made | Files |
| --- | --- | --- |
| Lumi | A single drawing guided 194 separate parts, including layered eyes, hair, headphones and clothing | [Preview](examples/lumi-baked.png) · [Recipe](designs/lumi-studio.json) |
| Bottle vase | A measured profile from a museum photo was revolved into a hollow porcelain vessel | [Photo](references/vase.jpg) · [GLB](examples/vase.glb) |
| Canal house | An original procedural building with 409 parts, repeated bays, stepped gable and shopfront | [Code](designs/canal-house.mjs) · [GLB](examples/canal-house.glb) |

![Canal house with a shopfront and stepped gable](examples/canal-house.png)

## Match the reference

### Pose landmarks

Optional pose detection needs Node.js 24 and curl. Run the setup once to download checksum-verified TensorFlow.js and MoveNet Thunder files to `.tools/pose`. Detection then runs offline. No picture is uploaded by BloodModel. Your coding agent may have its own data policies.

```powershell
.\bloodmodel.cmd -SetupPose
.\bloodmodel.cmd references\lumi.png -Pose -Name hero
node tools/figure.mjs hero
.\bloodmodel.cmd references\lumi.png -Recipe designs\hero-draft.json -Fit -Name hero-draft
```

The detector records 17 body landmarks with scores in `generated/hero.pose.json`. Check `hero.pose.png` before generating a draft. Green points met the 0.30 review threshold. Orange points need review. If fewer than nine points qualify, BloodModel tries a separate outline estimate for upright, large-headed figures with visible legs. When available, the overlay and draft use those orange guides, stored under `estimates`. The original predictions remain under `points`. Left and right refer to the subject.

Correct the coordinates in the JSON if needed. The draft builder uses a simple upright body plan, assumes one subject and preserves existing drafts. It makes a starting mesh with 15 parts. Replace its rough shapes with the subject’s anatomy and costume. [See the Lumi estimate](examples/lumi.pose.png) and [the fully authored version](examples/lumi-studio.png).

### Multiple views and textures

Use a front view, a profile facing the **left edge of its picture** and an optional rear view. Match the pose and use near-orthographic pictures. Author the recipe in the front picture’s pixel coordinates. Profile and rear cameras are scaled and centered once before optimization. Either extra view may be omitted.

```powershell
.\bloodmodel.cmd references\front.png -Recipe designs\hero.json -Side references\side.png -Back references\back.png -Fit -Texture -Name hero
```

| Option | Result |
| --- | --- |
| `-Study` | A foreground mask, bounds and sampled horizontal runs. Inspect the mask before fitting. |
| `-Measure` | Per-view intersection over union (IoU) and error maps. Teal marks missing coverage, orange marks excess. |
| `-Fit` | Tries bounded deformations on a shared mesh. With extra views or texture baking it checks every proposal across all cameras. A step must improve the mean, and no view may fall more than 0.2 percentage points below its starting score. |
| `-Live` | Package a rigged GLB and the Blood WebAssembly module into a standalone `.live.html` viewer. |
| `-AutoRig` | Infer a starter humanoid rig from separate, named meshes and save the editable rig JSON. |
| `-Detail`, `-Speech` | Sculpt the head and garment, add controls to existing digits and facial layers, and optionally load a dialogue track. |
| `-Refine` | Fit the silhouette and compare flat-color renders against the reference to correct visible materials. |
| `-Engines` | Write a physics sidecar for native integrations. |
| `-Rig` | Adds a skeleton, skin weights and optional motion clips from an editable JSON file. Omit for a static export. |
| `-Texture` | Bakes visible reference detail into an embedded PNG atlas. Surface direction, occlusion and color checks limit incorrect projections. Unseen triangles use the authored material color. |
| `-Mask`, `-SideMask`, `-BackMask` | Source-sized white-on-black or transparent masks for each camera. |

Compare `.views.json`, each `.overlap.png` and the four-view preview. For example, fitting the supplied detailed Lumi recipe with `-Fit -Texture` raised its front IoU from **94.75% to 95.77%**. This measures outline agreement on the fitted image. It cannot validate hidden shapes, fine features or texture alignment. Use a held-out view for an independent check. If a hair strand, seam or logo appears twice, adjust its geometry or try a build without `-Texture`.

**Privacy** — Textured GLBs contain pixels from the input. Cutout mode embeds the full image. Review the atlas and the model before sharing. Keep personal photos and private designs out of public commits.

## Authoring and building

[The modeling guide](GUIDE.md) covers the recipe format, curved solids, fabric patches, material settings, fitting and Blender validation. [The shape library](tools/model.mjs) generates JSON from JavaScript. Editing JSON requires no compilation.

Windows source builds require Blood 0.0.28, Git, curl, tar, Visual Studio C++ x64 build tools and a Windows SDK. `-Setup` fetches the pinned portable compiler and dependencies. **Blood requires its cache outside Git checkouts.** In a Git clone, set `BLOODMODEL_CACHE_DIR` to a separate absolute directory before setup or tests. For example, from the parent directory of the clone use the following commands.

```powershell
$env:BLOODMODEL_CACHE_DIR = Join-Path (Get-Location) 'bloodmodel-cache'
Set-Location BloodModel
.\bloodmodel.cmd -Setup
.\bloodmodel.cmd -Test
```

For an extracted source ZIP outside Git, run `.\bloodmodel.cmd -Setup` in the folder. Local caches default to `.build/`. On macOS or Linux install Blood 0.0.28 and its native toolchain, then run the following from the source folder. Windows x64 is the tested platform.

```bash
export BLOODMODEL_CACHE_DIR="$HOME/.cache/bloodmodel"
bash bloodmodel.sh --setup
bash bloodmodel.sh --test
bash bloodmodel.sh references/lumi.png designs/lumi-studio.json fit - - - on - -
bash bloodmodel.sh --rig designs/lumi.rig.json references/lumi.png designs/lumi-studio.json
bash bloodmodel.sh --live --rig designs/lumi.rig.json references/lumi.png designs/lumi-studio.json
```

Unix positional arguments are `IMAGE DESIGN MODE MASK SIDE BACK TEXTURE SIDE_MASK BACK_MASK`. Use `-` for a missing image or mask and `on` or `off` for texture. Pose commands are `bash bloodmodel.sh --setup-pose` and `bash bloodmodel.sh --pose references/lumi.png hero`.

## Troubleshooting

- **No foreground**. Leave space around the subject, supply a clean mask or model visually without fitting. Use upright inputs of at most 24 megapixels.
- **A convincing front but poor depth**. Check the profile for foreshortening, adjust the underlying geometry, then supply a profile or rear drawing if available.
- **Straight lines bend**. Use `-Measure` and change the dimensions manually for architecture or rigid props.
- **Missing executable**. The GitHub source archives require compilation. The [Windows release](https://github.com/neviah/BloodModel/releases/latest) includes the executable.
- **A pose file fails verification**. Setup checks exact hashes. Retry the installer or proceed with manual landmarks. Never run an unverified replacement.

## Credits and license

BloodModel is an independent project inspired by [Anime Pilot](https://github.com/andrewtdiz/anime-pilot). Original code is [MIT licensed](LICENSE). The examples use original characters and a [public-domain photograph from The Met](https://www.metmuseum.org/art/collection/search/46380). The Windows build includes [Blood notices](licenses/blood/THIRD-PARTY-NOTICES.md). Optional [TensorFlow.js](https://github.com/tensorflow/tfjs) and [MoveNet](https://www.tensorflow.org/hub/tutorials/movenet) files are downloaded separately and retain their own terms. Supply artwork you have permission to use.

See [NPC trials](NPC.md) for experimental automatic modeling, game meshes and animation.

See [automatic cartoon fitting](ROUND.md) for illustrated NPCs from one front drawing.
