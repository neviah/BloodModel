import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const [id,mode='all']=process.argv.slice(2)
if(!/^([1-9]|10)$/.test(id)) throw Error('Choose 1 to 10')
const n='round'+id.padStart(2,'0'),ref='references/'+n+'.png',f='generated/'+n
const run=(bin,...args)=>execFileSync(bin,args,{stdio:'inherit'})
const exe='./bin/bloodmodel.exe'
const build=(name,...args)=>run(exe,ref,'npc',name,'measure','-','-','-','on','-','-',...args)
if(mode!=='motion'){
 build(f,'--review')
 run(process.execPath,'tools/cast_proof.mjs',f+'.glb')
}
if(mode!=='static'){
 build(f+'-motion','--batch','--game','--rig','npc')
 if(!fs.readFileSync(f+'.design.json').equals(fs.readFileSync(f+'-motion.design.json')))throw Error('inconsistent geometry')
 run(process.execPath,'tools/verify_motion.mjs',f+'-motion.game.glb')
 run(process.execPath,'tools/npc_play.mjs',f+'-motion.game.glb')
}
