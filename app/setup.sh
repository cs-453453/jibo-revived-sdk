#!/bin/bash
set -euo pipefail
directory=$(cd -- "$(dirname -- "$0")" && pwd)
if ! command -v node >/dev/null; then
  for bin in /opt/homebrew/bin /usr/local/bin; do
    if [[ -x "$bin/node" ]]; then export PATH="$bin:$PATH"; break; fi
  done
fi
exec node "$directory/scripts/install-sdk.cjs" "$@"
