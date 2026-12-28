#!/bin/sh
# Builds android-poc.apk in Docker: the Android SDK tools need glibc, Alpine has musl.
# Everything reusable is cached in two Docker volumes:
#   android-poc-work    node_modules, generated android/ project and compiled output
#   android-poc-gradle  Gradle itself, its downloads and its build cache
#
# ./build.sh                normal build, redoes only what changed
# CLEAN=1 ./build.sh        reinstall packages and regenerate android/
# ARCH=x86_64 ./build.sh    build for an emulator
# CPUS / MEM                limit the container
set -e
cd "$(dirname "$0")"
CPUS="${CPUS:-8}"
# The fixed name stops two builds from using the same caches at once.
docker run --rm --name android-poc-build --cpus "$CPUS" --memory "${MEM:-6g}" \
  -e CI=1 -e EXPO_NO_TELEMETRY=1 -e NODE_ENV=production \
  -e ARCH="${ARCH:-arm64-v8a}" -e CLEAN="$CLEAN" -e CPUS="$CPUS" \
  -v "$PWD/app:/src:ro" -v "$PWD:/out" \
  -v android-poc-work:/work -v android-poc-gradle:/opt/gradle-home \
  reactnativecommunity/react-native-android:latest bash -ec '
    cd /work
    [ -z "$CLEAN" ] || rm -rf node_modules android .stamp-*

    # Refresh sources but keep the cached folders. node_modules is never copied
    # from the host: native npm packages differ on musl/glibc.
    find . -mindepth 1 -maxdepth 1 ! -name node_modules ! -name android ! -name ".stamp-*" -exec rm -rf {} +
    tar -C /src --exclude=./node_modules --exclude=./android --exclude=./.git --exclude=./.expo --exclude=./dist -cf - . | tar xf -

    # changed NAME FILES...: true if the files differ from the last successful run.
    hash() { find "$@" -type f 2>/dev/null | sort | xargs sha256sum | sha256sum; }
    changed() { n=$1; shift; [ "$(hash "$@")" != "$(cat .stamp-$n 2>/dev/null)" ]; }
    stamp() { n=$1; shift; hash "$@" > .stamp-$n; }

    NPM_FILES="package.json package-lock.json"
    if [ ! -d node_modules ] || changed npm $NPM_FILES; then
      rm -f .stamp-npm
      npm ci --include=dev --no-audit --no-fund
      stamp npm $NPM_FILES
    else echo "npm packages: cached"; fi

    # Everything that can affect the generated native project.
    NATIVE_FILES="package.json package-lock.json app.json app.config.js app.config.ts assets plugins"
    if [ ! -d android ] || changed native $NATIVE_FILES; then
      rm -f .stamp-native
      # Hash first: prebuild itself edits package.json.
      native_hash=$(hash $NATIVE_FILES)
      npx expo prebuild --platform android --no-install
      echo "$native_hash" > .stamp-native
    else echo "android project: cached"; fi

    cd android
    ./gradlew assembleRelease --no-daemon --build-cache --max-workers=$CPUS -PreactNativeArchitectures=$ARCH
    cp app/build/outputs/apk/release/app-release.apk /out/android-poc.apk
  '
ls -lh android-poc.apk
