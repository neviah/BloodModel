param([int]$id)
Add-Type -AssemblyName System.Drawing
$name='npc{0:D2}' -f $id
$page=[Drawing.Bitmap]::new(850,760)
$g=[Drawing.Graphics]::FromImage($page)
$i=0
foreach($ext in '.png','.clay.png','.cel.png','-sculpt.png'){
 $s=[Drawing.Bitmap]::new("$PWD/generated/$name$ext")
 $g.DrawImage($s,0,190*$i,850,190)
 $s.Dispose()
 $i++
}
$g.Dispose()
$page.Save("$PWD/generated/$name.check.png",[Drawing.Imaging.ImageFormat]::Png)
$page.Dispose()
