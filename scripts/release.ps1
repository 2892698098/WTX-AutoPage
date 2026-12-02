<#
.SYNOPSIS
    InspectStudio (WTX-AutoPage) 本机一键发版脚本：
    同步版本号 -> JS 语法校验 -> dotnet publish (win-x64) -> 同步本机安装目录并运行 --doctor -> Inno Setup 打包 -> SHA-256 latest.json -> 一键推送 GitHub Releases
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Version,

    [string]$Notes = "功能优化与体验升级",
    [string]$Repo = "2892698098/WTX-AutoPage",
    [switch]$SkipLocalSync,
    [switch]$Publish
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

$CleanVer = $Version.TrimStart('v', 'V')
$Tag = "v$CleanVer"
$NumParts = ($CleanVer -split '-')[0] -split '\.'
$Major = if ($NumParts.Count -ge 1) { [int]$NumParts[0] } else { 1 }
$Minor = if ($NumParts.Count -ge 2) { [int]$NumParts[1] } else { 0 }
$Patch = if ($NumParts.Count -ge 3) { [int]$NumParts[2] } else { 0 }
$WinVer = "$Major.$Minor.$Patch.0"

Write-Host "==> [1/6] 同步版本号至 $CleanVer ..." -ForegroundColor Cyan

$csprojPath = Join-Path $RootDir "src\InspectStudio\InspectStudio.csproj"
$csprojTxt = Get-Content $csprojPath -Raw -Encoding UTF8
$csprojTxt = [regex]::Replace($csprojTxt, '<Version>[^<]+</Version>', "<Version>$CleanVer</Version>")
$csprojTxt = [regex]::Replace($csprojTxt, '<AssemblyVersion>[^<]+</AssemblyVersion>', "<AssemblyVersion>$WinVer</AssemblyVersion>")
$csprojTxt = [regex]::Replace($csprojTxt, '<FileVersion>[^<]+</FileVersion>', "<FileVersion>$WinVer</FileVersion>")
[System.IO.File]::WriteAllText($csprojPath, $csprojTxt, [System.Text.UTF8Encoding]::new($false))

