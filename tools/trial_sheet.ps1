$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$scores=Get-Content generated/trial-scores.json -Raw -Encoding UTF8 | ConvertFrom-Json
if($scores.Count -ne 10){throw 'Expected 10 score rows'}

function New-TrialFont($size,$style='Regular'){
  [Drawing.Font]::new('Segoe UI',$size,[Drawing.FontStyle]$style,[Drawing.GraphicsUnit]::Pixel)
}
$title=New-TrialFont 36 Bold
$nameFont=New-TrialFont 23 Bold
$label=New-TrialFont 18
$muted=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#bdd0da'))
$gold=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#ffce83'))
$mint=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#87e8d6'))
$white=[Drawing.Brushes]::White
$format=[Drawing.StringFormat]::new()
$format.FormatFlags=[Drawing.StringFormatFlags]::NoWrap
$format.Trimming=[Drawing.StringTrimming]::EllipsisCharacter
function Draw-TrialFront($file,$x,$y,$width,$height){
  $source=[Drawing.Bitmap]::new("$PWD/generated/$file")
  try {
    $dest=[Drawing.Rectangle]::new($x,$y,$width,$height)
    $g.DrawImage($source,$dest,0,0,($source.Width/4),$source.Height,[Drawing.GraphicsUnit]::Pixel)
  } finally {$source.Dispose()}
}
function Write-TrialSheet($comparison){
  if($comparison){
    $cols=2; $cardWidth=756; $cardHeight=426
    $heading='Three passes'; $file='trial-compare'
    $sub='Old figure generator   /   NPC search   /   Authored model'
  } else {
    $cols=5; $cardWidth=340; $cardHeight=536
    $heading='Final lineup'; $file='trial'
    $sub='Front views from the exported static models'
  }
  $width=32+$cols*$cardWidth
  $page=[Drawing.Bitmap]::new($width,(112+10/$cols*$cardHeight))
  $g=[Drawing.Graphics]::FromImage($page)
  try {
    $g.Clear([Drawing.ColorTranslator]::FromHtml('#101d26'))
    $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.TextRenderingHint=[Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.DrawString('BLOODMODEL   /   NPC TRIALS',$label,$mint,22,14)
    $g.DrawString($heading,$title,$white,20,38)
    $g.DrawString($sub,$label,$muted,335,55)
    $g.DrawString('Visual scores out of 100',$label,$muted,$width-227,55)
    for($i=0;$i -lt 10;$i++){
      $x=24+($i%$cols)*$cardWidth
      $y=100+[math]::Floor($i/$cols)*$cardHeight
      $id='{0:D2}' -f ($i+1)
      $n='trial'+$id
      $d=$scores[$i]
      $score=($d[3]|Measure-Object -Sum).Sum
      $name="$id   "+$d[0]
      if($comparison){
        $g.DrawString($name,$nameFont,$white,$x,$y)
        $keys=@('-first','-auto','')
        $labels=@('Old automatic','NPC automatic','Authored')
        $points=@($d[1],$d[2],$score)
        for($j=0;$j -lt 3;$j++){
          $left=$x+246*$j
          Draw-TrialFront ($n+$keys[$j]+'.png') $left ($y+40) 240 324
          $g.DrawString($labels[$j],$label,$muted,$left,$y+371)
          $brush=if($j -eq 2){$gold}else{$white}
          $g.DrawString([string]$points[$j],$nameFont,$brush,$left+190,$y+367)
        }
      } else {
        Draw-TrialFront "$n.proof.png" $x $y 320 448
        $box=[Drawing.RectangleF]::new($x,($y+452),230,36)
        $g.DrawString($name,$nameFont,$white,$box,$format)
        $g.DrawString("$score/100",$nameFont,$gold,$x+237,$y+452)
        $g.DrawString(("Old automatic {0}    /    NPC {1}" -f $d[1],$d[2]),$label,$muted,$x,$y+486)
      }
    }
    $page.Save("$PWD/generated/$file.png",[Drawing.Imaging.ImageFormat]::Png)
  } finally {$g.Dispose();$page.Dispose()}
}
try {
  Write-TrialSheet $false
  Write-TrialSheet $true
} finally {
  foreach($item in @($title,$nameFont,$label,$muted,$gold,$mint,$format)){$item.Dispose()}
}
