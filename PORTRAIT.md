# Building a portrait and individual hair

Use an original clothed adult bust to inspect a camera-facing head in four views. The recipe uses the blank 1000 × 1000 canvas solely for scale. It does not incorporate a photograph.

```powershell
node designs/rowan.mjs
.\bloodmodel.cmd references\canvas.png -Recipe designs\rowan.json -Pbr -Studio -Name rowan-next
node tools/verify_portrait.mjs generated/rowan-next.glb designs/rowan.json
```

The JSON recipe is included so the first command is only needed after editing the script. Omit `-Studio` when Blender is unavailable. Open the GLB for standard material maps, the PNG for shape inspection and the optional studio PNG for a Cycles lighting study. The optional Node.js check verifies that every strand in the GLB has its own closed topology. Use an unbatched export without camera textures for this check.

## Anatomical planes

The `portrait` primitive builds a closed head in Blood. It uses a skull and jaw profile, orbital recesses, a brow ridge, cheekbones, a nasal bridge, alae, a tip, philtrum, mouth plane and chin. It accepts two required rows and an optional third row in the development build after v0.6.0.

```json
{"name":"Head","kind":"portrait","paint":[201,137,105],"rows":[
  [500,90,0,410,600,500],
  [0.41,0.5,1,1,1,1],
  [0.85,0.24,-0.5,0.56,0.84]
]}
```

The first row gives centre X, crown Y, centre Z, full width, height and depth in source pixels. Positive Z points forward. The second row gives the ratio of eye spacing to head width (0.26–0.56), eye height from the crown divided by head height (0.40–0.59), followed by controls for orbital relief, cheeks, nose and chin (0–1.8 each). The controls describe anatomical priors. Place separate eyes, eyelids, lips, ears, hair and clothing from measured landmarks. The Rowan script demonstrates positioning attachments on a particular head. Adjust its attachment coordinates when changing the head parameters.

The optional third row adjusts the jaw width, chin offset and cheekbone asymmetry from −1 to +1. Positive values widen the jaw, move the chin to image right and increase the projection of the cheek on image right, respectively. The fourth value controls the depth of tear troughs and folds beside the mouth. The fifth warms the cheeks and nose through vertex colors. Both range from 0 to 1. Omitting this row sets all five values to zero.

## Groom guides

```json
{"name":"Hair curl","kind":"groom","paint":[83,45,41,37,0],"rows":[
  [20,1.3,0.45,1,0.55,0.58,0.4,0.6],
  [660,182,125,12],
  [710,294,89,15],
  [700,390,75,18],
  [710,466,52,11],
  [682,536,48,3]
]}
```

The header gives the number of strands (1–512), individual root radius in pixels, signed curl turns (−8 to 8) and phase in radians. The next 2–32 rows give X, Y, Z and bundle radius. Keep adjacent guide points distinct and space them evenly on tight bends. The Blood generator distributes roots on a disk, transports a frame, applies deterministic variation, tapers each tip and closes each tube independently. A guide forms one mesh with individual strand colors. Use names starting with Hair to activate the PBR hair finish. Reduce density for distant shots.

In the development build after v0.6.0 you can append four values between 0 and 1 to the header. Use all four or omit all four to keep the original groom. In order they control the amount of variation in strand length (up to 25% shortening), gathering toward the tip, the spread of stray hairs and root-to-tip lightening. Each strand follows its original guide up to its individual cut point. These settings preserve the root positions. Keep them small on tight curls and inspect for crossings.

Rowan is a static art study. Its fibers are thickened for readability and respond to shading. It has no hair-to-hair simulation, capture-based textures, individual identity fitting or animated facial controls. For a likeness, use additional measured views, adjust the attachment layers and sculpt asymmetries. Rendering physically based materials on this model does not establish photorealism.
