# Automatic face relief

Use a clean upright drawing with a visible front-facing head. Include the texture flag to retain the source markings.

```powershell
.\bloodmodel.cmd references\lumi.png -Infer figure -Complete -Fit -Texture -Name lumi-relief
node tools/verify_auto_face.mjs face-check
```

In the development build after v0.8.0, Blood searches the inferred head for two dark eye regions separated by a brighter bridge and followed by a darker central mouth line. The search uses brightness differences with the surrounding image. It skips small heads, rigid heads and weak matches. When detected, the new head contains 120 vertices in each editable ring. The recipe keeps the measured circumference and changes depth around the eye sockets, brow, cheeks, nose, mouth and chin. The original rear sections are interpolated. Check the head from the side to assess the resulting profile.

The inferred shapes are estimates. Large hair shadows, masks, glasses and face paint can trigger false detections. Occlusion, a rotated head, low contrast or a closed mouth can prevent detection. In those cases inspect the saved design before editing the head. A `section` head means the ordinary smooth draft was retained. The inferred `rings` surface stores XYZ samples in source pixels. This mode creates a continuous face with projected eyes. It does not separate the eyeballs, animate the eyelids or recover the true face under hair. For detailed anatomy and separately authored features see [the portrait guide](PORTRAIT.md).
