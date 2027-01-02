Add-Type -AssemblyName System.Drawing
$src=[Drawing.Bitmap]::new("$PWD/references/cast2.png")
try {
  $i=0
  foreach($cuts in @(@(3,307,614,922,1230,1534),@(3,307,614,922,1230,1534))){
    for($j=0;$j -lt 5;$j++){
      $y=if($i -lt 5){3}else{515}
      $x=$cuts[$j]+2
      $w=$cuts[$j+1]-$x-2
      $i++
      $name="trial{0:D2}" -f $i
      $img=[Drawing.Bitmap]::new(440,560)
      $g=[Drawing.Graphics]::FromImage($img)
      $g.Clear([Drawing.Color]::White)
      $g.DrawImage($src,[Drawing.Rectangle]::new(220-[math]::Floor($w/2),27,$w,506),$x,$y,$w,506,[Drawing.GraphicsUnit]::Pixel)
      $g.Dispose()
      $img.Save("$PWD/references/$name.png",[Drawing.Imaging.ImageFormat]::Png)
      $img.Dispose()
    }
  }
}finally{$src.Dispose()}


