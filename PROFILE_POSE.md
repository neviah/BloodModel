# Profile poses and hidden hair

Use a single isolated subject on a plain background. The profile is a **left-facing side view**. The humanoid input is **front-facing**. These commands require a development build newer than v0.5.0.

```powershell
.\bloodmodel.cmd examples\pip-input.png -Infer creature -AutoRig -Fit -Live -Name pip-inspect
.\bloodmodel.cmd references\lumi.png -Infer figure -Complete -AutoRig -Fit -Live -Name rear-inspect
```

For a creature, inspect the input, mask, anatomy JSON, four-view preview, editable recipe and rig under `generated`. Blood samples ten horizontal bands and checks for contact near the bottom of the picture. In the anatomy JSON, `support_votes[i]` counts slices with i candidate supports. A count of zero candidates can also mean the silhouette was too broad for a leg. A persistent single central support suggests a pair of overlapping hind legs. The exporter builds a biped with walking and running clips. Two supports suggest a quadruped. More suggest repeated pairs. No stable narrow support selects a swimming body.

The draft follows nearby foreground intervals down a leg and estimates joint depth from local section centroids. A pronounced, pointed peak over the trunk suggests folded wings. The optional `dorsal_peak` array stores left X, tip X, right X, base Y and tip Y in pixels. In that case the draft separates two tapered wing surfaces, fills the back below them and adds a flap clip. Check this guess against the image. A fin, hump or crest can have the same outline. Additional wings lying entirely against a torso can be invisible to this method.

The support count assumes bilateral anatomy. Staggered near and far legs, occlusion, extended toes, bent limbs, a ground-touching tail, flight, jumping and unusual creatures can break that assumption. If necessary, edit the recipe under a fresh filename, replace the affected pieces, restore the body under a removed wing and use `-Recipe designs\edited.json -Profile -Texture -AutoRig`. Profile coordinates are rotated to forward +Z after fitting. The rig uses that final orientation.

For a humanoid, `-Complete` samples the upper scalp and temples. Distinct color at the hairline or two flanking locks trigger seven curved, tapering back locks over a solid scalp. Visible side hair limits the length. The automatic rig attaches the locks to the head using hair chains. Hats, high-contrast outlines and ears can be confused with hair. The locks are editable geometric estimates. A front image cannot reveal a hidden logo, precise hairstyle or accessory. Use a matching back reference when available.

## Run the profile checks

Use Node.js 24 from the project root. Choose fresh labels. Both tests create their own procedural reference images, pass only the side renders into inference and inspect the exported skeleton and clips.

```powershell
node tools/verify_profiles.mjs anatomy-basics
node tools/verify_profile_pose.mjs anatomy-poses
```

The first tests a swimming form and two, three and four pairs of legs. The second tests bent legs with and without a dorsal peak. The development build also tests Pip. It follows each side of a peak down to a local valley so a tall ear in front of the wing no longer hides the wing base. Pip gains six wing joints and a Flap clip. His mirrored profile texture still stretches over the muzzle. Review the resulting PNGs as well. Synthetic tests verify behavior on these shapes and cannot establish general recognition accuracy.
