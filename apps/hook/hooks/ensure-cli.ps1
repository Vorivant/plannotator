# Plannotator plugin, SessionStart (startup), Windows: makes the plugin self-contained.
#
# The plugin's hooks and mod run the `plannotator` program. When it is missing,
# this starts the fork's installer in binary-only mode (-Minimal) in a hidden
# background PowerShell and tells the person, so installing the plugin is the
# whole setup. It does nothing when the program is already there, so an existing
# full install is never touched. PLANNOTATOR_AUTO_INSTALL=0 turns it off.
#
# Prints at most one JSON line ({"systemMessage": ...}) and always exits 0.

$installerUrl = 'https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.ps1'

function Say([string]$Text) {
    [Console]::Out.Write((ConvertTo-Json -Compress @{ systemMessage = $Text }) + [char]10)
    exit 0
}

try {
    if ($env:PLANNOTATOR_AUTO_INSTALL -eq '0') { exit 0 }
    if (Get-Command plannotator -ErrorAction SilentlyContinue) { exit 0 }

    $exe = Join-Path $env:LOCALAPPDATA 'plannotator\plannotator.exe'
    if (Test-Path -LiteralPath $exe) {
        Say "Plannotator's program is installed, but this Claude Code window started before it was on PATH. Restart Claude Code to turn on plan review."
    }

    $data = if ($env:CLAUDE_PLUGIN_DATA) { $env:CLAUDE_PLUGIN_DATA } else { Join-Path $env:TEMP 'plannotator-plugin' }
    New-Item -ItemType Directory -Force -Path $data | Out-Null
    $log = Join-Path $data 'install.log'
    $lock = Join-Path $data 'install.lock'

    # One install at a time: a lock younger than 15 minutes means one is running
    # (or failed recently; it is retried once the lock is that old).
    if ((Test-Path -LiteralPath $lock) -and ((Get-Item -LiteralPath $lock).LastWriteTime -gt (Get-Date).AddMinutes(-15))) {
        Say "Plannotator is still installing its program in the background (log: $log). Restart Claude Code once it finishes."
    }
    Remove-Item -LiteralPath $lock -Recurse -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Path $lock | Out-Null

    # The installer takes its switches only as a script block (irm | iex passes none).
    $quotedLog = $log.Replace("'", "''")
    $script = "& ([scriptblock]::Create((Invoke-RestMethod '$installerUrl'))) -Minimal -NonInteractive *> '$quotedLog'"
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
    $shell = (Get-Process -Id $PID).Path
    Start-Process -FilePath $shell -WindowStyle Hidden -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $encoded) | Out-Null

    Say "Plannotator is installing its program in the background (about 250 MB, log: $log). When it finishes, restart Claude Code to turn on plan review."
} catch {
    Say "Plannotator could not start installing its program ($($_.Exception.Message)). Install it with: irm $installerUrl | iex"
}
