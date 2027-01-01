# Live terrain and garment contacts

Build the development runtime with `.\bloodmodel.cmd -BuildLive -BuildNative` or use its matching prebuilt WASM. The v0.5.0 release viewer contains the earlier solver. Build a new local page and test the compiled code with Node 24.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Terrain designs\trail.json -Pbr -Game -Batch -Live -Name ridge
node tools/verify_terrain.mjs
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

The [fabric solver](live/src/fabric.blood) also sweeps structural garment edges against moving capsules and other nonadjacent edges using an additional midpoint grid. The host reserves the larger of 13,824 and 4,096 plus link count scratch floats after the face triples. Older buffers retain vertex and capsule checks when edge scratch is insufficient. Pins stay fixed.

All cloth vertices run every tick. Interactive playback rotates through at most 260 candidate links per tick for the extra edge checks. This can miss edge pairs and short-lived crossings. Call `fabric.step(time, wind, false, true)` for costly exhaustive checks. The last native `bm_fabric` argument accepts 0 for exhaustive, 1 to reset and 2 plus the frame number for interactive operation. Degenerate, initially overlapping, extremely fast or densely stacked garments can still intersect. Mesh collisions run at full resolution only when mesh cloth is enabled. Engine bridges must explicitly call the runtime to use these features.
