# Detailed characters and engine playback

These features are available from v0.4.0. Use the updated native executable and the matching WebAssembly module. The v0.3.0 release keeps its original behavior.

## Try both rigs

From the project root, using Node.js 24 for the optional HTML and engine packages, run the following commands in PowerShell.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Detail -Speech designs\dialogue.json -Refine -Engines -Live -Name lumi-plus
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -AutoRig -Detail -Speech designs\dialogue.json -Live -Name lumi-auto
```

Open `generated/lumi-plus.live.html`. Select Dialogue to see the silent example of jaw, tongue and brow timing. Use Wave to inspect the fingers. Toggle **Toon shading & ink**, change light direction and inspect the cheek and hair. Pause the body and try a gust. The ordinary GLB includes skinned animation and normal materials. The live viewer adds the Blood simulation and stylized lighting during playback.

The first command starts with a hand-authored rig. The second infers one from exactly the same geometry. The two builds have different motion libraries. Joint count measures how many controls were generated, not modeling quality. Use the first for the polished demonstration. On Unix use the flags `--rig designs/lumi.rig.json --detail --speech designs/dialogue.json --refine --engines --live` before the picture and design paths. Use `--auto-rig` in place of `--rig FILE`.

## Make a new character

Give the agent a front view, matching profiles if available and the [authoring instructions](AGENTS.md). Ask it to build a neutral, separate-part design. Use the [modeling guide](GUIDE.md) for geometry. Preserve the subject's proportions and identify uncertain areas. Keep source, editable rig and build flags with the result.

- **Automatic skeleton.** Use `-AutoRig` on upright, front-facing humanoids with arms hanging down and legs separated. Provide descriptive, case-sensitive names. The solver reads part bounds and recognizes Head, Torso or Jacket, Leg, Boot, Mitten, Sleeve, Eye white and Smile. It also supports the left and right limbs from the pose draft. A single mesh or a photo alone does not identify these parts. Correct the pivots and bindings of the resulting `.rig.json`, give it a permanent name in `designs/`, and pass it via `-Rig`. A binding label starting with `=` matches one exact part. Automatic drafts use idle, walk and run. Supply your own clips for other motion.
- **Hair and clothing.** Separate Back lock, Hair strand, Hair lock, Side tail, Side layer, Side fringe, Braid or Ponytail pieces get individual pinned chains. Scarf tail, Scarf split, Scarf lining, Ribbon, Coat tail and Cape can also be simulated. Skirt, Tunic and Robe create a linked eight-column garment grid. Give loose sections separate names. Review the resulting rig in motion. There is a 192-joint cap, with automatic chains limited to leave room for face and finger controls. Unknown parts receive a head or body binding and may need correction.
- **Detail pass.** Use `-Detail` once on the original geometry and a humanoid rig. It splits Head triangles with shared midpoints, sculpts cheeks, sockets, chin and nose, creates curved brows, lower lids, lash accents, and builds a jaw, teeth and tongue from Smile. It adds articulated base and knuckle controls for distinct Mitten finger, Mitten thumb, Finger and Thumb parts. Include the corresponding Hand, Head, Eye, Gaze and Lid joints for an authored rig. There are no automatic nails, tendons or anatomically exact joints. Inspect face depth and fit after adding detail. For authored facial layers use the plain rig path to avoid creating duplicates.
- **Toon shading.** The Blood runtime generates diffuse and hair ramps. WebGL applies them with directional cheek shading, moving highlights and a screen-space outline pass. The curves are stylized, with limited resolution at extreme magnification.
- **Fabric.** The live solver resolves moving limb capsules, spherical colliders, particle separation and discrete particle contacts with triangles formed by three linked controls. Garments also receive shallow pleats in the detail pass. These are coarse controls. Fast limbs, edge-to-edge crossings and thin layers between controls can still intersect. Live dynamics replace baked dynamic tracks in supported viewers.
- **Reference refinement.** Use `-Refine` on aligned views. The existing silhouette optimizer fits geometry, then a color pass renders the nearest part per pixel in each camera. Only visible pixels contribute updates. The optimizer clips residuals, tries four gains and rejects proposals that fail to reduce mean error or worsen a camera beyond tolerance. `.refine.json` reports error in RGB levels on a 0–255 scale. The union of foreground masks is scored, with full penalty for coverage mismatches. `.refine.png` shows the reference, flat-color render and residuals. These scores precede texture baking and studio lighting. They cannot establish fidelity in unseen regions. The reports include source pixels.

## Dialogue

Use the [example timing file](designs/dialogue.json) or derive a starting track from a local speech recording you have permission to use. Each line lasts 0.4 to 10 seconds. The helper accepts signed 16-bit mono or stereo PCM WAV.

```powershell
node tools/voice.mjs references/line.wav designs/line.json
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Speech designs\line.json -Name line
node tools/live.mjs generated/line.glb --voice references/line.wav
```

Select Dialogue in the HTML to start playback. Only the last command embeds audio, so treat that HTML as private. GLB animation stays silent. The helper estimates opening from loudness and spread from spectral changes. It cannot recognize phonemes. Correct the frames against the recording for precise timing. Each frame contains normalized phase, opening, width, smile, brow lift, rounding and mouth depth. Values range from 0 to 1. Keep the first and last keys identical apart from phase. Speech automatically enables the detail pass and requires a Smile mesh and Head joint. When using a previously exported rig containing Dialogue, do not add the same clip twice.

## Native integrations

Use `-Engines` or run `node tools/engine.mjs generated/lumi-plus.glb`. Keep the matching GLB and `.physics.json` together. The sidecar holds control indices, rest offsets, colliders and links for applications that discard glTF extras. These adapters implement live secondary motion. Rendering, facial animation and motion clip selection use the host's glTF importer. The custom toon and eye shaders are browser features.

On Windows, use the included `bin/bloodlive.dll` or rebuild via `.\bloodmodel.cmd -BuildNative`. The library comes from the same [Blood source](live/src/runtime.blood) as the viewer. Only load libraries and sidecars from trusted local builds. For other platforms, build a matching native library for the target architecture. The adapters assume metres, unmodified joint names, a neutral glTF rest pose and uniform root scale. Re-export after changing the skeleton.

### Blender

Import the GLB in Blender 4.5. Use the Python console to attach the frame-change handler to the imported armature. Substitute your actual folder.

```python
import bpy, sys
from pathlib import Path
root = Path(r"D:/Projects/BloodModel")
sys.path.insert(0, str(root / "engines/blender"))
import bloodmodel_live as live
arm = bpy.data.objects["BloodModel"]
live.attach(arm, root / "generated/lumi-plus.physics.json", root / "bin/bloodlive.dll")
```

Play forward and adjust the armature custom properties bm_wind, bm_forward and bm_stiffness. Rewinds and large jumps restart simulation. Use `live.detach(arm)` before replacing the armature or loading another project. This is a session handler. A saved file alone cannot load the DLL.

### Godot .NET

Use Godot 4.5+ with .NET. Copy [BloodDynamics.cs](engines/BloodDynamics.cs) and [BloodModelPhysics.cs](engines/godot/BloodModelPhysics.cs) into the project. Put the native library beside the game assembly or on the native library search path. Include the JSON sidecar and library in exported projects. Add the BloodModelPhysics modifier as a child of Skeleton3D in an inherited scene. Assign Sidecar to the JSON resource path. Set wind and stiffness in the inspector. The modifier runs after skeletal animation.

### Unity

Copy [BloodDynamics.cs](engines/BloodDynamics.cs) and the [Unity component](engines/unity/BloodModelPhysics.cs) to Assets. Put the Windows DLL in Assets/Plugins/x86_64. Import the GLB using a glTF importer preserving the generic skeleton. Disable transform optimization that removes the dynamic joints. Attach BloodModelPhysics to the model root and assign the JSON as a TextAsset. The default conversion assumes the importer reflects X. If yours reflects Z, set Import Axis to (1, 1, -1). The component applies simulated bone positions in LateUpdate. Check imported axes and parent transforms in the editor before shipping.

## Verification

The developer checks used Windows x64, Blender 4.5 and Godot 4.5.1 .NET. Blender and Godot both moved a scarf joint when the wind changed. The Unity component was compiled and exercised with a mock of the Unity callbacks and the actual Blood DLL. It still needs a Unity Editor test with a real imported skeleton. No engine comparison here measures visual superiority.

After building both examples, run the following commands. The optional Blender test applies opposite winds and checks the difference in the scarf tip.

```powershell
node tools/verify_features.mjs
node tools/verify_live.mjs generated/lumi-plus.glb
node tools/verify_motion.mjs generated/lumi-plus.glb
blender --background --factory-startup --python-exit-code 1 --python tools/verify_bridge.py -- generated/lumi-plus
```
