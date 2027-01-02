Add-Type -AssemblyName System.Drawing
$src=[Drawing.Bitmap]::new("$PWD/references/cast.png")
try {
  $i=0
  foreach($cuts in @(@(0,320,596,888,1227,1536),@(0,314,576,865,1261,1536))){
    for($j=0;$j -lt 5;$j++){
      $y=if($i -lt 5){0}else{512}
      $x=$cuts[$j]
      $w=$cuts[$j+1]-$x
      $i++
      $name="npc{0:D2}" -f $i
      $img=[Drawing.Bitmap]::new(440,560)
      $g=[Drawing.Graphics]::FromImage($img)
      $g.Clear([Drawing.Color]::White)
      $g.DrawImage($src,[Drawing.Rectangle]::new(220-[math]::Floor($w/2),24,$w,512),$x,$y,$w,512,[Drawing.GraphicsUnit]::Pixel)
      $g.Dispose()
      $img.Save("$PWD/references/$name.png",[Drawing.Imaging.ImageFormat]::Png)
      $img.Dispose()
    }
  }
}finally{$src.Dispose()}
