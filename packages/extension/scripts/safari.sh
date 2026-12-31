#!/usr/bin/env bash
# Wraps dist/ in a macOS app for Safari. Needs macOS with Xcode.
# The app is signed ad hoc only, so Safari has to allow unsigned extensions.
set -euo pipefail
cd "$(dirname "$0")/.."

# The packager uses the last part of the bundle identifier and the app name interchangeably, keep them equal
name=SheepForSafari
version=$(node -p 'require("./dist/manifest.json").version')

# Older Xcode versions call the same tool "converter"
tool=safari-web-extension-packager
xcrun --find "$tool" >/dev/null 2>&1 || tool=safari-web-extension-converter

mkdir -p out
rm -rf out/safari
xcrun "$tool" dist --project-location out/safari --app-name "$name" --bundle-identifier "me.kieks.$name" \
  --swift --macos-only --copy-resources --no-open --no-prompt --force

project=$(find out/safari -maxdepth 3 -name '*.xcodeproj' | head -n 1)
xcodebuild -project "$project" -scheme "$name" -configuration Release -derivedDataPath out/safari/build \
  -destination 'generic/platform=macOS' ONLY_ACTIVE_ARCH=NO MARKETING_VERSION="$version" \
  CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= -quiet build

app="out/safari/build/Build/Products/Release/$name.app"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" "out/sheep-safari-$version.zip"
echo "out/sheep-safari-$version.zip"
