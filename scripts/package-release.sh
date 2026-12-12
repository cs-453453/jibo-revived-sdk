#!/bin/bash
set -euo pipefail
source_dir=$(cd -- "$(dirname -- "$0")/.." && pwd)
release=${1:?Usage: package-release.sh <release JSON> <output directory> [platform ...]}
output=${2:?Missing output directory}
shift 2
if [[ $# -eq 0 ]]; then set -- mac-arm64 mac-x64 windows-x64 linux-x64; fi
mkdir -p "$output"
output=$(cd "$output" && pwd)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
version=$(node -p 'require(process.argv[1]).tag_name' "$release")
[[ "$version" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]

setup_files() {
  local destination=$1
  mkdir -p "$destination"
  cp -R "$source_dir/"{example,lib,locks,patches} "$destination/"
  mkdir -p "$destination/scripts"
  cp "$source_dir/scripts/install-sdk.cjs" "$destination/scripts/"
  cp "$source_dir/app/setup.sh" "$destination/Set Up Jibo SDK.sh"
  cp "$source_dir/app/setup.sh" "$destination/Set Up Jibo SDK.command"
  cp "$source_dir/app/setup.cmd" "$destination/Set Up Jibo SDK.cmd"
  cp "$source_dir/README.md" "$destination/README.md"
}

for platform in "$@"; do
  case "$platform" in
    mac-arm64) pattern='Silicon.Mac.*-arm64-mac.zip';;
    mac-x64) pattern='Intel.Mac.*-mac.zip';;
    windows-x64) pattern='Windows.Pulsar-*-win.zip';;
    linux-x64) pattern='Linux.pulsar-*.tar.gz';;
    *) echo "Unsupported platform: $platform" >&2; exit 2;;
  esac
  mkdir -p "$stage/$platform/input"
  asset=$(node - "$release" "$pattern" <<'JS'
const metadata = require(process.argv[2]);
const pattern = process.argv[3].split('*').map(part => part.replace(/[.]/g, '\\.')).join('.*');
const candidates = metadata.assets.filter(asset => new RegExp('^' + pattern + '$').test(asset.name));
if (candidates.length !== 1 || !/^sha256:[a-f0-9]{64}$/.test(candidates[0].digest)) {
  throw new Error('Expected one upstream asset with a SHA-256 digest for ' + process.argv[3]);
}
const asset = candidates[0];
if (!asset.browser_download_url.startsWith('https://github.com/pulsar-edit/pulsar/releases/download/')) {
  throw new Error('Unexpected asset origin');
}
console.log(asset.browser_download_url + '\t' + asset.digest.slice(7));
JS
)
  IFS=$'\t' read -r url checksum <<< "$asset"
  download="$stage/$platform/upstream"
  if [[ "$platform" == mac-arm64 && -n "${JIBO_PULSAR_ARM64_ZIP:-}" ]]; then
    cp "$JIBO_PULSAR_ARM64_ZIP" "$download"
  else
    curl --fail --silent --show-error --location --retry 3 "$url" -o "$download"
  fi
  printf '%s  %s\n' "$checksum" "$download" | shasum -a 256 -c
  extracted="$stage/$platform/input"
  if [[ "$platform" == linux-x64 ]]; then
    tar -xzf "$download" -C "$extracted"
  else
    ditto -x -k "$download" "$extracted"
  fi

  artifact="Jibo-SDK-${version#v}-$platform"
  if [[ "$platform" == mac-* ]]; then
    app="$stage/$platform/Jibo SDK.app"
    resources="$app/Contents/Resources"
    mkdir -p "$app/Contents/MacOS" "$resources"
    upstream=$(find "$extracted" -type d -name Pulsar.app -print -quit)
    test -x "$upstream/Contents/MacOS/Pulsar"
    mv "$upstream" "$resources/Pulsar.app"
    cp "$source_dir/app/launch.sh" "$app/Contents/MacOS/Jibo SDK"
    setup_files "$resources/SDK Setup"
    cp "$source_dir/assets/jibo.icns" "$resources/jibo.icns"
    cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>dev.jibosdk.pulsar</string>
<key>CFBundleExecutable</key><string>Jibo SDK</string>
<key>CFBundleName</key><string>Jibo SDK</string>
<key>CFBundleDisplayName</key><string>Jibo SDK</string>
<key>CFBundleIconFile</key><string>jibo.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${version#v}</string>
<key>CFBundleVersion</key><string>${version#v}</string>
<key>LSMinimumSystemVersion</key><string>11.0</string>
</dict></plist>
PLIST
    plutil -lint "$app/Contents/Info.plist"
    ditto -c -k --keepParent "$app" "$output/$artifact.zip"
  else
    app="$stage/$platform/Jibo SDK"
    mkdir -p "$app"
    if [[ "$platform" == windows-x64 ]]; then
      executable=$(find "$extracted" -type f -iname Pulsar.exe -print -quit)
      test -n "$executable"
      mv "$(dirname "$executable")" "$app/Pulsar"
      cp "$source_dir/app/launch.cmd" "$app/Jibo SDK.cmd"
      cp "$source_dir/assets/jibo.ico" "$app/Jibo SDK.ico"
    else
      executable=$(find "$extracted" -type f -name pulsar -perm -100 -print -quit)
      test -n "$executable"
      mv "$(dirname "$executable")" "$app/Pulsar"
      cp "$source_dir/app/launch.sh" "$app/Jibo SDK"
      cp "$source_dir/app/register-linux-shortcut.py" "$app/register-linux-shortcut.py"
      cp "$source_dir/assets/jibo.png" "$app/jibo.png"
    fi
    setup_files "$app/SDK Setup"
    if [[ "$platform" == windows-x64 ]]; then
      ditto -c -k --norsrc --keepParent "$app" "$output/$artifact.zip"
    else
      COPYFILE_DISABLE=1 tar -czf "$output/$artifact.tar.gz" -C "$(dirname "$app")" "$(basename "$app")"
    fi
  fi
  rm -rf "$stage/$platform"
done
(cd "$output" && shasum -a 256 "Jibo-SDK-${version#v}-"* > "SHA256SUMS-${version#v}.txt")
