# Separating long coats from legs

The development build checks for a long open coat during `-Infer figure -Complete`. Use a front-facing upright figure with a clear gap between the boots and the hanging sides of the coat.

```powershell
.\bloodmodel.cmd references\hero.png -Infer figure -Complete -Fit -Name hero-layers
node tools/verify_coat.mjs coat-check
```

Blood checks the lower silhouette for at least three consecutive rows with two legs between two outer strips. It ignores small gaps and narrow specks. When the torso extends toward the ankles, the draft moves the hips up, estimates thigh widths from the separate lower legs, shortens the arms and adds three independent pieces named `Coat panel`, `Coat panel 2` and `Coat lining`. The lining lies behind the legs. The panels follow the edges of the measured hem. The ordinary draft is preserved when the evidence is missing.

Inspect the draft from the front, side and rear. Check for an overlong torso, floating hems, markings crossing a seam and boot spacing. The hidden thighs, arm lengths and lining depth follow human proportion estimates. The method can miss a closed coat or mistake a cape or hanging accessories for coat panels. The panels are solid lofts attached to the torso by the automatic rig. Cloth simulation requires a separate garment setup. Edit a copy of the design JSON if the layering is wrong.

The Node test writes two synthetic drawings in a fresh directory under `generated`, exports each through the Blood executable with automatic rigging and checks panel count, upper leg placement and shaft width.
