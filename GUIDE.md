# Modeling guide

## Measure the fit

Use the same source, camera, pose and mask for each pass. The included examples use front views. A three-quarter photo can guide a design visually even when the front projection is unsuitable for scoring.

```powershell
.\bloodmodel.cmd references\lumi.png -Study
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Measure -Name first
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Fit -Name lumi-studio
```

- **Study** writes `.mask.png` and `.study.json` under `generated/`. `bounds` is [left, top, right, bottom] in source pixels, with exclusive right and bottom edges. Each of up to 96 strips starts with Y, then repeats [left, right, packed RGB] for each foreground run. The color comes from its midpoint. The mask samples at most 1024 cells on its long edge. `step` is source pixels per cell.
- **Measure** also builds the GLB and four-view PNG. The `.overlap.png` compares the source mask to rasterized triangles, front-on, before grounding and within the image frame. Dark blue means shared area, teal means missing and orange means excess. `.match.json` gives the intersection and union in cells, before and after scores from 0 to 1 and bands of [top Y, bottom Y, missing cells, excess cells]. No automatic camera alignment is applied.
- **Fit** starts from the same recipe on each run. Above 50% initial IoU it tries limited vertical alignment and smooth horizontal changes across 25 heights. Local width changes are limited to 9% and depth stays unchanged. It keeps the trial only if the projection improves and all parts pass geometry checks. `fitted` records the result. Fit changes the exported vertices, leaving source files unchanged. Inspect the four views before choosing it. A fit can bend straight edges, so prefer `-Measure` and edit dimensions by hand for buildings.
- **Masks** are estimates. Blood uses transparency or an edge-connected plain background, with a high-contrast gradient fallback. Check the PNG first. For clutter, supply `-Mask references\hero-mask.png` with any of these commands. Use an original-size opaque white subject on black, or a cutout with transparent corners. The mask affects the study and matching process. Original colors always come from the main picture.
- **Improving overlap**. Divide the intersection by the union to get IoU. Start with the largest disagreement bands. Move the relevant joints or silhouette edges, correct the clothing and hair, then check the other views. An inflated cutout can score near 100% even with poor depth. Inspect eyes, hands, face and unseen surfaces separately. Keep additional views out of tuning when an independent evaluation is needed.

## Build detailed subjects

The project includes the ready-to-run JSON for all three examples. Node.js is optional for authoring with [model.mjs](tools/model.mjs) and [character.mjs](tools/character.mjs). They generate plain recipes, and Blood builds every mesh. The scripts use no npm dependencies. These commands were tested with Node.js 24.

```powershell
.\bloodmodel.cmd references\lumi.png -Study
node designs/lumi-studio.mjs
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Fit -Name lumi-studio

.\bloodmodel.cmd references\vase.jpg -Study
node designs/vase.mjs
.\bloodmodel.cmd references\vase.jpg -Recipe designs\vase.json -Measure -Name vase

node designs/canal-house.mjs
.\bloodmodel.cmd references\canvas.png -Recipe designs\canal-house.json -Name canal-house
```

| Example | Method | Limit |
| --- | --- | --- |
| [Lumi](designs/lumi-studio.mjs) · [GLB](examples/lumi-studio.glb) | 194 parts built from [one drawing](references/lumi.png), including layered eyes, a headset, sculpted hair locks, gloves, scarf, zipper and boots | The agent chose landmarks and inferred the back. The front fit rose from 94.75% to 95.64%. |
| [Vase](designs/vase.mjs) · [GLB](examples/vase.glb) | Revolve a profile from a [museum photo](references/vase.jpg) around its center, add a foot, hollow wall and glossy glaze | Assumes rotational symmetry. The automatic mask includes a cast shadow below the foot, excluded by the author. |
| [Canal house](designs/canal-house.mjs) · [GLB](examples/canal-house.glb) | 409 parts with repeated window bays, a shopfront and a stepped gable | Original procedural design on a blank canvas. No photographic building match was measured. |

![Canal house](examples/canal-house.png)
![Porcelain vase](examples/vase.png)

