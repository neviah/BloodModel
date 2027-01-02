Add-Type -AssemblyName System.Drawing
$scores=Get-Content generated/cast-scores.json -Raw | ConvertFrom-Json
$page=[Drawing.Bitmap]::new(1500,996)
$g=[Drawing.Graphics]::FromImage($page)
$g.Clear([Drawing.Color]::FromArgb(22,32,39))
$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.TextRenderingHint=[Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$font=[Drawing.Font]::new("Segoe UI",15,[Drawing.FontStyle]::Bold)
$small=[Drawing.Font]::new("Segoe UI",11)
$brush=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(140,232,201))
for($i=0;$i -lt 10;$i++){
  $n='npc{0:D2}' -f ($i+1)
  $x=12+($i%5)*298
  $y=12+492*[math]::Floor($i/5)
  $s=[Drawing.Bitmap]::new("$PWD/generated/$n.proof.png")
  $g.DrawImage($s,[Drawing.Rectangle]::new($x,$y,284,398),0,0,400,560,[Drawing.GraphicsUnit]::Pixel)
  $s.Dispose()
  $d=$scores[$i]
  $g.DrawString($d[0],$font,[Drawing.Brushes]::White,$x+4,$y+409)
  $score=($d[2]|Measure-Object -Sum).Sum
  $g.DrawString("$score/100",$font,$brush,$x+198,$y+409)
  $g.DrawString("Automatic draft   "+$d[1]+"/100",$small,[Drawing.Brushes]::LightGray,$x+6,$y+442)
}
$g.Dispose()
$page.Save("$PWD/generated/kaeron.png",[Drawing.Imaging.ImageFormat]::Png)
$page.Dispose()
