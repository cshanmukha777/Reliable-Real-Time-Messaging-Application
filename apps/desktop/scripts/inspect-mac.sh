#!/usr/bin/env bash
set -euo pipefail

architecture="${1:?expected arm64 or x86_64}"
dmg="$(find release -maxdepth 1 -name '*.dmg' -print)"
test -f "$dmg"
mount="$(mktemp -d)"
evaluation="$(mktemp -d)"
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi
  hdiutil detach "$mount" >/dev/null 2>&1 || true
  rm -rf "$mount" "$evaluation"
}
trap cleanup EXIT
hdiutil verify "$dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$dmg"
name='Reliable Real-Time Messaging'
app="$mount/$name.app"
plist="$app/Contents/Info.plist"
identifier="$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$plist")"
executable="$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$plist")"
test "$identifier" = 'com.cshanmukha777.chatapp.desktop'
test "$(lipo -archs "$app/Contents/MacOS/$executable")" = "$architecture"
codesign --verify --deep --strict "$app"
codesign -dv --verbose=4 "$app" >release/signature.txt 2>&1
test -s "$app/Contents/Resources/app.asar"
node - "$app/Contents/Resources/app.asar" <<'JS'
const assert = require('node:assert/strict');
const asar = require('@electron/asar');
const entries = asar.listPackage(process.argv[2]);
for (const item of ['dist/main.js', 'dist/preload.js', 'dist/renderer/index.html', 'dist/renderer/desktop-config.json']) {
  assert(entries.includes('/' + item), 'missing packaged file: ' + item);
}
assert(entries.some((entry) => entry.endsWith('.wasm')));
assert(!entries.some((entry) => /(^|\/)(?:\.env(?:\..*)?|test|node_modules)(?:\/|$)/.test(entry)));
for (const entry of entries.filter((entry) => /\.(?:js|html|json)$/.test(entry))) {
  const contents = asar.extractFile(process.argv[2], entry.slice(1)).toString('utf8');
  assert(!/CHATAPP_(SERVER_ONLY|AUTH_KEY|STORAGE)_CANARY|mongodb(?:\+srv)?:\/\//i.test(contents), 'server configuration in ' + entry);
}
JS
mkdir "$evaluation/Applications"
ditto "$app" "$evaluation/Applications/$name.app"
"$evaluation/Applications/$name.app/Contents/MacOS/$executable" --user-data-dir="$evaluation/profile" >release/launch.log 2>&1 &
pid=$!
for i in {1..10}; do
  sleep 1
  if ! kill -0 "$pid" 2>/dev/null; then
    cat release/launch.log
    exit 1
  fi
done
test -d "$evaluation/profile"
(cd release && shasum -a 256 "$(basename "$dmg")") >release/SHA256SUMS.txt
stat -f '%z bytes' "$dmg" >release/artifact-size.txt
printf 'Bundle identifier: %s\nExecutable architecture: %s\nInstalled test copy launched for 10 seconds.\n' "$identifier" "$architecture" >release/inspection.txt