To begin a new script use `const kit = model({width,height,metres,origin})` after `import {model} from '../tools/model.mjs'` from a file under `designs/`. The optional `origin` shifts X only and defaults to zero. Use `kit.form` for curved sections, `kit.panel` for cloth, `kit.lock` for tapered hair, `kit.box` for full-width rectangular solids and `kit.lathe` for a round profile. Call `kit.save(new URL('hero.json',import.meta.url))`. The supplied character helpers accept measured landmarks for the head, hair and gloves. Replace their assumptions for a different anatomy or a realistic face. A single image leaves depth and hidden surfaces ambiguous. Photorealistic skin, hair strands, fabric textures and object-specific lighting require additional work.

## Write a recipe

Start with [sprig.json](designs/sprig.json). Use UTF-8 JSON. Set `width` and `height` to the source image dimensions. `metres` gives the physical height of the **whole canvas**, including margins. Each part has a name, a kind, paint and rows. This tiny complete example works with `references/canvas.png`.

```json
{
  "width": 1000, "height": 1000, "metres": 1.0,
  "parts": [
    {"name":"Body", "kind":"oval", "paint":[60,170,160], "rows":[[500,520,0,230,270,200]]},
    {"name":"Ear", "kind":"loft", "paint":[35,80,90], "rows":[[380,130,0,2,2],[400,350,0,80,70]]},
    {"name":"Tail", "kind":"sweep", "paint":[245,160,50], "rows":[[650,600,-100,70],[820,540,-90,50],[875,390,-70,5]]}
  ]
}
```

- Use `[x,y]` in `paint` to sample one pixel in the reference or `[red,green,blue]` for explicit sRGB bytes. For material control use `[red,green,blue,roughness,metallic]` with the last two values in whole percentages from 0 to 100. Lower roughness gives a sharper highlight. Sample away from outlines. For a chat-only picture, scale the observed coordinates to the supplied blank 1000 by 1000 canvas and use explicit RGB.
- The upper left is `(0,0)`. X goes right, Y goes down, positive Z comes toward you. Positions, depths and radii use the same pixel units. Dimensions are radii, so a 100-pixel-wide head has a horizontal radius of 50.
- An `oval` takes one row `[x,y,z,rx,ry,rz]`. A `loft` takes two or more horizontal sections `[x,y,z,rx,rz]` with strictly increasing Y. A `sweep` follows two or more points `[x,y,z,radius]` with a smooth centreline. Use positive radii, including a small radius at pointed ends.
- Use up to 512 parts, 128 rows per part and 4096 rows overall. Recipes describe the actual geometry. They contain no executable code. Use a Blood model for custom logic.
- GLB coordinates are in metres, +Y up and +Z toward the front. The lowest point is grounded at Y = 0. Each part has its own named node, triangle mesh, normals and material. By default the parts overlap and remain separate. For skinning and animation, supply a [rig file](MOTION.md). Neither mode makes a print-ready union. A single drawing does not determine a unique side view or back.

## Curved surfaces

Two interpolating forms can replace dense hand-authored grids. `shell` creates a closed solid from control rings, while `patch` creates thick cloth from an open grid. Both use Catmull–Rom interpolation across the grid and along its length. They pass through the original control points. Each span becomes three segments. Wraparound applies only to the rings. The two ends of a shell are capped. Use 2–43 rows with 3–42 points per ring or 2–43 points per patch row. Use the `rings` and `panel` formats below, changing only the kind. Interpolation can overshoot near tightly spaced corners. Inspect the result from the side.

```js
import {model} from '../tools/model.mjs'
const kit = model({width:1000, height:1000, metres:1})
kit.patch('Folded fabric', 0x325383, 7, [
  [[150,130,25],[490,120,100],[840,150,20]],
  [[120,470,60],[470,500,10],[820,430,95]],
  [[140,870,18],[490,765,108],[880,805,5]]
])
kit.save(new URL('cloth.json', import.meta.url))
```

Save in `designs/cloth.mjs`, run `node designs/cloth.mjs` and use `references/canvas.png` with the resulting recipe. See [figure.mjs](tools/figure.mjs) for curved solid and cloth examples together.

