# BloodModel live viewer

## Real-time illustration

Package an existing trusted static or animated BloodModel export with `node tools/live.mjs generated/hero.glb`. Open the adjacent `hero.live.html` offline. With a new recipe, use [the illustrated character workflow](FACIAL.md) to create the model and viewer in one step.

Select **Portrait**, orbit the model, and toggle **Ink contours** while paused. Adjust **Line width** between 0.3 and 2.5 pixels. Disable **Cel shading** to inspect the same mesh under PBR lighting. Motion requires a rig. Eye reflections require compatible eye layers.

[Blood](live/src/toon.blood) generates tone ramps, stroke widths for each pair of materials and a taper curve. [WebGL 2](live/render.mjs) draws visible part IDs after skinning, then applies the curves at the boundaries. The viewer recalculates outlines for the current camera. Other GLB viewers use their own rendering.

For a source rebuild run `.\bloodmodel.cmd -BuildLive` with the WASM toolchain installed. The packager prefers `bin/bloodlive.wasm` over the bundled runtime. Repackage existing HTML after rebuilding.

![The live viewer with a character on the left and playback, wind and light controls on the right](examples/lumi-studio-live.png)

## Open the demo

Open `examples/lumi-motion.live.html` from the extracted folder in a WebGL 2 and WebAssembly capable browser. The model and the Blood runtime are embedded in the page. No local server, network connection or browser extension is needed.

- Choose a clip. Pause the character, change **Crosswind**, then click **Send a gust**. Watch the scarf, side locks and hem move while the body stays still. Move the **Stiffness** slider and try the gust again.
- Drag to orbit, use the wheel to zoom and choose **Eyes** for a close-up. Move the light or rotate the camera while paused. The highlights travel across the iris. **Eye reflections** switches between the live iris and the original layers.
- Turn off **Live hair & cloth** to compare against the baked animation. Press **Restart** to clear the simulation and return to the start of the current clip.

## Build a viewer

Use an updated native BloodModel executable, Node.js 24, a model recipe and a [rig](MOTION.md). Only packaging requires Node. The browser opens the finished HTML directly.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Live -Name lumi-motion
```

```bash
bash bloodmodel.sh --live --rig designs/lumi.rig.json references/lumi.png designs/lumi-studio.json
```

The Windows example writes `generated/lumi-motion.glb`, `generated/lumi-motion.png` and `generated/lumi-motion.live.html`. The packager accepts flat static BloodModel exports and BloodModel single-skin GLBs with live metadata. Re-export older rigs first. The HTML includes the model's geometry and any embedded reference textures. Keep it private unless you have permission to share those assets.

## Design for live playback

1. Author the neutral geometry and kinematic joints first. Assign a `bone` root to each hair or cloth chain, then add `hair` or `cloth` particles. Pin the root to the appropriate moving bone. Add cross-links between garment columns and spheres on the body. Bind hair and ribbons along their chain and skirt panels to a field. See the [Lumi rig](designs/lumi.rig.json). An automatic body draft has no loose parts until you add them.
2. Use the [eye helper](tools/model.mjs) or matching separate curved meshes named `Eye white`, `Eye iris rim`, `Eye iris`, `Eye pupil`, `Eye glint`, and `Eye upper lid`. Number duplicates with a space and a number. Use an upright, roughly elliptical iris. Bind it to the gaze joint and layer lashes as in [Lumi](designs/lumi-studio.mjs). The viewer handles up to two irises and uses authored iris colors, including optional `Amber iris` accents. Without a matching iris, the original material remains visible.
3. Prefer authored colors for movable facial details. With `-Texture` and a layered eye rig, BloodModel preserves the authored head and facial colors to avoid projecting the open eye underneath the blink. The remaining surfaces still use the atlas. Inspect for duplicate contours at occlusion boundaries.
4. Check every clip at the front, sides and back. Check blink silhouettes, fast turns, the skirt near the knees and scarf clearance from shoulders. Tune binding widths, colliders, particle spacing and links. Check the standard GLB separately if you distribute it.

## How it works

The exporter records particle kinds, distances, stiffness, collision sphere offsets, model height and wind in `skins[0].extras.bloodModel`. Ordinary viewers play the baked channels. The live viewer samples the kinematic tracks and replaces dynamic translations with fresh Blood simulation results. The HTML is the live deliverable. Editing the HTML controls leaves the GLB unchanged.

- [Blood solver](live/src/runtime.blood) integrates inertia, gravity, damped shape recovery, changing airflow and gusts at a fixed 120 Hz. Twelve projection passes enforce links and contacts with moving spheres. Particle separation runs twice per step. Version 0.4.0 also handles linked control triangles, limb capsules and optional toon shading. See [advanced features](ADVANCED.md). A long frame advances by at most 100 ms to bound catch-up after a suspended tab.
- [Blood eye renderer](live/src/eye.blood) draws a 144 × 144 RGBA iris per eye from the view and light directions in the eye's moving local frame. It computes radial fibers, the pupil, iris parallax, rim color and catchlights. The viewer keeps the original blink, gaze and lash motion.
- [JavaScript host](live/core.mjs) reads glTF, interpolates the bone tracks, blends transitions and calls the compiled Blood functions. [WebGL 2](live/render.mjs) skins the vertices, samples the eye textures and lights the model. [The page](live/viewer.html) supplies the controls. The solver and iris generator run in WebAssembly.

## Rebuild and test

The prebuilt `live/bloodlive.wasm` is included. A local `bin/bloodlive.wasm` takes precedence. To rebuild on Windows, first set up the [native source toolchain](README.md). Run `.\bloodmodel.cmd -SetupLive` once to download the checksum-verified [WASI SDK 35 archive](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35) into `.tools` and compile the module. Use `.\bloodmodel.cmd -BuildLive` thereafter. Alternatively set `BLOODMODEL_WASM_CC` and `BLOOD_WASM_LD` to compatible Clang and wasm-ld executables. On Unix use `bash bloodmodel.sh --build-live` with a WebAssembly-capable LLVM toolchain. Blood 0.0.28 targets `wasm32-unknown-unknown` with `--emit cdylib --opt 1`.

```powershell
node tools/verify_motion.mjs generated/lumi-motion.glb --lumi
node tools/verify_live.mjs generated/lumi-motion.glb
```

The second test checks the compiled solver, moving spheres, live and baked playback, gust response and settling, fixed-step consistency, clock catch-up and highlight motion. It exercises the eye function independently even for a rig without layered eyes. These tests do not measure a browser's drawing speed or visual parity with other projects.

## Limits

The physics works on control particles. Thin fabric between them can intersect the body, and densely overlapping layers may require extra controls. The development build checks [swept contacts](PHYSICS.md) on the control mesh. Fabric cutting is unsupported. Eye shading is stylized and assumes a matched pair of upright irises. The highlights approximate studio lighting. Other engines need their own integration to react to external forces or camera changes.
