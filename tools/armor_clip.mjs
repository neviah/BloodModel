// Bake the same Blood simulation as the playground into standard glTF 2.0
// rigid node animation. No client-side solver or glTF extension is needed.
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

function normalized(v) {
  const length = Math.hypot(...v)
  assert(length > 0 && Number.isFinite(length), 'invalid direction in creature pose')
  return Array.from(v, x => x / length)
}

// q^-1 * v * q, for a unit glTF quaternion in XYZW order.
function inverseRotate([x,y,z,w], [a,b,c]) {
  const i = 2*(z*b-y*c), j = 2*(x*c-z*a), k = 2*(y*a-x*b)
  return [a+w*i+z*j-y*k, b+w*j+x*k-z*i, c+w*k+y*i-x*j]
}

// Blood writes each part in world space, with its own packed attributes.
// Move the mesh into its pivot once. The normal transform is the transpose
// of the bind matrix, even when its axial scale differs from its radius.
function localize(doc, bin, mesh, {translation:t, rotation:q, scale:s}) {
  for (const primitive of mesh.primitives) {
    for (const name of ['POSITION','NORMAL']) {
      const acc = doc.accessors[primitive.attributes[name]]
      const view = doc.bufferViews[acc.bufferView]
      assert(acc.componentType === 5126 && acc.type === 'VEC3' && !view.byteStride)
      const xyz = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset || 0) +
        (acc.byteOffset || 0), 3*acc.count)
      const position = name === 'POSITION'
      if (position) {
        acc.min = [Infinity,Infinity,Infinity]
        acc.max = [-Infinity,-Infinity,-Infinity]
      }
      for (let i=0; i<xyz.length; i+=3) {
        const v = [xyz[i],xyz[i+1],xyz[i+2]]
        if (position) {
          const local = inverseRotate(q, v.map((x,k) => x-t[k]))
          for (let k=0; k<3; k++) {
            xyz[i+k] = local[k]/s[k]
            acc.min[k] = Math.min(acc.min[k],xyz[i+k])
            acc.max[k] = Math.max(acc.max[k],xyz[i+k])
          }
        } else {
          xyz.set(normalized(inverseRotate(q,v).map((x,k) => x*s[k])),i)
        }
      }
    }
  }
}

function pack(doc, chunks) {
  const json = Buffer.from(JSON.stringify(doc))
  const padded = Math.ceil(json.length/4)*4
  const size = doc.buffers[0].byteLength
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(28+padded+size,8)
  header.writeUInt32LE(padded,12)
  header.write('JSON',16)
  const binary = Buffer.alloc(8)
  binary.writeUInt32LE(size)
  binary.write('BIN',4)
  return Buffer.concat([header,json,Buffer.alloc(padded-json.length,32),binary,...chunks])
}