$issPath = Join-Path $RootDir "installer\setup.iss"
$issTxt = Get-Content $issPath -Raw -Encoding UTF8
$issTxt = [regex]::Replace($issTxt, '#define AppVersion ".*"', "#define AppVersion `"$CleanVer`"")
[System.IO.File]::WriteAllText($issPath, $issTxt, [System.Text.UTF8Encoding]::new($false))

$batPath = Join-Path $RootDir "build-installer.bat"
$batTxt = Get-Content $batPath -Raw -Encoding UTF8
$batTxt = [regex]::Replace($batTxt, 'InspectStudio-Setup-[0-9A-Za-z.\-]+', "InspectStudio-Setup-$CleanVer")
[System.IO.File]::WriteAllText($batPath, $batTxt, [System.Text.UTF8Encoding]::new($false))

Write-Host "==> [2/6] 校验前端 studio.js 语法..." -ForegroundColor Cyan
if (Get-Command node -ErrorAction SilentlyContinue) {
    @'
const fs = require("fs");
const vm = require("vm");
new vm.Script(fs.readFileSync("src/InspectStudio/wwwroot/studio.js", "utf8"), { filename: "studio.js" });
console.log("studio.js syntax OK");
'@ | node
    if ($LASTEXITCODE -ne 0) { throw "studio.js 语法校验失败" }
}

Write-Host "==> [3/6] 编译发布 win-x64 自包含 Release ..." -ForegroundColor Cyan
$procs = Get-Process -Name "InspectStudio" -ErrorAction SilentlyContinue
if ($procs) {
    $procs | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}

dotnet publish src\InspectStudio\InspectStudio.csproj -c Release -r win-x64 --self-contained true -o publish\win-x64 -p:DebugType=None -v minimal
if ($LASTEXITCODE -ne 0) { throw "dotnet publish 失败 ($LASTEXITCODE)" }

if (-not $SkipLocalSync) {
    Write-Host "==> [4/6] 同步本机安装目录并执行 --doctor 离线自检..." -ForegroundColor Cyan
    $installDir = Join-Path $env:LOCALAPPDATA "Programs\InspectStudio"
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    robocopy "publish\win-x64" "$installDir" /MIR /R:5 /W:1 /NFL /NDL /NP /NJH /NJS | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy 同步失败 ($LASTEXITCODE)" }

    $docLog = Join-Path $env:TEMP "InspectStudio-doctor-$CleanVer.log"
    if (Test-Path $docLog) { Remove-Item $docLog -Force }
    $p = Start-Process -FilePath (Join-Path $installDir "InspectStudio.exe") -ArgumentList @("--doctor", $docLog) -Wait -PassThru -NoNewWindow
    if (Test-Path $docLog) { Get-Content $docLog -Encoding UTF8 }
    if ($p.ExitCode -ne 0) { throw "--doctor 自检失败 ($($p.ExitCode))" }
}

Write-Host "==> [5/6] 打包 Inno Setup 安装程序..." -ForegroundColor Cyan
$iscc = @(
    "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
    "C:\Program Files (x86)\Inno Setup 6\ISCC.exe",
    "C:\Program Files\Inno Setup 6\ISCC.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw "未找到 Inno Setup 6 (ISCC.exe)" }

$tmpOut = Join-Path $env:TEMP "InspectStudio-setup-out"
if (Test-Path $tmpOut) { Remove-Item $tmpOut -Recurse -Force }
New-Item -ItemType Directory -Force -Path $tmpOut | Out-Null

& $iscc /Q "/DAppVersion=$CleanVer" "/O$tmpOut" "/FInspectStudio-Setup-$CleanVer" $issPath
if ($LASTEXITCODE -ne 0) { throw "Inno Setup 打包失败 ($LASTEXITCODE)" }

$releaseDir = Join-Path $RootDir "release"
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
Get-ChildItem $releaseDir -Filter "InspectStudio-Setup-*.exe" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
$setupFile = Join-Path $releaseDir "InspectStudio-Setup-$CleanVer.exe"
Move-Item -Force (Join-Path $tmpOut "InspectStudio-Setup-$CleanVer.exe") $setupFile

Write-Host "==> [6/6] 计算 SHA-256 并生成无 BOM latest.json ..." -ForegroundColor Cyan
$sha256 = (Get-FileHash -Path $setupFile -Algorithm SHA256).Hash.ToLowerInvariant()
$manifest = [ordered]@{
    version = $CleanVer
    notes   = $Notes
    url     = "https://github.com/$Repo/releases/download/$Tag/InspectStudio-Setup-$CleanVer.exe"
    sha256  = $sha256
}
$manifestPath = Join-Path $releaseDir "latest.json"
$manifestJson = $manifest | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($manifestPath, $manifestJson, [System.Text.UTF8Encoding]::new($false))

$fi = Get-Item $setupFile
Write-Host ""
Write-Host "打包完成！产物位于 $releaseDir" -ForegroundColor Green
Write-Host ("  安装包  : {0} ({1:N2} MB)" -f $setupFile, ($fi.Length / 1MB))
Write-Host "  更新清单: $manifestPath"
Write-Host "  SHA-256 : $sha256"

if ($Publish) {
    Write-Host ""
    Write-Host "==> 正在通过 GitHub CLI 发布到 $Repo ($Tag) ..." -ForegroundColor Cyan
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
        throw "未检测到 GitHub CLI (gh)，请先安装并执行 gh auth login"
    }
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    gh auth status 2>&1 | Out-Null
    $authOk = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prevEap
    if (-not $authOk) {
        throw "GitHub CLI 尚未登录，请先运行: gh auth login"
    }

    $ErrorActionPreference = "Continue"
    gh release view $Tag --repo $Repo 2>&1 | Out-Null
    $releaseExists = ($LASTEXITCODE -eq 0)
    $ErrorActionPreference = $prevEap

    if ($releaseExists) {
        Write-Host "Release $Tag 已存在，正在覆盖上传新产物并更新说明..." -ForegroundColor Yellow
        & gh release upload $Tag $setupFile $manifestPath --repo $Repo --clobber
        & gh release edit $Tag --repo $Repo --title "InspectStudio $Tag" --notes $Notes
    } else {
        $preFlag = if ($CleanVer -match '-') { @("--prerelease") } else { @() }
        & gh release create $Tag $setupFile $manifestPath `
            --repo $Repo `
            --title "InspectStudio $Tag" `
            --notes $Notes `
            @preFlag
    }
    if ($LASTEXITCODE -ne 0) { throw "发布到 GitHub Releases 失败" }
    Write-Host "发布成功: https://github.com/$Repo/releases/tag/$Tag" -ForegroundColor Green
}
