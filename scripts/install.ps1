# Windows wrapper for the cross-platform installer (bin/install.mjs). Requires Node.js 18+.
# Usage: powershell -File scripts\install.ps1 (-Target C:\path\to\project | -Global) [-Tools cursor,claude,codex] [-SkipExternal]

param(
    [string]$Target,
    [switch]$Global,
    [string[]]$Tools,
    [switch]$SkipExternal
)

$nodeArgs = @("$PSScriptRoot\..\bin\install.mjs")
if ($Global) { $nodeArgs += "--global" }
if ($Target) { $nodeArgs += @("--target", $Target) }
if ($Tools) { $nodeArgs += @("--tools", ($Tools -join ",")) }
if ($SkipExternal) { $nodeArgs += "--skip-external" }
& node @nodeArgs
exit $LASTEXITCODE