export function bake(file, bytes, sim) {
  const end = 20 + bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8',20,end))
  const bin = Buffer.from(bytes.subarray(end+8))
  assert(doc.buffers.length === 1 && bin.length % 4 === 0 && !doc.animations && !doc.skins)
  const chunks = [bin]
  doc.buffers[0].byteLength = bin.length
  doc.animations = []
  const scene = doc.scenes[doc.scene || 0]
  const groups = new Map()
  sim.reset(3,0)
  for (const id of scene.nodes) {
    const node = doc.nodes[id]
    const prefix = node.name.split(' ')[0]
    if (!groups.has(prefix)) {
      const bind = sim.bind.get(prefix)
      assert(bind && bind.s.every(x => x > 0), 'invalid bind for '+prefix)
      groups.set(prefix,doc.nodes.push({name:prefix, children:[], translation:Array.from(bind.t),
        rotation:normalized(bind.q), scale:Array.from(bind.s)})-1)
    }
    const pivot = doc.nodes[groups.get(prefix)]
    pivot.children.push(id)
    localize(doc,bin,doc.meshes[node.mesh],pivot)
  }
  scene.nodes = [...groups.values()]
  for(const [key,id] of groups) if(/^[HN][12]$/.test(key)){
    doc.nodes[id].translation=[0,.68,0]
    doc.nodes[id].scale=[.00001,.00001,.00001]
  }
  const sockets=[]
  for(let i=0;i<2*sim.count;i++) {
    if(!sim.a[3776+i])sockets.push(i)
    else for(const key of ['U'+i,'D'+i]){
      const pivot=doc.nodes[groups.get(key)]
      pivot.scale=[.00001,.00001,.00001]
      pivot.translation=doc.nodes[groups.get('S'+Math.floor(i/2))].translation
    }
  }
  const lost=sockets[Math.min(5,sockets.length-1)]
  for (const m of doc.materials) {
    const [r,g,b] = m.pbrMetallicRoughness.baseColorFactor
    if (r > 0.98 && g > 0.28) m.emissiveFactor ??= [0.74*r,0.74*g,0.74*b]
  }

  function accessor(data, width) {
    const f = Float32Array.from(data)
    assert(f.every(Number.isFinite) && f.length % width === 0)
    const buffer = doc.buffers[0]
    const bufferView = doc.bufferViews.push({buffer:0, byteOffset:buffer.byteLength,
      byteLength:f.byteLength})-1
    chunks.push(Buffer.from(f.buffer))
    buffer.byteLength += f.byteLength
    const acc = {bufferView,componentType:5126,count:f.length/width,type:'VEC'+width}
    if (width === 1) Object.assign(acc,{type:'SCALAR',min:[f[0]],max:[f.at(-1)]})
    return doc.accessors.push(acc)-1
  }

  function record(name, heads, seconds, speed, attack, events=[]) {
    sim.reset(heads,0)
    const a = sim.a
    a[2] = speed
    a[3] = 0
    a[4] = 12
    a[5] = 0
    a[7] = attack ? 1 : 0
    const tracks = Array.from(groups, ([prefix,node]) =>
      ({prefix,node,translation:[],rotation:[],scale:[]}))
    const times = []
    let split = false
    for (let tick=0; tick<=seconds*120; tick++) {
      if (tick) {
        const event = events.find(([when]) => when === tick)
        if (event) sim.command(event[1],event[2])
        sim.step()
        if (a[10] > 1) split = true
      }
      if (tick%4) continue
      times.push(tick/120)
      const pose = sim.pose()
      for (const track of tracks) {
        const hidden = heads === 1 && /^[HN][12]$/.test(track.prefix)
        const v = pose.get(hidden ? 'S0' : track.prefix)
        assert(v, 'missing pose for '+track.prefix)
        const q = normalized(v.q)
        const r = track.rotation
        // Successive samples must stay on the same quaternion hemisphere.
        if (r.length && q.reduce((sum,x,k) => sum+x*r[r.length-4+k],0)<0)
          for (let k=0; k<4; k++) q[k] = -q[k]
        track.translation.push(...v.t)
        track.rotation.push(...q)
        // Avoid singular normal matrices on severed limbs or unused heads.
        for (const x of v.s) track.scale.push(hidden ? 0.00001 : Math.max(0.00001,x))
      }
    }
    if (attack) assert(a[11] >= 3,'strike clip missed moving targets')
    if (events.length) assert(split && a[10] === 1 && a[640+48*lost] === 1 && a[32+24] === 1,
      'repair clip did not fully reconnect')
    const input = accessor(times,1)
    const samplers = [], channels = []
    for (const track of tracks) {
      for (const path of ['translation','rotation','scale']) {
        const output = accessor(track[path],path === 'rotation' ? 4 : 3)
        const sampler = samplers.push({input,output,interpolation:'LINEAR'})-1
        channels.push({sampler,target:{node:track.node,path}})
      }
    }
    doc.animations.push({name,samplers,channels})
  }

  record('March',1,5,1.45,false)
  record('Break and Repair',3,6,1.55,false,[[55,1,lost],[85,3,1],[120,2,Math.floor(sim.count/2)],[345,4,0]])
  record('Triple Strike',3,4,0,true)
  writeFileSync(file,pack(doc,chunks))
}
