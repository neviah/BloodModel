using Godot;
using System;
using System.Text.Json;

// Add as a child of the imported Skeleton3D in a Godot 4.5+ .NET scene.
public partial class BloodModelPhysics : SkeletonModifier3D {
    [Export(PropertyHint.File,"*.json")] public string Sidecar {get;set;}="";
    [Export] public float Wind {get;set;}=1.6f;
    [Export] public float Forward {get;set;}=1f;
    [Export] public float Stiffness {get;set;}=1f;
    public int Steps {get;private set;}
    BloodDynamics solver;
    Skeleton3D skeleton;
    int[] indices;

    public override void _Ready(){
        skeleton=GetSkeleton();
        string json=FileAccess.GetFileAsString(Sidecar);
        var pending=new BloodDynamics(JsonSerializer.Deserialize<BloodRig>(json,new JsonSerializerOptions {IncludeFields=true}));
        indices=Array.ConvertAll(pending.rig.nodes,n=>{
            int i=skeleton.FindBone(n.name);
            if(i<0)i=skeleton.FindBone(n.name.Replace('.','_'));
            // The glTF importer can append a numeric suffix when a mesh
            // already took the name (e.g. Head). Only accept a unique match.
            if(i<0){
                var key=n.name.Replace('.','_');
                for(int j=0;j<skeleton.GetBoneCount();j++){
                    string label=skeleton.GetBoneName(j).ToString().Replace('.','_');
                    if(!label.StartsWith(key,StringComparison.Ordinal))continue;
                    if(!int.TryParse(label.Substring(key.Length).TrimStart('_'),out _))continue;
                    if(i>=0)throw new InvalidOperationException("Ambiguous imported joint "+n.name);
                    i=j;
                }
            }
            if(i<0)throw new InvalidOperationException("Missing joint "+n.name);
            return i;
        });
        solver=pending;
    }
    Vector3 Target(BloodPoint p){
        return skeleton.GetBoneGlobalPose(indices[p.anchor]) * new Vector3(p.offset[0],p.offset[1],p.offset[2]);
    }
    public override void _ProcessModificationWithDelta(double delta){
        if(solver==null)return;
        var rig=solver.rig;
        for(int i=0;i<indices.Length;i++){
            Vector3 p=Target(rig.nodes[i]);solver.SetTarget(i,p.X,p.Y,p.Z);
        }
        for(int i=0;i<rig.balls.Length;i++){
            Vector3 p=Target(rig.balls[i]);solver.SetSphere(i,p.X,p.Y,p.Z);
        }
        solver.Advance(delta,Wind,Forward,Stiffness);
        for(int i=0;i<indices.Length;i++)if(rig.nodes[i].kind!=0){
            int k=i*12+4;
            var parent=skeleton.GetBoneGlobalPose(indices[rig.nodes[i].parent]);
            var xyz=new Vector3(solver.data[k],solver.data[k+1],solver.data[k+2]);
            skeleton.SetBonePosePosition(indices[i],parent.AffineInverse()*xyz);
        }
        Steps++;
    }
}
