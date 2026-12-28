#!/bin/sh
# Installs everything needed on Alpine (run as root). Docker must already be running.
set -e
cd "$(dirname "$0")"
apk add nodejs npm android-tools
docker info >/dev/null 2>&1 || { echo "Docker is not running"; exit 1; }
docker pull reactnativecommunity/react-native-android:latest
[ ! -f app/package.json ] || (cd app && npm install)
echo "Setup done."
