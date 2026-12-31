# Dot-sourced by bloodmodel.ps1 in a child PowerShell process.
function Get-VerifiedArchive([string] $Url, [string] $File, [string] $Digest) {
    if (!(Test-Path -LiteralPath $File)) {
        & curl.exe -q -fsSL --retry 2 --output $File $Url
        if ($LASTEXITCODE) { throw "Download failed for $Url" }
    }
    if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -ne $Digest) {
        throw "Archive checksum failed. Remove $File and retry."
    }
}

function Install-LocalCompilers {
    New-Item -ItemType Directory -Path '.tools\blood','.tools\llvm' -Force | Out-Null
    if (!(Test-Path -LiteralPath '.tools\blood\bin\blood.exe')) {
        Get-VerifiedArchive 'https://github.com/anomalyco/blood/releases/download/v0.0.28/blood-0.0.28-windows-x86_64.zip' '.tools\blood.zip' '096ab95093b94792736121437f43f5eed7a240d14030196c126db79dd1f6aa0b'
        & tar.exe -xf .tools\blood.zip -C .tools\blood
        if ($LASTEXITCODE) { throw 'Could not unpack Blood' }
    }
    if (!(Test-Path -LiteralPath '.tools\llvm\bin\lld-link.exe')) {
        $label = 'llvm-mingw-20261215-ucrt-x86_64'
        Get-VerifiedArchive "https://github.com/mstorsjo/llvm-mingw/releases/download/20261215/$label.zip" '.tools\llvm.zip' '3a8a99a53ba23f48e8f9c41214e3170a97aeb1b0b7d9dd2eb4e2c514669a2797'
        $files = 'clang-23.exe','ld.lld.exe','libLLVM-23.dll','libclang-cpp.dll','libunwind.dll','libwinpthread-1.dll','libc++.dll' |
            ForEach-Object { "$label/bin/$_" }
        & tar.exe -xf .tools\llvm.zip -C .tools\llvm --strip-components 1 "$label/LICENSE.TXT" @files
        if ($LASTEXITCODE) { throw 'Could not unpack Clang and LLD' }
        Move-Item -LiteralPath '.tools\llvm\bin\clang-23.exe' -Destination '.tools\llvm\bin\clang.exe' -Force
        Move-Item -LiteralPath '.tools\llvm\bin\ld.lld.exe' -Destination '.tools\llvm\bin\lld-link.exe' -Force
    }
}

function Install-LiveCompiler {
    $label='wasi-sdk-35.0-x86_64-windows'
    New-Item -ItemType Directory -Force -Path .tools\wasi | Out-Null
    Get-VerifiedArchive "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/$label.tar.gz" '.tools\wasi-sdk.tar.gz' '1b7b1a913800d15a033e70ec0d2ea5809023e683e08d0d57fd88c752545935ab'
    & tar.exe -xf .tools/wasi-sdk.tar.gz --strip-components 1 -C .tools/wasi "$label/bin/clang.exe" "$label/bin/wasm-ld.exe" "$label/bin/libxml2.dll"
    if ($LASTEXITCODE) { throw 'WASI SDK extraction failed' }
}

function Enable-LocalCompilers {
    $env:PATH = "$root\.tools\blood\bin;$root\.tools\llvm\bin;$env:PATH"
    $env:BLOOD_CC = "$root\.tools\llvm\bin\clang.exe"
    if (!(Test-Path -LiteralPath $env:BLOOD_CC) -or !(Test-Path -LiteralPath '.tools\blood\bin\blood.exe')) {
        throw 'To compile designs, run .\bloodmodel.cmd -Setup once. The included executable also works without the compiler.'
    }
    $pf = [Environment]::GetFolderPath('ProgramFilesX86')
    $vs = @("$pf\Microsoft Visual Studio\*\*\VC\Tools\MSVC\*\lib\x64", "$env:ProgramFiles\Microsoft Visual Studio\*\*\VC\Tools\MSVC\*\lib\x64")
    $crt = Get-ChildItem -Path $vs -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path "$($_.FullName)\msvcrt.lib" } |
        Sort-Object FullName -Descending | Select-Object -First 1
    $sdk = Get-ChildItem -Path "$pf\Windows Kits\10\Lib\*" -Directory -ErrorAction SilentlyContinue |
        Where-Object { (Test-Path "$($_.FullName)\ucrt\x64\ucrt.lib") -and (Test-Path "$($_.FullName)\um\x64\kernel32.lib") } |
        Sort-Object FullName -Descending | Select-Object -First 1
    if ($crt -and $sdk) {
        $env:LIB = "$($crt.FullName);$($sdk.FullName)\ucrt\x64;$($sdk.FullName)\um\x64;$env:LIB"
    } elseif (!$env:LIB) {
        throw 'Building needs Visual Studio C++ x64 tools and a Windows SDK. If installed in a custom path, use the x64 Native Tools prompt.'
    }
    $cache = "$root\.build"
    if ($env:BLOODMODEL_CACHE_DIR) {
        $cache = [IO.Path]::GetFullPath($env:BLOODMODEL_CACHE_DIR)
        New-Item -ItemType Directory -Force -Path $cache | Out-Null
    } elseif (Test-Path -LiteralPath "$root\.git") {
        throw 'Blood requires its cache outside Git. Set BLOODMODEL_CACHE_DIR to a separate cache folder or use the release ZIP. See README.md.'
    }
    $env:BLOOD_HOME = "$cache\blood"
    $env:BLOOD_CACHE_DIR = "$cache\cache"
    $env:BLOOD_CACHE = $env:BLOOD_CACHE_DIR
    $env:BLOOD_DB = "$cache\db"
    $env:GIT_TERMINAL_PROMPT = '0'
}
