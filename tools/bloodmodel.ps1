param(
    [Parameter(Position=0)][string] $Image,
    [Parameter(Position=1)][ValidatePattern('^[a-zA-Z][a-zA-Z0-9_-]*$')][string] $Design = 'auto',
    [string] $Recipe,
    [string] $Rig,
    [switch] $AutoRig,
    [switch] $Detail,
    [switch] $Refine,
    [string] $Speech,
    [switch] $Engines,
    [switch] $BuildNative,
    [switch] $Live,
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
if ($AutoRig -and $Rig) {throw 'Use either -AutoRig or -Rig.'}
if ($AutoRig) { $Rig='auto' }
if ($Speech) { $Detail=$true }
if (($Detail -or $Engines) -and !$Rig) {throw 'Use -Rig or -AutoRig to supply a skeleton.'}
if ($Refine -and $Measure) { throw '-Refine includes fitting. Use -Measure separately.' }
if ($Refine) { $Fit=$true }
$advanced = $Side -or $Back -or $Texture -or $Refine
if ($Live -and (!$Image -or !$Rig)) { throw 'Use -Live with an image, a separate-part design and -Rig.' }
if ($Live -and !(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 to package a live viewer.' }
if (!$Image -and !$Setup -and !$Build -and !$Test -and !$SetupPose -and !$BuildLive -and !$SetupLive -and !$BuildNative) {
    Write-Host 'Drop a PNG, JPEG or WebP on bloodmodel.cmd, or run'
    Write-Host '  .\bloodmodel.cmd references\lumi.png'
    Write-Host '  .\bloodmodel.cmd references\lumi.png lumi'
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
    if ($Study) { $options += 'study' }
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
    if ($Refine) { $options += '--refine' }
    if ($Detail) { $options += '--detail' }
    if ($Speech) {
        $cues=Get-Item -LiteralPath $Speech
        $options += '--speech',$cues.FullName
        $inputs += $cues.FullName
    }
    if ($Rig) {
        if ($Study -or $Pose -or $model -eq 'auto') { throw 'Use -Rig with a separate-part recipe or compiled design.' }
        if ($Rig -eq 'auto') {
            $options += '--rig','auto'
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
        foreach ($ext in 'png','glb','study.json','mask.png','match.json','overlap.png','views.json','atlas.png','pose.json','pose.png','live.html','rig.json','physics.json','refine.json','refine.png') {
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
        & node "$PSScriptRoot\live.mjs" "$stem.glb"
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
    }
    if ($Study) { Write-Host "$root\$stem.mask.png" }
    else { Write-Host "$root\$stem.png" }
}