## Matched sections and fabric

The packaged engine also accepts two piecewise linear forms. See [model.mjs](tools/model.mjs) for authoring helpers. Each part needs at least two rows with the same number of points, up to 128 points per row.

- `rings` uses a flat sequence of XYZ triples in each row. Use three or more points in the same cyclic order on every ring. For a top-to-bottom loft, progress from +X toward +Z. Use convex ends and omit the duplicate closing point. BloodModel stitches the rings and caps the ends.
- `panel` uses a thickness followed by a flat sequence of XYZ triples per row. Use two or more points across each strip, with a positive thickness in pixels. BloodModel computes the local normals, offsets both sides and closes the rim. Avoid folded-over grids, coincident points and thicknesses larger than the bend radius.

## Build from source

The project targets [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28). It pins the official `math` and `image` packages in [package.lock](project/package.lock). The Blood language is pre-alpha and its [Windows toolchain](https://github.com/anomalyco/blood/blob/v0.0.28/docs/windows-bootstrap.md) is experimental.

**Windows x64** needs Git, Windows curl and tar, Visual Studio C++ x64 build tools and a Windows SDK for source builds. From a source checkout run `.\bloodmodel.cmd -Setup` once. It downloads checksum-verified portable Blood and Clang/LLD archives into `.tools/`, fetches the locked packages and builds `bin/bloodmodel.exe`. No global compiler install or persistent PATH change is made. Subsequent builds use the cached tools.

```powershell
.\bloodmodel.cmd -Build
.\bloodmodel.cmd -Test
```

When using a Git clone, set `BLOODMODEL_CACHE_DIR` to an absolute path outside all Git checkouts first. Blood rejects caches inside a Git worktree. With a source ZIP outside Git, caches default to `.build/` inside BloodModel. From a parent folder containing the clone you can keep both under that parent.

```powershell
$env:BLOODMODEL_CACHE_DIR = Join-Path (Get-Location) 'bloodmodel-cache'
Set-Location BloodModel
.\bloodmodel.cmd -Setup
```

The `-Build` flag is required after changing Blood source. A JSON change takes effect on the next run. Add a new function under [models](project/src/models) and register its name in [main.blood](project/src/main.blood) for a new compiled design. See [mesh.blood](project/src/mesh.blood) for shape builders, [cutout.blood](project/src/cutout.blood) for silhouette modeling, [glb.blood](project/src/glb.blood) for export and [preview.blood](project/src/preview.blood) for the software renderer.

**macOS or Linux** needs Blood 0.0.28 and its native build prerequisites on PATH. For clones, set `export BLOODMODEL_CACHE_DIR="$HOME/.cache/bloodmodel"` in a location outside Git. Use `bash bloodmodel.sh --setup`, then `bash bloodmodel.sh references/sprig.png designs/sprig.json`. Rebuild with `--build` and run the tests with `--test`. Append `study`, `measure` or `fit` after the design, optionally followed by the mask path. For example use `bash bloodmodel.sh references/sprig.png designs/sprig.json fit`. This launcher is supplied for source builds. Verification here was on Windows x64.

## Verification and provenance

The PNG is a software rendering of the same geometry with a light contour treatment. Materials can look different in other viewers. An optional independent [Blender import check](tools/verify_blender.py) checks closed edges, face orientation, triangle area and texture loading. With Blender on PATH, use the following command from this directory.

```text
blender --background --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/verify_blender.py -- generated/lumi.glb generated/sprig.glb
```

The Met provides the public-domain photograph and the 12.1 cm measurement used for the vase example. [Bottle vase, 65.86.59](https://www.metmuseum.org/art/collection/search/46380) · [Open Access record](https://collectionapi.metmuseum.org/public/collection/v1/objects/46380)

[Anime Pilot](https://github.com/andrewtdiz/anime-pilot) inspired the workflow of measuring drawings, building curved surfaces in code and comparing views. This project uses an independent Blood implementation. [Blood notices](licenses/blood/THIRD-PARTY-NOTICES.md) accompany the packaged executable.
