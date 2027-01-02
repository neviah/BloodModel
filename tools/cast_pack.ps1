$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$files=@("LICENSE","generated/cast.html","generated/cast-scores.json","generated/kaeron.png","generated/judge.md","references/cast.png","CARTOON.md","tools/cast_inputs.ps1","tools/npc_start.mjs","tools/npc.mjs","tools/model.mjs","tools/cast_proof.mjs","live/core.mjs","bin/bloodmodel.exe")
foreach($id in 1..10){
 $n='npc{0:D2}' -f $id
 $files+=@("references/$n.png","designs/$n.json","designs/$n.mjs")
 foreach($ext in '.glb','-first.glb','-first.png','.proof.png','.clay.png','.cel.png','.png','.plan.json','.match.json','-first.match.json'){
   $files+="generated/$n$ext"
 }
}
$zip=[IO.Compression.ZipFile]::Open("$PWD/generated/Kaeron-NPCs.zip",'Create')
try{
 foreach($file in $files){
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$PWD/$file",$file)
 }
}finally{$zip.Dispose()}
$verify=[IO.Compression.ZipFile]::OpenRead("$PWD/generated/Kaeron-NPCs.zip")
try{
 if($verify.Entries.Count -ne $files.Count){throw "Missing entries"}
 foreach($e in $verify.Entries){if(!$e.Length){throw $e.FullName}}
 $verify.Entries.Count
}finally{$verify.Dispose()}
