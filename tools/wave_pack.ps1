$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$files=@(
  'LICENSE','WAVE.md','bin/bloodmodel.exe','bin/bloodlive.wasm','live/core.mjs',
  'tools/npc.mjs','tools/model.mjs','tools/cast_proof.mjs','tools/npc_play.mjs',
  'tools/verify_motion.mjs','tools/motion_preview.mjs','tools/wave.mjs',
  'tools/wave_inputs.ps1','tools/wave_report.mjs',
  'tools/wave_sheet.ps1','tools/wave_pack.ps1','references/cast4.png',
  'generated/wave-review.md','generated/wave.html','generated/wave-scores.json','generated/wave.png','generated/wave-compare.png'
)
$files+=@('project/package.blood','project/package.lock')
$files+=@(Get-ChildItem project/src -Recurse -File -Filter *.blood | ForEach-Object {$_.FullName.Substring($PWD.Path.Length+1).Replace('\','/')})
foreach($id in 1..10){
  $n='wave{0:D2}' -f $id
  $files+=@("references/$n.png")
  foreach($suffix in @(
    '.glb','.proof.png','.clay.png','.cel.png','.components.json','.quality.json','.design.json','.search.json','.atlas.png',
    '-before.glb','-before.proof.png','-motion.glb','-motion.game.glb','-motion.distance.glb',
    '-motion.game.play.png','-motion.rig.json'
  )){
    $files+="generated/$n$suffix"
  }
}
foreach($tool in @('tools/verify_waves.mjs','tools/wave_check.ps1')){
  if(Test-Path -LiteralPath $tool){$files+=$tool}
}
foreach($file in $files){
  if(!(Get-Item -LiteralPath $file).Length){throw "Empty file $file"}
}
$dest="$PWD/generated/wave.zip"
$tmp="$PWD/generated/wave-$([guid]::NewGuid()).zip"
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
