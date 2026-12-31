using System;
using System.Collections.Generic;
using UnityEngine;

// Attach to the root of the imported model. Keep the rest axes of the glTF.
[DefaultExecutionOrder(200)]
public sealed class BloodModelPhysics : MonoBehaviour {
    public TextAsset sidecar;
    public Vector3 importAxis = new Vector3(-1,1,1);
    [Range(-12,12)] public float wind=1.6f;
    [Range(-12,12)] public float forward=1;
    [Range(.35f,2)] public float stiffness=1;
    BloodDynamics solver;
    Transform[] bones;

    void OnEnable(){
        solver=new BloodDynamics(JsonUtility.FromJson<BloodRig>(sidecar.text));
        var found=new Dictionary<string,Transform>();
        foreach(var part in GetComponentsInChildren<Transform>(true)){
            if(part.GetComponent<Renderer>()==null) found[part.name]=part;
        }
        bones=Array.ConvertAll(solver.rig.nodes,n=>{
            Transform bone;
            if(!found.TryGetValue(n.name,out bone) && !found.TryGetValue(n.name.Replace('.','_'),out bone))
                throw new InvalidOperationException("Missing joint "+n.name);
            return bone;
        });
    }
    Vector3 Target(BloodPoint p){
        var local=Vector3.Scale(importAxis,new Vector3(p.offset[0],p.offset[1],p.offset[2]));
        return transform.InverseTransformPoint(bones[p.anchor].TransformPoint(local));
    }
    void LateUpdate(){
        var rig=solver.rig;
        for(int i=0;i<bones.Length;i++){
            Vector3 p=Target(rig.nodes[i]);solver.SetTarget(i,p.x,p.y,p.z);
        }
        for(int i=0;i<rig.balls.Length;i++){
            Vector3 p=Target(rig.balls[i]);solver.SetSphere(i,p.x,p.y,p.z);
        }
        solver.Advance(Time.deltaTime,wind*importAxis.x,forward*importAxis.z,stiffness);
        for(int i=0;i<bones.Length;i++)if(rig.nodes[i].kind!=0){
            int k=12*i+4;
            bones[i].position=transform.TransformPoint(new Vector3(solver.data[k],solver.data[k+1],solver.data[k+2]));
        }
    }
}
