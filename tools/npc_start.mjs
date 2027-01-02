import {execFileSync as run} from 'node:child_process'
const id=Number(process.argv[2])
if(!Number.isInteger(id)||id<1||id>10)throw Error('Choose character 1–10')
const n='npc'+String(id).padStart(2,'0'),f='generated/'+n,p='references/'+n+'.png'
for(const args of [['auto',f,'plan'],['figure',f+'-first','measure','-','--review','--complete']])
  run('./bin/bloodmodel.exe',[p,...args],{stdio:'inherit'})
