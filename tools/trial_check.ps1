param([int]$id)
Add-Type -AssemblyName System.Drawing
$n="trial{0:D2}" -f $id
$page=[Drawing.Bitmap]::new(1120,850)
$g=[Drawing.Graphics]::FromImage($page)
$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
function Draw-Trial($f,$x,$y,$w,$h){
 $s=[Drawing.Bitmap]::new("$PWD/$f")
 $g.DrawImage($s,$x,$y,$w,$h)
 $s.Dispose()
}
Draw-Trial "references/$n.png" 0 0 220 280
Draw-Trial "generated/$n.mask.png" 220 0 220 280
Draw-Trial "generated/$n-auto.proof.png" 440 0 680 238
Draw-Trial "generated/$n.proof.png" 0 280 720 252
Draw-Trial "generated/$n.clay.png" 720 280 400 135
Draw-Trial "generated/$n.cel.png" 720 415 400 100
Draw-Trial "generated/$n-motion.game.play.png" 0 532 800 224
Draw-Trial "generated/$n-sculpt.png" 800 540 320 108
Draw-Trial "generated/$n-first.png" 800 648 320 108
$g.Dispose()
$page.Save("$PWD/generated/$n.check.png",[Drawing.Imaging.ImageFormat]::Png)
$page.Dispose()
