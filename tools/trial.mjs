import {execFileSync as run} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
const [arg,mode]=process.argv.slice(2)
const id=+arg
if(!Number.isInteger(id)||id<1||id>10)throw Error('Expected 1 to 10')
const n='trial'+arg.padStart(2,'0'),p='references/'+n+'.png',f='generated/'+n
const exe='./bin/bloodmodel.exe'
function call(bin,...args){run(bin,args,{stdio:'inherit'})}
if(mode==='start'){
 call(exe,p,'auto',f,'plan')
 call(exe,p,'figure',f+'-first','measure','-','--review','--complete')
 call(exe,p,'npc',f+'-auto','measure','-','--review')
 call(process.execPath,'tools/cast_proof.mjs',f+'-auto.glb')
 console.log(readFileSync(f+'-auto.search.json','utf8'))
}else if(mode==='motion'){
 call(exe,p,'designs/'+n+'.json',f+'-motion','--batch','--game','--rig','npc')
 call(process.execPath,'tools/verify_motion.mjs',f+'-motion.game.glb')
 call(process.execPath,'tools/npc_play.mjs',f+'-motion.game.glb')
}else call(process.execPath,'designs/'+n+'.mjs')
