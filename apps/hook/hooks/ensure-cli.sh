#!/bin/sh
# Plannotator plugin, SessionStart (startup): makes the plugin self-contained.
#
# The plugin's hooks and mod run the `plannotator` program. When it is missing,
# this starts the fork's installer in binary-only mode (--minimal) in the
# background and tells the person, so installing the plugin is the whole setup.
# It does nothing when the program is already there, so an existing full
# install is never touched. PLANNOTATOR_AUTO_INSTALL=0 turns it off.
#
# Prints at most one JSON line ({"systemMessage": ...}) and always exits 0.

INSTALLER_URL="https://raw.githubusercontent.com/Vorivant/plannotator/main/scripts/install.sh"

[ "${PLANNOTATOR_AUTO_INSTALL:-1}" = "0" ] && exit 0

case "$(uname -s 2>/dev/null)" in
  MINGW* | MSYS* | CYGWIN*)
    # Git Bash on Windows: the Windows program and installer are PowerShell's.
    ps1="$(dirname "$0")/ensure-cli.ps1"
    command -v cygpath >/dev/null 2>&1 && ps1="$(cygpath -w "$ps1")"
    exec powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$ps1"
    ;;
esac

say() {
  # JSON-escape backslashes and double quotes; the text has no control characters.
  printf '{"systemMessage":"%s"}\n' "$(printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
  exit 0
}

command -v plannotator >/dev/null 2>&1 && exit 0

bin="$HOME/.local/bin/plannotator"
if [ -x "$bin" ]; then
  say "Plannotator: the program is installed at $bin, but that folder is not on PATH, so plan review can't start. Add \$HOME/.local/bin to PATH, then restart Claude Code."
fi

data="${CLAUDE_PLUGIN_DATA:-${TMPDIR:-/tmp}/plannotator-plugin}"
mkdir -p "$data" 2>/dev/null || exit 0
log="$data/install.log"
lock="$data/install.lock"

# One install at a time: a lock younger than 15 minutes means one is running
# (or failed recently; it is retried once the lock is that old).
if [ -d "$lock" ] && [ -z "$(find "$lock" -maxdepth 0 -mmin +15 2>/dev/null)" ]; then
  say "Plannotator is still installing its program in the background (log: $log). Plan review starts working when it finishes."
fi
rm -rf "$lock" 2>/dev/null
mkdir "$lock" 2>/dev/null || exit 0

if ! command -v curl >/dev/null 2>&1 || ! command -v bash >/dev/null 2>&1; then
  say "Plannotator needs its program, and installing it needs curl and bash. Install it with: curl -fsSL $INSTALLER_URL | bash"
fi

# Downloaded to a file first: piped into bash, the installer's early exit in
# binary-only mode leaves curl failing to write the rest.
nohup sh -c 'curl -fsSL "$1" -o "$2/install.sh" && bash "$2/install.sh" --minimal --non-interactive' \
  plannotator-install "$INSTALLER_URL" "$lock" > "$log" 2>&1 < /dev/null &

say "Plannotator is installing its program in the background (about 250 MB, log: $log). Plan review starts working when it finishes; if it doesn't, restart Claude Code."
