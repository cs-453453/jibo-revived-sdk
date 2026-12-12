#!/bin/bash
set -euo pipefail
location=$(cd -- "$(dirname -- "$0")" && pwd)
if [[ -d "$location/../Resources/Pulsar.app" ]]; then
  resources=$(cd "$location/../Resources" && pwd)
  editor="$resources/Pulsar.app/Contents/MacOS/Pulsar"
else
  resources="$location"
  editor="$resources/Pulsar/pulsar"
  if [[ -f "$resources/register-linux-shortcut.py" ]] && command -v python3 >/dev/null; then
    python3 "$resources/register-linux-shortcut.py" "$location" || true
  fi
fi

profile=${JIBO_SDK_PROFILE:-"$HOME/.jibo-sdk-pulsar"}
mkdir -p "$profile"
export ATOM_HOME="$profile" PULSAR_HOME="$profile"
if [[ $# -eq 0 ]]; then
  if [[ ! -e "$profile/examples/hello-jibo/index.html" ]]; then
    mkdir -p "$profile/examples/hello-jibo"
    cp "$resources/SDK Setup/example/"* "$profile/examples/hello-jibo/"
  fi
  set -- "$profile/examples/hello-jibo"
fi

if [[ ! -f "$profile/packages/jibo-sdk/package.json" ]]; then
  if [[ $(uname -s) == Darwin ]]; then
    /usr/bin/osascript - "$resources/SDK Setup/Set Up Jibo SDK.command" "$profile" <<'APPLESCRIPT' || true
on run argv
    set choice to button returned of (display dialog "Set up the Jibo SDK using your original SDK archive and Jibo 6.4.0 package folder." with title "Jibo SDK" buttons {"Open Editor", "Set Up"} default button "Set Up")
    if choice is "Set Up" then
        set archive to POSIX path of (choose file with prompt "Select the Jibo SDK 3.9.10 archive")
        set runtimeFolder to POSIX path of (choose folder with prompt "Select the Jibo 6.4.0 package folder")
        tell application "Terminal"
            activate
            do script "/usr/bin/env " & quoted form of ("JIBO_SDK_PROFILE=" & (item 2 of argv)) & " /bin/bash " & quoted form of (item 1 of argv) & " " & quoted form of archive & " " & quoted form of runtimeFolder
        end tell
        return "setup"
    end if
end run
APPLESCRIPT
  else
    printf '%s\n' 'Jibo SDK setup is required. Run "SDK Setup/Set Up Jibo SDK.sh" with the original archive and runtime folder.' >&2
  fi
fi

exec "$editor" "--user-data-dir=$profile/electron" "$@"
