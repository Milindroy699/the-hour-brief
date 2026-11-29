#!/bin/sh
# Copies the branding videos, their stills and the backgrounds into the Android app (served by BundledMedia.java).
# Run before every Android build. When a bundled file changes on the site, give it a new name (or rebuild the app):
# the app keeps serving its own copy of a name it has.
set -e
cd "$(dirname "$0")/../.."
D=mobile/android/app/src/main/assets/bundled/brand
rm -rf "$D"; mkdir -p "$D"
for d in motion onboarding backgrounds; do mkdir -p "$D/$d"; cp brand/$d/*.* "$D/$d/"; done
du -sh "$D"
