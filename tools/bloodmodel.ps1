param(
    [Parameter(Position=0)][string] $Image,
    [Parameter(Position=1)][ValidatePattern('^[a-zA-Z][a-zA-Z0-9_-]*$')][string] $Design = 'auto',
    [string] $Recipe,
    [string] $Rig,
    [switch] $AutoRig,
    [switch] $Assembly,
    [switch] $Sculpt,
    [switch] $Facial,
    [switch] $Plan,
    [ValidateSet('figure','object','creature','npc')][string] $Infer,
    [switch] $Complete,
    [switch] $Review,
    [switch] $Profile,
    [switch] $Batch,
    [string] $Terrain,
    [switch] $Pbr,
    [switch] $Game,
    [ValidateRange(4,10000000)][int] $Lod,
    [switch] $Detail,
    [switch] $Refine,
    [string] $Speech,
    [switch] $Engines,
    [switch] $BuildNative,
    [switch] $Live,
    [switch] $Studio,
    [switch] $BuildLive,
    [switch] $SetupLive,
    [string] $Name,
    [switch] $Study,
    [switch] $SetupPose,
    [switch] $Pose,
    [switch] $Texture,
    [string] $Side,
    [string] $Back,
    [string] $SideMask,
    [string] $BackMask,
    [switch] $Measure,
    [switch] $Fit,
    [string] $Mask,
    [switch] $Setup,
    [switch] $Build,
    [switch] $Test
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ($Facial) { $Sculpt=$true; $Review=$true }
if ($Plan) {
    if ($Recipe -or $Design -ne 'auto' -or $Sculpt -or $Assembly -or $Review) {throw 'Plan uses just an image and optional mask.'}
    $Study=$true
}
if ($Assembly) {
    if($AutoRig -or $Rig){throw 'Choose just one skeleton source.'}
    $Rig='assembly'
}
if ($Infer) {
    if ($Recipe -or $Design -ne 'auto' -or $Study -or $Pose) {throw 'Use -Infer with the image, without a separate design, recipe or study.'}
    $Design=$Infer
    if ($Infer -ne 'npc') {$Texture=$true}
}
if ($Complete -and ($Design -ne 'figure' -or $Recipe)) {throw '-Complete requires -Infer figure.'}
if ($Terrain -and !$AutoRig -and !$Rig) {throw 'Supply -AutoRig or -Rig for terrain.'}
if ($Profile -and !$Recipe) {throw 'Use -Profile on a left-facing recipe. -Infer creature sets it automatically.'}
if (($Design -eq 'creature' -or $Profile) -and ($Side -or $Back -or $Detail -or $Speech)){throw 'Use one left-facing image for a profile.'}
if ($Game -and $Lod) {throw 'Choose -Game for three models or -Lod for one target.'}
if (($Game -or $Pbr -or $Lod) -and ($Study -or $Pose -or (!$Recipe -and $Design -eq 'auto'))) {throw 'Use mesh options on a recipe, an inferred model or a compiled design.'}
if ($AutoRig -and $Rig) {throw 'Use either -AutoRig or -Rig.'}
if ($AutoRig) { $Rig='auto' }
if ($Speech) { $Detail=$true }
if (($Detail -or $Engines) -and !$Rig) {throw 'Use -Rig or -AutoRig to supply a skeleton.'}
if ($Refine -and $Measure) { throw '-Refine includes fitting. Use -Measure separately.' }
if ($Refine) { $Fit=$true }
$advanced = $Side -or $Back -or $Texture -or $Refine
if ($Studio -and (!$Image -or $Study -or $Pose)) { throw 'Use -Studio with a GLB export.' }
if ($Live -and (!$Image -or $Study -or $Pose)) { throw 'Use -Live with a model export.' }
if ($Live -and !(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 to package a live viewer.' }
if (!$Image -and !$Setup -and !$Build -and !$Test -and !$SetupPose -and !$BuildLive -and !$SetupLive -and !$BuildNative) {
    Write-Host 'Drop a PNG, JPEG or WebP on bloodmodel.cmd, or run'
    Write-Host '  .\bloodmodel.cmd references\lumi.png'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Infer figure -Complete -AutoRig -Terrain designs\trail.json -Batch -Game -Live'
    Write-Host '  .\bloodmodel.cmd creature.png -Infer creature -AutoRig -Fit -Live'
    Write-Host '  .\bloodmodel.cmd references\lumi.png lumi'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Infer figure -Fit -AutoRig -Game -Pbr -Live -Name sketch'
    Write-Host '  .\bloodmodel.cmd references\sprig.png -Recipe designs\sprig.json'
    Write-Host '  .\bloodmodel.cmd references\sprig.png -Study'
    Write-Host '  .\bloodmodel.cmd references\sprig.png -Recipe designs\sprig.json -Fit'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Fit -Texture'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -Rig designs\lumi.rig.json -Live -Name dance'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Recipe designs\lumi-studio.json -AutoRig -Detail -Refine -Engines -Live -Name auto'
    Write-Host '  .\bloodmodel.cmd -BuildNative   (compile Blood DLL for engine adapters)'
    Write-Host '  .\bloodmodel.cmd -SetupPose   (optional, requires Node.js 24)'
    Write-Host '  .\bloodmodel.cmd references\lumi.png -Pose'
    Write-Host '  .\bloodmodel.cmd -Setup     (first source build)'
    Write-Host '  .\bloodmodel.cmd -Test      (check sources and run tests)'
    exit 0
}
if ($Image) {
    $file = Get-Item -LiteralPath $Image
    if ($file.PSIsContainer) { throw 'Expected a picture, received a directory.' }
    if ([int]$Study.IsPresent + [int]$Measure.IsPresent + [int]$Fit.IsPresent -gt 1) { throw 'Choose one of -Study, -Measure or -Fit.' }
    if (($Study -or $Pose) -and $advanced) { throw 'Run -Study or -Pose separately from the multi-view build.' }
    if ($Pose -and ($Recipe -or $Study -or $Mask -or $Fit -or $Measure -or $Design -ne 'auto')) { throw 'Use -Pose with the picture and optional -Name only.' }
    if (($SideMask -and !$Side) -or ($BackMask -and !$Back)) { throw 'Each mask needs its corresponding view.' }
    if ($advanced -and !$Recipe -and $Design -eq 'auto') { throw 'Choose a recipe or compiled design for multi-view fitting and texture baking.' }
    $options = @()
    $inputs = @($file.FullName)
    if ($advanced -and !$Measure -and !$Fit) { $Measure = $true }
    if ($Plan) {$options += 'plan'} elseif ($Study) { $options += 'study' }
    if ($Measure) { $options += 'measure' }
    if ($Fit) { $options += 'fit' }
    if ($Mask) {
        if (!$options.Count) { throw 'Use -Mask with -Study, -Measure or -Fit.' }
        $matte = Get-Item -LiteralPath $Mask
        if ($matte.PSIsContainer) { throw 'Expected a mask image.' }
        $options += $matte.FullName
        $inputs += $matte.FullName
    } elseif ($advanced) { $options += '-' }
    if ($advanced) {
        foreach ($arg in @($Side,$Back,'textureFlag',$SideMask,$BackMask)) {
            if ($arg -eq 'textureFlag') {
                $options += $(if ($Texture) { 'on' } else { 'off' })
            } elseif ($arg) {
                $view = Get-Item -LiteralPath $arg
                if ($view.PSIsContainer) { throw 'Expected an image file for each camera and mask.' }
                $options += $view.FullName
                $inputs += $view.FullName
            } else { $options += '-' }
        }
    }
    $named = $Name
    if ($Recipe) {
        $spec = Get-Item -LiteralPath $Recipe
        if ($spec.Extension -cne '.json' -or $spec.PSIsContainer) { throw 'Expected a .json recipe.' }
        if (!$Name) { $Name = "$($file.BaseName)-$($spec.BaseName)" }
        $model = $spec.FullName
        $inputs += $model
    } else {
        if (!$Name) { $Name = "$($file.BaseName)-$Design" }
        $model = $Design
    }
    if ($Lod) { $options += '--lod',"$Lod" }
    if ($Sculpt) {$options += '--sculpt'}
    if ($Facial) {$options += '--facial'}
    if ($Review) {$options += '--review'}
    if ($Complete) {$options += '--complete'}
    if ($Profile) {$options += '--profile'}
    if ($Terrain) {
        $route=Get-Item -LiteralPath $Terrain
        $options += '--terrain',$route.FullName
        $inputs += $route.FullName
    }
    if ($Batch) { $options += '--batch' }
    if ($Game) { $options += '--game' }
    if ($Pbr) { $options += '--pbr' }
    if ($Refine) { $options += '--refine' }
    if ($Detail) { $options += '--detail' }
    if ($Speech) {
        $cues=Get-Item -LiteralPath $Speech
        $options += '--speech',$cues.FullName
        $inputs += $cues.FullName
    }
    if ($Rig) {
        if ($Study -or $Pose -or $model -eq 'auto') { throw 'Use -Rig with a separate-part recipe or compiled design.' }
        if ($Rig -in 'auto','assembly','npc') {
            $options += '--rig',$Rig
        } else {
        $binding = Get-Item -LiteralPath $Rig
        if ($binding.PSIsContainer -or $binding.Extension -ne '.json') { throw 'Expected a .json rig.' }
        $options += '--rig',$binding.FullName
        $inputs += $binding.FullName
        }
        if (!$named) { $Name += '-rigged' }
    }
    if (!$named -and ($Study -or $Pose)) { $Name = $file.BaseName }
    if (!$named -and $Fit) { $Name += '-fit' }
    if (!$named -and ($Side -or $Back)) { $Name += '-views' }
    if (!$named -and $Texture) { $Name += '-baked' }
    if (!$named -and $Complete) { $Name += '-complete' }
    if (!$named -and $Sculpt) { $Name += '-sculpt' }
    if (!$named -and $Facial) { $Name += '-facial' }
    if (!$named -and $Batch) { $Name += '-batch' }
    if (!$named -and $Terrain) { $Name += '-trail' }
    if (!$named -and $Lod) { $Name += "-$Lod" }
    if (!$named -and $Game) { $Name += '-levels' }
    if (!$named -and $Pbr) { $Name += '-pbr' }
    if ($Name -match '[\\/:*?"<>|]' -or $Name -in '.', '..' -or $Name.Trim() -ne $Name) {
        throw 'Use a simple filename without a directory for -Name.'
    }
}
Set-Location -LiteralPath $root
New-Item -ItemType Directory -Force -Path '.build','bin','generated' | Out-Null
$env:TEMP = "$root\.build"
$env:TMP = $env:TEMP
$env:HOME = $env:TEMP
$env:USERPROFILE = $env:TEMP
$env:LOCALAPPDATA = $env:TEMP
$env:APPDATA = $env:TEMP
$program = "$root\bin\bloodmodel.exe"
if ($SetupPose -or $Pose) {
    if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Use Node.js 24 for the optional anatomical detector.' }
    if ($SetupPose) {
        & node "$PSScriptRoot\pose.mjs" --install
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
    }
}
if ($Setup -or $Build -or $Test) {
    . "$PSScriptRoot\toolchain.ps1"
    if ($Setup) { Install-LocalCompilers }
    Enable-LocalCompilers
    Push-Location -LiteralPath .\project
    try {
        if ($Setup) {
            & blood.exe pkg fetch
            if ($LASTEXITCODE) { throw 'Blood package fetch failed' }
        }
        if ($Test) {
            & blood.exe check
            if ($LASTEXITCODE) { throw 'Blood check failed' }
            & blood.exe test
            if ($LASTEXITCODE) { throw 'Blood test failed' }
        }
        if ($Build -or $Setup) {
            & blood.exe build bloodmodel.main -o $program
            if ($LASTEXITCODE) { throw 'Blood build failed' }
        }
    } finally { Pop-Location }
}
if ($BuildNative) {
    . "$PSScriptRoot\toolchain.ps1"
    Enable-LocalCompilers
    $env:BLOOD_DB="$env:BLOOD_DB-live"
    Push-Location -LiteralPath .\live
    try {
        & blood.exe build --opt 1 --emit cdylib --emit-header "$root\bin\bloodlive.h" -o "$root\bin\bloodlive.dll"
        if ($LASTEXITCODE) { throw 'Blood native library build failed' }
    } finally { Pop-Location }
}
if ($BuildLive -or $SetupLive) {
    . "$PSScriptRoot\toolchain.ps1"
    Enable-LocalCompilers
    if ($SetupLive) { Install-LiveCompiler }
    if ($env:BLOODMODEL_WASM_CC) { $env:BLOOD_CC=$env:BLOODMODEL_WASM_CC }
    else { $env:BLOOD_CC="$root\.tools\wasi\bin\clang.exe" }
    if (!$env:BLOOD_WASM_LD) { $env:BLOOD_WASM_LD="$root\.tools\wasi\bin\wasm-ld.exe" }
    if (!(Test-Path -LiteralPath $env:BLOOD_CC)) { throw 'Run -SetupLive once or set BLOODMODEL_WASM_CC and BLOOD_WASM_LD.' }
    $env:BLOOD_DB="$env:BLOOD_DB-live"
    Push-Location -LiteralPath .\live
    try {
        & blood.exe build --opt 1 --target wasm32-unknown-unknown --emit cdylib -o "$root\bin\bloodlive.wasm"
        if ($LASTEXITCODE) { throw 'Blood WebAssembly build failed' }
    } finally { Pop-Location }
}
if ($Image) {
    if (!(Test-Path -LiteralPath $program)) { throw 'Run .\bloodmodel.cmd -Setup once to compile the generator.' }
    $stem = "generated\$Name"
    foreach ($suffix in '','.side','.back') {
        foreach ($ext in 'png','glb','game.glb','distance.glb','design.json','plan.json','draft.json','anatomy.json','study.json','mask.png','match.json','overlap.png','views.json','atlas.png','studio.png','clay.png','cel.png','face.png','face-clay.png','face.json','pose.json','pose.png','live.html','rig.json','physics.json','refine.json','refine.png') {
            if ("$root\$stem$suffix.$ext" -in $inputs) { throw 'Choose a different -Name to protect the input.' }
        }
    }
    if ($Pose) {
        & node "$PSScriptRoot\pose.mjs" $file.FullName $Name
        exit $LASTEXITCODE
    }
    & $program $file.FullName $model $stem @options
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    if ($Engines) {
        & node "$PSScriptRoot\engine.mjs" "$stem.glb"
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
    }
    if ($Live) {
        $viewerOptions=@()
        if($Game){$viewerOptions+='--levels'}
        & node "$PSScriptRoot\live.mjs" "$stem.glb" @viewerOptions
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
    }
    if ($Studio) {
        $blender=$env:BLOODMODEL_BLENDER
        if (!$blender) {
            $cmd=Get-Command blender.exe -ErrorAction SilentlyContinue
            if ($cmd) {$blender=$cmd.Source}
            else {$blender='C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'}
        }
        if (!(Test-Path -LiteralPath $blender -PathType Leaf)) {throw 'Set BLOODMODEL_BLENDER to blender.exe for the optional Cycles preview.'}
        $env:BLENDER_USER_RESOURCES="$root\.build\blender"
        $env:BLENDER_USER_CONFIG="$root\.build\blender\config"
        $env:BLENDER_USER_SCRIPTS="$root\.build\blender\scripts"
        $env:BLENDER_USER_EXTENSIONS="$root\.build\blender\extensions"
        $env:BLENDER_USER_DATAFILES="$root\.build\blender\data"
        $env:XDG_CACHE_HOME="$root\.build\blender\cache"
        $env:PYTHONPYCACHEPREFIX="$root\.build\blender\pycache"
        $env:CUDA_CACHE_DISABLE='1'
        $env:__GL_SHADER_DISK_CACHE='0'
        & $blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python "$PSScriptRoot\studio.py" -- "$stem.glb" "$stem.studio.png"
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
        Write-Host "$root\$stem.studio.png"
    }
    if ($Plan) { Write-Host "$root\$stem.plan.json" }
    elseif ($Study) { Write-Host "$root\$stem.mask.png" }
    else { Write-Host "$root\$stem.png" }
}

