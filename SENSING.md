# Live terrain and garment contacts

## Profiling a walking garment after v0.8.0

The development solver stores swept bounds for each kinematic body capsule once per tick. It checks the latest point position against those bounds after each correction. The continuous pass also checks the previous position. Each hierarchy traversal caches the query box and compares vertical separation first. The structural edges, triangle tests and five constraint passes remain in use. The WebAssembly and DLL interfaces are unchanged.

Run `node tools/verify_cloth_speed.mjs path/to/v080/bloodlive.wasm` from the root with a separate copy of the previous release. The script moves Ridge through the Walk clip at simulated 60 Hz, changing wind direction during the run. It compares every cloth coordinate with the baseline and verifies that pins stay fixed. Timings alternate execution order, discard ten warm-up updates, then report the median and 95th percentile of sixty updates. The optional `--budget` switch fails if more than three of the measured updates exceed 16.67 ms. Skin target preparation is included. Rendering, mesh upload, other animation and the rest of the frame cost extra time.

## Building a viewer

Build the development runtime with `.\bloodmodel.cmd -BuildLive -BuildNative` or use its matching prebuilt WASM. The v0.5.0 release viewer contains the earlier solver. Build a new local page and test the compiled code with Node 24.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Terrain designs\trail.json -Pbr -Game -Batch -Live -Name ridge
node tools/verify_terrain.mjs
node tools/verify_fabric_tree.mjs
node tools/verify_drape.mjs
node tools/verify_studio.mjs generated/ridge.glb
```

In the live HTML choose Walk and orbit to the side. Move **Trail deformation** to change the triangular ground under the feet. This works even while playback is paused. Zero restores the baked trajectory. Trot and Bound also work on the Pip example. The slider controls a bank and height wave scaled to the subject. To drive the same solver with your own collision mesh, set a callback on the object returned by `createLive`.

```js
model.options.surface = (clip, phase, seconds) => ({
  triangles: [-1, 0, -1, 1, 0, -1, 0, 0.04, 1],
  baseHeight: (x, z) => 0
});
```

Pass 1–8192 triangle triples of XYZ vertices in metres in the character's current frame, Y up. Return null to bypass the probe. The callback runs at 120 Hz and can supply freshly transformed triangles. Use a local neighborhood for large worlds. For flat clips the baseline height is zero. For a pre-baked elevation track, supply its original height at the current frame so the existing swing clearance is retained. See [the strip builder](live/levels.mjs).

Blood's [terrain solver](live/src/terrain.blood) casts three vertical rays beneath each hip at the projected heel, ankle and toe. It chooses the highest surface below the hip, fits foot pitch, adjusts the pelvis to keep the target reachable and solves two rigid links per leg. A missed central probe preserves the local animated leg pose. The solver targets standard Thigh, Shin and Foot chains and their Fore counterparts. It assumes sagittal bending, limited slopes and plausible ground heights. Extra legs, stairs taller than a leg, transverse foot roll, navigation and footstep planning need separate handling. Generic GLB playback retains the original exported animation.

The [fabric solver](live/src/fabric.blood) sweeps structural garment edges against moving capsules and nonadjacent edges. The current viewer tests every structural link each mesh tick. It groups swept bounding boxes in a binary tree, skips separated branches and runs continuous collision checks on nearby pairs. The tree is refitted after body contacts. Pins stay fixed. The regression fixture in `verify_fabric_tree.mjs` puts 260 simultaneous crossings and one free edge in the same tick and checks three different frame numbers.

When `bm_fabric_tree` is exported, reserve exactly `13824 + 14 * links + 7 * caps` scratch floats after the face triples. Include bending links in this count. The last native `bm_fabric` argument accepts 1 to reset, 0 to advance or 2 plus the frame number to advance. Both advance modes use the full tree with this layout. The v0.6.0 layout with `max(13824, 4096 + links)` floats retains its rotating 260-link interactive budget and exhaustive mode 0. Rebuild older viewer pages to enable the tree.

The development build also checks moving cloth faces against pinned points. Before the edge pass, Blood reuses the same memory for a second tree of swept point bounds. Each triangle queries only the branches its movement can reach. This avoids expanding every triangle search by the fastest point in the garment. The solver runs a final body contact pass so edge corrections are less likely to leave a vertex inside a moving limb. The ABI and scratch size are unchanged. Sparse custom topology with fewer than `14 * points + 6` scratch floats retains the older point grid, which skips pinned points.

Run `node tools/verify_drape.mjs path/to/v070/bloodlive.wasm` to reproduce the comparison. A free triangle moves through a fixed pin in one tick. The test measures signed separation at its center and checks that the pin stays fixed. The timing run uses the same Ridge pose, topology, wind and time sequence in both builds. It alternates evaluation order, discards five warm-up ticks and reports the median of 30 updates per build. The measurement excludes rendering.

In one local run the fixed pin changed from 13.36 mm of penetration to 1.55 mm of clearance. With all 930 Ridge vertices, 1,840 faces and 2,760 structural links, median update time fell from 120.48 ms to 40.03 ms. Repeated measurements gave speed ratios from 2.81 to 3.14 under variable load. The benchmark counts each mobile vertex once per measured tick if any capsule overlaps it by more than 0.1 mm including cloth thickness. Six such samples occurred in v0.7.0 and zero with the new solver. This is a fixed-pose test. A skirt can still bunch during a walking gust.

The solver uses a single edge pass. A correction can create another contact outside the precomputed boxes. Degenerate, initially overlapping, extremely fast or densely stacked garments can still intersect. Dense cloth is CPU intensive and can slow playback. Mesh collisions run at full resolution only when mesh cloth is enabled. Engine bridges must explicitly call the runtime to use these features.

To time all three modes on the same 930-vertex Ridge demo, pass the extracted v0.6.0 WASM path to `node tools/verify_fabric_tree.mjs path/to/bloodlive.wasm`. This alternates the order, skips two warm-up ticks per mode and measures the median of 15 cloth updates with a fixed pose and wind. The timings exclude rendering and vary with hardware and system load.
