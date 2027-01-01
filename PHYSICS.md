# Swept hair and garment contacts

This development build extends the live Blood solver in [runtime.blood](live/src/runtime.blood) and [sweep.blood](live/src/sweep.blood). Build a live HTML viewer or load the matching native library for engine playback. A standalone GLB contains the original baked animation.

## Try it

Open the viewer for an animated rig. Select a fast clip, add a crosswind, and send a gust while looking at the side of the model. Toggle **Live hair & cloth** to compare the baked motion. Replace embedded viewers after rebuilding the runtime. See the [viewer instructions](LIVE.md) and [engine setup](ADVANCED.md).

For a native integration rebuild the sidecar with `node tools/engine.mjs generated/lumi-plus.glb`. Ship the matching DLL. A previous sidecar still runs with the new solver. It has no space for sphere history, so that combination treats moving spheres as stationary during each substep.

## Model the contact surfaces

- Give each lock, ribbon and garment panel its own pinned root and chain. The solver tests structural segments at stiffness 0.95 and above against other, non-adjacent structural segments. Soft shear links support the garment without adding duplicate collision edges.
- Use cross-links and diagonals on skirt or cape grids. The host derives contact triangles from closed three-link loops containing cloth controls. Each moving tip can press on the whole triangle, including the edges and corners. Pinned controls remain fixed. Free controls share the correction according to the contact point's barycentric weights.
- Fit body spheres to the torso and head. The host also derives capsules for named arm and leg bones. Inspect all clips for a plausible rest pose, anchor clearance and sufficient samples. Extra controls near elbows, collars and hems improve fit.

## What happens in a step

At 120 Hz, Blood keeps the prior positions of both animated anchors and dynamic controls. It solves the moving sphere contact time analytically in relative coordinates. For linearly moving segments and triangles, it finds closest features and advances using the maximum approach speed along the separation normal. At contact it corrects penetrating normal motion while leaving tangential sliding free. A swept bounding box rejects distant candidates. The solver checks sweeps during the first and final projection passes, with intermediate distance and contact projections.

The `bm_step` calling convention remains unchanged. `bm_ccd()` returns 1 when the optional sphere history is supported. For a buffer containing triangle and capsule data, append three floats per sphere after the last contact primitive. Reset the simulation on first use and after seeks or teleports. Blood owns this tail between calls. Existing buffers without the optional history remain valid. The browser probes support before allocating the additional floats.

## Verify

After a source build, use these commands in the workspace.

```powershell
.\bloodmodel.cmd -BuildLive -BuildNative
node tools/verify_ccd.mjs
node tools/verify_live.mjs generated/lumi-plus.glb
blender --background --factory-startup --python-exit-code 1 --python tools/verify_bridge.py -- generated/lumi-plus
```

The focused tests drive the compiled WebAssembly module with single-step crossings that clear both sides of an obstacle. They also cover a near miss, pinned and deformable panels, a reset, earlier sidecar layouts and malformed inputs. The Blender smoke test uses the Windows DLL and measures scarf response to a wind reversal.

To compare solver versions, extract the v0.4.0 Windows ZIP into a separate folder and run `node tools/verify_ccd.mjs --baseline path/to/v0.4.0/live/bloodlive.wasm`, then `node tools/verify_ccd.mjs`. Baseline mode reports the eight crossings and lets the earlier module use its original layout. The v0.4.0 module blocked 0 of 8 and the development module blocked 8 of 8. These cases deliberately expose tunneling at high speed. They do not estimate a general clipping rate.

The Windows DLL was also exercised on the 124-joint Lumi model. Reversing the wind moved the scarf tip by 18.1 cm in Blender 4.5 and 17.2 cm over 80 frames in Godot 4.5.1 .NET. The tests use different wind strengths and frame sequences. They verify that the native host updates the model during playback.

Contacts run on the control mesh. The rendered surface between controls can still clip. The swept solver assumes linear travel within a step, limits conservative advancement to 12 iterations per candidate, and skips corrections at nearly immovable contacts. Tangential motion, abrupt turns, intersecting rest shapes and conflicting constraints can leave residual errors. This is a bounded real-time approximation.
