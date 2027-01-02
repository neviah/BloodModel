$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$files=@(
  'LICENSE','NPC.md','bin/bloodmodel.exe','bin/bloodlive.wasm','live/core.mjs',
  'tools/npc.mjs','tools/model.mjs','tools/cast_proof.mjs','tools/npc_play.mjs',
  'tools/verify_motion.mjs','tools/motion_preview.mjs','tools/trial.mjs','tools/verify_trials.mjs',
  'tools/trial_inputs.ps1','tools/trial_check.ps1','tools/trial_report.mjs',
  'tools/trial_sheet.ps1','tools/trial_pack.ps1','references/cast2.png',
  'generated/trial.html','generated/trial-scores.json','generated/trial.png','generated/trial-compare.png'
)
$files+=@('project/package.blood','project/package.lock')
$files+=@(Get-ChildItem project/src -Recurse -File -Filter *.blood | ForEach-Object {$_.FullName.Substring($PWD.Path.Length+1).Replace('\','/')})
foreach($id in 1..10){
  $n='trial{0:D2}' -f $id
  $files+=@("references/$n.png","designs/$n.mjs","designs/$n.json")
  foreach($suffix in @(
    '.glb','.png','.proof.png','.clay.png','.cel.png','.plan.json','.components.json','.quality.json','.match.json','.mask.png',
    '-first.glb','-first.png','-first.design.json','-first.match.json',
    '-auto.glb','-auto.png','-auto.design.json','-auto.match.json','-auto.search.json','-auto.proof.png',
    '-sculpt.glb','-sculpt.png','-motion.glb','-motion.game.glb','-motion.distance.glb',
    '-motion.game.play.png','-motion.rig.json'
  )){
    $files+="generated/$n$suffix"
  }
}
foreach($file in $files){
  if(!(Get-Item -LiteralPath $file).Length){throw "Empty file $file"}
}
$dest="$PWD/generated/trials.zip"
$tmp="$PWD/generated/trials-$([guid]::NewGuid()).zip"
$zip=[IO.Compression.ZipFile]::Open($tmp,'Create')
try {
  foreach($file in $files){
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$PWD/$file",$file)
  }
} finally {$zip.Dispose()}
$verify=[IO.Compression.ZipFile]::OpenRead($tmp)
try {
  if($verify.Entries.Count -ne $files.Count){throw 'Unexpected archive entry count'}
  foreach($file in $files){
    if($verify.GetEntry($file).Length -ne (Get-Item -LiteralPath $file).Length){
      throw "Missing or truncated entry $file"
    }
  }
} finally {$verify.Dispose()}
Move-Item -LiteralPath $tmp -Destination $dest -Force
Write-Output "$dest  ($($files.Count) files)"




