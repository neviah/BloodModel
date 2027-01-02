Add-Type -AssemblyName System.Drawing
$src=[Drawing.Bitmap]::new("$PWD/references/cast3.png")
$i=0
foreach($bounds in @(@(0,306,597,935,1230,1536),@(0,280,597,933,1240,1536))){
  for($j=0;$j -lt 5;$j++){
    $x=$bounds[$j]
    $w=$bounds[$j+1]-$x
    $y=512*[math]::Floor($i/5)
    $i++
    $n='round{0:D2}' -f $i
    $img=[Drawing.Bitmap]::new(440,560)
    $g=[Drawing.Graphics]::FromImage($img)
    $g.Clear([Drawing.Color]::White)
    $g.DrawImage($src,[Drawing.Rectangle]::new([int](220-$w/2),24,$w,512),$x,$y,$w,512,[Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $img.Save("$PWD/references/$n.png",[Drawing.Imaging.ImageFormat]::Png)
    $img.Dispose()
  }
}
$src.Dispose()
