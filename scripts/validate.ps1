# Windows wrapper for the cross-platform validator (bin/validate.mjs). Requires Node.js 22+.
# Usage: powershell -File scripts\validate.ps1   (from anywhere)

& node "$PSScriptRoot\..\bin\validate.mjs"
exit $LASTEXITCODE
