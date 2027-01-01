# Reconstruct a backpack from aligned views

Use an upright front view and a left-facing profile of the same pose. Include the rear view to measure an offset or unusually wide pack. A clean cutout with space around the figure works best.

```powershell
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Side references\hero-side.png -Back references\hero-back.png -Fit -AutoRig -Name hero-load
node tools/verify_pack.mjs load-check
```

Omit `-Back` to estimate a centered load. The [Blood detector](project/src/pack.blood) looks for a sustained near-vertical edge along the rear of the torso between two abrupt depth changes. It measures the edge relative to the leg axis, maps the height interval into the front drawing and samples a color inside the profile. When a rear drawing is present, three horizontal bands must agree with that color. Their horizontal extent sets the width and offset. The draft includes one closed, beveled `Backpack` mesh. This avoids stretching the entire torso backward to cover the load.

Inspect the four views and the editable `generated/hero-load.design.json`. Check the shoulder attachment, width, offset, color, hem and side depth. The contact face and bevels are estimates. A single front image cannot establish a hidden load, so this detector stays off without a side view. Sloping bags, camouflage, major lighting differences, a side-on arm, capes or extensive occlusion can cause errors. Straps, pockets, zippers and buckles still require modeling. Copy the design into a fresh file under `designs` before modifying its rings or removing a false detection. Rebuild with `-Recipe` in place of `-Infer figure -Complete`.

The automatic humanoid rig binds the bag to the torso. This can flex the pack when the character bends. For a rigid case, edit the exported rig binding to follow the chest alone and rebuild using that rig.

The Node test draws five original cases covering an offset bag, a centered estimate, no bag, a conflicting rear drawing and a missing profile. It checks the bag dimensions, placement, pigment and chest binding. Choose a fresh test folder name on each run.
