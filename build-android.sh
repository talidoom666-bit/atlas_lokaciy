#!/usr/bin/env bash
set -eo pipefail
cd "$(dirname "$0")"
sdk="$ANDROID_SDK_ROOT"
if [[ -z "$sdk" ]]; then sdk="$ANDROID_HOME"; fi
if [[ -z "$sdk" ]]; then echo 'Set ANDROID_SDK_ROOT or ANDROID_HOME' >&2; exit 1; fi
if [[ -n "$JAVA_HOME" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
bt="$sdk/build-tools/36.0.0"
jar="$sdk/platforms/android-36/android.jar"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex" dist
"$bt/aapt2" compile --dir res -o "$tmp/res.zip"
"$bt/aapt2" link -I "$jar" --manifest AndroidManifest.xml -A assets -o "$tmp/base.apk" "$tmp/res.zip"
javac -source 8 -target 8 -cp "$jar" -d "$tmp/classes" src/MainActivity.java
mapfile -d '' classes < <(find "$tmp/classes" -name '*.class' -print0)
"$bt/d8" --release --min-api 26 --lib "$jar" --output "$tmp/dex" ${classes[@]}
(cd "$tmp/dex" && zip -q -0 "$tmp/base.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$tmp/base.apk" "$tmp/aligned.apk"
ks="$ATLAS_DEBUG_KEYSTORE"
if [[ -z "$ks" ]]; then ks="$HOME/.android/atlas-debug.keystore"; fi
if [[ ! -f "$ks" ]]; then
 mkdir -p "$(dirname "$ks")"
 keytool -genkeypair -keystore "$ks" -storepass android -alias androiddebugkey -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Local Test,C=US"
fi
"$bt/apksigner" sign --ks "$ks" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android \
 --out 'dist/Atlas-Lokaciy-0.1.1.apk' "$tmp/aligned.apk"
"$bt/apksigner" verify --verbose 'dist/Atlas-Lokaciy-0.1.1.apk'
"$bt/zipalign" -c 4 'dist/Atlas-Lokaciy-0.1.1.apk'
