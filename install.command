#!/bin/bash
set -euo pipefail

usage() {
  printf '%s\n' 'Usage: install.command [jibo-sdk-3.9.10.tgz] [Jibo 6.4.0 package directory]' \
    'The second argument is the jibo package folder itself, containing package.json and node_modules.'
}

if [[ "${1:-}" == --help ]]; then usage; exit 0; fi
if [[ $# -gt 2 ]]; then usage >&2; exit 2; fi
if [[ "$(uname -s)" != Darwin ]]; then echo 'This installer supports macOS.' >&2; exit 1; fi

bundle=$(cd -- "$(dirname -- "$0")" && pwd)
archive=${1:-"$HOME/Downloads/jibo-sdk-3.9.10.tgz"}
firmware=${2:-"$HOME/Downloads/JiboOS-10.0.18-master/Skills/jibo-trivia/node_modules/jibo"}
pulsar_home=${PULSAR_HOME:-"$HOME/.pulsar"}
archive_sha=74e899433090fa58d314510fff3e8ec72f341707ea3d30db479dc5a32daa463b
pulsar_app=${PULSAR_APP:-/Applications/Pulsar.app}

if [[ ! -f "$archive" || ! -f "$firmware/package.json" || ! -f "$firmware/node_modules/jibo-loader/package.json" ]]; then
  usage >&2
  exit 1
fi
if [[ "$(shasum -a 256 "$archive" | awk '{print $1}')" != "$archive_sha" ]]; then
  echo 'The SDK archive does not match the supported 3.9.10 build.' >&2
  exit 1
fi

brew=$(command -v brew || true)
for candidate in /opt/homebrew/bin/brew /usr/local/bin/brew; do
  if [[ -z "$brew" && -x "$candidate" ]]; then brew=$candidate; fi
done
if [[ ! -d "$pulsar_app" && -z "${PULSAR_APP:-}" && -d "$HOME/Applications/Pulsar.app" ]]; then
  pulsar_app="$HOME/Applications/Pulsar.app"
fi
if [[ ! -d "$pulsar_app" ]]; then
  if [[ -z "$brew" ]]; then echo 'Install Homebrew first so this installer can install Pulsar.' >&2; exit 1; fi
  "$brew" install --cask --appdir="$(dirname -- "$pulsar_app")" pulsar
fi
if ! command -v npm >/dev/null; then
  if [[ -z "$brew" ]]; then echo 'Node.js with npm is required.' >&2; exit 1; fi
  "$brew" install node
  export PATH="$("$brew" --prefix)/bin:$PATH"
fi

node -e 'const p = require(require("path").resolve(process.argv[1], "package.json")); if (p.name !== "jibo" || p.version !== "6.4.0") { console.error("Expected the Jibo 6.4.0 package directory."); process.exit(1); }' "$firmware"

mkdir -p "$pulsar_home/packages"
stage=$(mktemp -d "$pulsar_home/.jibo-sdk-stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
sdk="$stage/jibo-sdk"
legacy="$stage/legacy"
mkdir -p "$sdk" "$legacy"
tar -xf "$archive" --strip-components=1 -C "$sdk"
if [[ -f "$sdk/npm-shrinkwrap.json" ]]; then mv "$sdk/npm-shrinkwrap.json" "$stage/original-shrinkwrap.json"; fi
cp "$bundle/locks/sdk-package.json" "$sdk/package.json"
cp "$bundle/locks/sdk-package-lock.json" "$sdk/package-lock.json"
cp "$bundle/locks/simulator-package.json" "$legacy/package.json"
cp "$bundle/locks/simulator-package-lock.json" "$legacy/package-lock.json"

npm --prefix "$sdk" ci --ignore-scripts --no-audit --no-fund
npm --prefix "$legacy" ci --ignore-scripts --no-audit --no-fund
npm_config_arch=x64 npm --prefix "$sdk" rebuild electron-prebuilt --foreground-scripts

runtime="$sdk/node_modules/jibo"
mkdir -p "$runtime/node_modules"
rsync -a "$firmware/node_modules/" "$runtime/node_modules/"
node - "$runtime/lib/jibo.js" <<'JS'
const fs = require('fs');
const file = process.argv[2];
const original = fs.readFileSync(file, 'utf8');
const old = 'GLOBAL.JIBO = {}';
if (!original.includes(old)) throw new Error('Unexpected Jibo runtime bundle');
fs.writeFileSync(file, original.replace(old, 'global.JIBO = {}'));
JS

for filename in jibo-anim-db-3.4.0.tgz jibo-flow-core-1.4.0.tgz jibo-keyframes-2.8.0.tgz; do
  url=$(node -p 'require(process.argv[1]).find(x => x.name === process.argv[2]).url' "$bundle/locks/release-assets.json" "$filename")
  digest=$(node -p 'require(process.argv[1]).find(x => x.name === process.argv[2]).digest.slice(7)' "$bundle/locks/release-assets.json" "$filename")
  curl -fLsS "$url" -o "$stage/$filename"
  if [[ "$(shasum -a 256 "$stage/$filename" | awk '{print $1}')" != "$digest" ]]; then
    printf 'Invalid release checksum for %s\n' "$filename" >&2
    exit 1
  fi
  name=${filename%-[0-9]*}
  target="$runtime/node_modules/$name"
  rm -rf -- "$target"
  mkdir -p "$target"
  tar -xf "$stage/$filename" --strip-components=1 -C "$target"
done

sim="$sdk/node_modules/jibo-cli/simulator"
(
  cd "$sdk"
  git apply --check "$bundle/patches/pulsar-sdk.patch"
  git apply "$bundle/patches/pulsar-sdk.patch"
)
cp "$bundle/lib/"*.js "$sdk/lib/"
rsync -a --exclude='/.bin' --exclude='/electron-prebuilt' --exclude='/jibo-cli' \
  --exclude='/.package-lock.json' "$legacy/node_modules/" "$sim/node_modules/"
rsync -a "$runtime/" "$sim/node_modules/jibo/"
(cd "$stage" && npm pack load-bmfont@1.3.1 --silent)
rm -rf -- "$sim/node_modules/load-bmfont"
mkdir -p "$sim/node_modules/load-bmfont"
tar -xf "$stage/load-bmfont-1.3.1.tgz" --strip-components=1 -C "$sim/node_modules/load-bmfont"

destination="$pulsar_home/packages/jibo-sdk"
backup=''
if [[ -e "$destination" || -L "$destination" ]]; then
  backup=$(mktemp -d "$pulsar_home/jibo-sdk-backup.XXXXXXXX")
  mv "$destination" "$backup/jibo-sdk"
fi
if ! mv "$sdk" "$destination"; then
  if [[ -n "$backup" ]]; then mv "$backup/jibo-sdk" "$destination"; fi
  exit 1
fi
printf 'Installed Jibo SDK at %s\n' "$destination"
if [[ -n "$backup" ]]; then printf 'Previous SDK saved at %s/jibo-sdk\n' "$backup"; fi
printf 'Reload Pulsar to load the installed package.\n'
