# Game levels of detail

Build three separate GLBs with one recipe. This example uses the editable Lumi rig and the optional silent Dialogue clip.

```powershell
.\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Detail -Speech designs\dialogue.json -Refine -Game -Name lumi-levels
```

| Output under `generated/` | Requested detail |
|---|---|
| `lumi-levels.glb` | Full authoring detail |
| `lumi-levels.game.glb` | 32,000 triangles |
| `lumi-levels.distance.glb` | 6,000 triangles |

The three exports share fitted geometry, the ground plane, rig specification and clip definitions. Each simplified version starts from the full mesh. When texture projection is enabled, the exporter bakes UVs again for each mesh. In a game, select the appropriate file for the apparent size of the subject. Check transitions on the target device. The GLBs do not automatically switch themselves.

To build one custom target, use `-Lod 16000` in place of `-Game` and select a fresh `-Name`. This simplifies the design before fitting, so the fit and inferred joint pivots may differ from the three-file build. The Unix equivalents are `--game` and `--lod 16000`.

## How Blood reduces geometry

The [Blood reducer](project/src/lod.blood) distributes the budget by spatial extent, source density and named facial details. Each closed part retains its own material, bindings and mesh identity. Edge collapses keep one existing endpoint and its attributes. The cost favors short moves close to the incident surface planes. The reducer checks the shared neighbors of the endpoints, rejects face reversals and verifies winding and manifold edges before replacing a part.

The targets are best effort. Each part normally keeps at least 16 triangles or its original count if smaller. If that minimum exceeds the budget, the reducer tries 12 triangles per part. Open or already seam-split geometry, high-valence fans and failed validity checks can leave a mesh above budget. The command reports the exported count. Reducing triangles alone cannot guarantee a byte limit or fewer draw calls. Textures, bone tracks and many small parts still cost space and time.

Inspect eyelids and fingers close up, check hair and clothing for intersections during animation and use the [benchmark](BENCHMARK.md) to compare the exported levels from several views. Thin details and layered trim can disappear or intersect even when every individual mesh remains closed.
