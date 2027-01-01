using System;
using System.Collections.Generic;
using UnityEngine;

// Put three matching BloodModel imports at the same local transform under
// this object. Animate Full only. LODGroup chooses per camera and screen size.
[DisallowMultipleComponent, RequireComponent(typeof(LODGroup))]
public sealed class BloodModelLOD : MonoBehaviour
{
    public Transform Full;
    public Transform Game;
    public Transform Distance;
    [Range(0.01f, 1f)] public float FullHeight = 0.56f;
    [Range(0.01f, 1f)] public float GameHeight = 0.25f;

    static Renderer[] Meshes(Transform root)
    {
        var renderers = new List<Renderer>();
        foreach (Renderer r in root.GetComponentsInChildren<Renderer>(true))
            if (r is MeshRenderer || r is SkinnedMeshRenderer) renderers.Add(r);
        if (renderers.Count == 0) throw new InvalidOperationException("Empty level " + root.name);
        return renderers.ToArray();
    }

    void Awake()
    {
        if (!Full || !Game || !Distance || Full == Game || Full == Distance || Game == Distance ||
            Full.parent != transform || Game.parent != transform || Distance.parent != transform ||
            FullHeight <= GameHeight)
            throw new InvalidOperationException("Assign three distinct sibling levels and descending screen heights.");

        var high = Meshes(Full);
        var middle = Meshes(Game);
        var far = Meshes(Distance);
        var joints = new Dictionary<string, Transform>();
        foreach (Renderer item in high)
        {
            if (!(item is SkinnedMeshRenderer skin)) continue;
            foreach (Transform joint in skin.bones)
            {
                if (!joint || (joints.TryGetValue(joint.name, out var found) && found != joint))
                    throw new InvalidOperationException("All bones need unique names.");
                joints[joint.name] = joint;
            }
        }
        foreach (var root in new [] { Game, Distance })
        {
            if (root.localPosition != Full.localPosition || root.localRotation != Full.localRotation ||
                root.localScale != Full.localScale)
                throw new InvalidOperationException("Level transforms must match.");
            foreach (var skin in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
            {
                var bones = skin.bones;
                for (int i = 0; i < bones.Length; ++i)
                {
                    if (!bones[i] || !joints.TryGetValue(bones[i].name, out var target))
                        throw new InvalidOperationException("Skeleton mismatch in " + root.name);
                    bones[i] = target;
                }
                skin.bones = bones;
                if (skin.rootBone && joints.TryGetValue(skin.rootBone.name, out var bindRoot))
                    skin.rootBone = bindRoot;
            }
            foreach (var animator in root.GetComponentsInChildren<Animator>(true)) animator.enabled = false;
        }
        foreach (var animator in Full.GetComponentsInChildren<Animator>(true))
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
        var group = GetComponent<LODGroup>();
        group.SetLODs(new [] { new LOD(FullHeight, high), new LOD(GameHeight, middle), new LOD(0, far) });
        group.RecalculateBounds();
    }
}
