param([int]$i)
Add-Type -AssemblyName System.Drawing
$n='round{0:D2}' -f $i
$img=[Drawing.Bitmap]::new(1120,700)
$g=[Drawing.Graphics]::FromImage($img)
$g.Clear([Drawing.Color]::White)
function Draw-Sample($f,$x,$y,$w,$h){
 if(Test-Path $f){
 $src=[Drawing.Bitmap]::new("$PWD/$f")
 $g.DrawImage($src,[int]$x,[int]$y,[int]$w,[int]$h)
 $src.Dispose()
 }
}
Draw-Sample "references/$n.png" 0 0 240 306
Draw-Sample "generated/$n.proof.png" 240 0 880 308
Draw-Sample "generated/$n.clay.png" 0 310 540 182
Draw-Sample "generated/$n.cel.png" 540 310 540 182
Draw-Sample "generated/$n-motion.game.play.png" 0 495 700 196
Draw-Sample "generated/$n-before.proof.png" 700 495 420 147
$g.Dispose()
$img.Save("$PWD/generated/$n.check.png",[Drawing.Imaging.ImageFormat]::Png)
$img.Dispose()
