# Cartoon NPCs from a front drawing

The automatic figure pass can mistake a brim for hair, hands for a jacket or a wide head for an entire torso. Treat the generated design as a measurement aid. Preserve a baseline and compare the actual GLB after rebuilding the pieces.

1. Save an isolated drawing as `references/hero.png`. Run `.\bloodmodel.cmd references\hero.png -Plan -Name hero` and inspect both mask and proposed parts. For upright people check the pose overlay too. Verify the eyes by looking at the picture. Stylized heads can move the predicted landmarks.
2. Record the image size and centerline. For a reusable author's kit see [npc.mjs](tools/npc.mjs). Copy a related design under a fresh name. A new 800 × 1000 image centered at x=405 could start with the following code. Use measured coordinates relative to x=405. Y runs down from the top. Z is in pixels toward the viewer.

   ```js
   import {npc} from '../tools/npc.mjs'
   const {T,finish}=npc('hero',1.9,{width:800,height:1000,origin:405,top:0})
   T('jaw','cf8451',[200,81,74],[270,67,61],[305,23,36])
   // Add the other measured components before building.
   finish()
   ```
3. Use T for curved shapes. Rows are [y, half width, half depth, optional center X, optional center Z]. The native Blood contour primitive bounds each interpolated value to its two adjacent measurements. Use M for rounded rigid housings, stone for beveled blocks and L for a chain of [x,y,z,radius] knots. Check each joint from the side. No single primitive resolves collisions between pieces.
4. Place facial details on curved surfaces. See the fox's lens helper with a depth callback, the cat's fitted hat and mantle, the adventurer's band and the penguin's wrap. Supply actual thickness for clothing. Keep hair clear of eyes, inspect both hands, and check belt and trim through a full turn.
5. Run `node designs/hero.mjs` from the root on Windows with a current native build and Node 24. The helper saves a recipe, a separate initial sculpt candidate, and the unsculpted production candidate with overlap, clay, alternative views and a four-view proof rendered from the exported mesh. Recheck the sculpt candidate under a fresh name if the recipe changes. For any static file run `node tools/cast_proof.mjs generated/hero.glb`. This proof adds outlines and shading. Viewer lighting may differ.
6. Ask an independent reviewer to compare the artwork and GLB views when authorized. Reject broken faces, implausible limb connections and detached accessories even if silhouette overlap is excellent. Rebuild, render again and review. Archive the first result separately.

## Reproduce the ten-character trial

The ten references are separate character crops of one original lineup with shared art direction. Regenerate inputs with `.\tools\cast_inputs.ps1` if needed. For character 3 run `node tools/npc_start.mjs 3` for the plan and automatic baseline followed by `node designs/npc03.mjs` for the individually authored version. Repeat one at a time with IDs 1 through 10. Use a native build containing the contour primitive. None of the ten scripts trains a predictor or automatically annotates a different drawing. The reference scale and rear surfaces are estimates. The static assets retain editable parts and require game-specific optimization and rigging before production use.
