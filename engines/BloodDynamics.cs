using System;
using System.Runtime.InteropServices;

// Shared Unity / Godot .NET interop. Pass positions in model space (metres).
[Serializable] public class BloodPoint {
    public int anchor;
    public float[] offset;
    public float radius;
}
[Serializable] public class BloodNode : BloodPoint {
    public string name;
    public int parent, kind;
}
[Serializable] public class BloodRig {
    public int version, links;
    public float height;
    public BloodNode[] nodes;
    public BloodPoint[] balls;
    public float[] payload;
}
public sealed class BloodDynamics {
    [DllImport("bloodlive",CallingConvention=CallingConvention.Cdecl)]
    static extern uint bm_step([In,Out] float[] data, UIntPtr length, uint count, uint links,
        uint balls, float height, float time, float wind, float forward, float response, uint reset);

    public readonly BloodRig rig;
    public readonly float[] data;
    float time;
    double accumulated;
    bool ready;

    public BloodDynamics(BloodRig config) {
        if(config==null || config.version!=1 || config.nodes.Length==0 || config.nodes.Length>192 ||
           config.payload.Length < config.nodes.Length*12+4*(config.links+config.balls.Length)+2)
            throw new ArgumentException("Invalid BloodModel physics sidecar");
        rig=config;
        data=(float[])config.payload.Clone();
    }
    public void SetTarget(int i,float x,float y,float z) {
        int k=12*i+1;
        data[k]=x; data[k+1]=y; data[k+2]=z;
    }
    public void SetSphere(int i,float x,float y,float z) {
        int k=12*rig.nodes.Length+4*(rig.links+i);
        data[k]=x;data[k+1]=y;data[k+2]=z;data[k+3]=rig.balls[i].radius;
    }
    public void Advance(double dt, float wind, float forward, float stiffness) {
        accumulated+=Math.Min(.1,Math.Max(0,dt));
        while(!ready || accumulated+1e-9>=1.0/120) {
            if(ready){accumulated-=1.0/120;time+=1f/120;}
            uint ok=bm_step(data,(UIntPtr)data.Length,(uint)rig.nodes.Length,(uint)rig.links,
                (uint)rig.balls.Length,rig.height,time,wind,forward,Math.Max(.1f,stiffness),ready?0u:1u);
            if(ok!=1)throw new InvalidOperationException("Blood simulation rejected the frame");
            ready=true;
        }
    }
}
