# Windows wrapper for the cross-platform installer (bin/install.mjs). Requires Node.js 22+.
# Usage: powershell -File scripts\install.ps1 (-Target C:\path\to\project | -Global) [-Tools <ids>] [-SkillsDir <folder>] [-RulesFile <file>] [-ListTools] [-SkipExternal] [-Check] [-Uninstall]
# Omit -Tools to auto-detect; -ListTools shows the ids; 'any' covers an agent that is not listed.

param(
    [string]$Target,
    [switch]$Global,
    [string[]]$Tools,
    [string[]]$SkillsDir,
    [string[]]$RulesFile,
    [switch]$ListTools,
    [switch]$SkipExternal,
    [switch]$Check,
    [switch]$Uninstall
)

$nodeArgs = @("$PSScriptRoot\..\bin\install.mjs")
if ($Global) { $nodeArgs += "--global" }
if ($Target) { $nodeArgs += @("--target", $Target) }
if ($Tools) { $nodeArgs += @("--tools", ($Tools -join ",")) }
if ($SkillsDir) { $nodeArgs += @("--skills-dir", ($SkillsDir -join ",")) }
if ($RulesFile) { $nodeArgs += @("--rules-file", ($RulesFile -join ",")) }
if ($ListTools) { $nodeArgs += "--list-tools" }
if ($SkipExternal) { $nodeArgs += "--skip-external" }
if ($Check) { $nodeArgs += "--check" }
if ($Uninstall) { $nodeArgs += "--uninstall" }
& node @nodeArgs
exit $LASTEXITCODE
