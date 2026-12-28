#!/bin/sh
# Builds android-poc.apk in Docker: the Android SDK tools need glibc, Alpine has musl.
# Caches live in two Docker volumes, so later builds are much faster.
# ARCH=x86_64 ./build.sh builds for an emulator. CPUS / MEM limit the container.
set -e
cd "$(dirname "$0")"
docker run --rm --cpus "${CPUS:-4}" --memory "${MEM:-6g}" \
  -e CI=1 -e EXPO_NO_TELEMETRY=1 -e NODE_ENV=production -e ARCH="${ARCH:-arm64-v8a}" \
  -v "$PWD/app:/src:ro" -v "$PWD:/out" \
  -v android-poc-work:/work -v android-poc-gradle:/root/.gradle \
  reactnativecommunity/react-native-android:latest bash -ec '
    cd /work
    # Refresh sources, keep node_modules out: native npm packages differ on musl/glibc.
    tar -C /src --exclude=./node_modules --exclude=./.git --exclude=./.expo --exclude=./dist -cf - . | tar xf -
    npm ci --include=dev --no-audit --no-fund
    npx expo prebuild --platform android --no-install
    cd android
    ./gradlew assembleRelease --no-daemon --max-workers=4 -PreactNativeArchitectures=$ARCH
    cp app/build/outputs/apk/release/app-release.apk /out/android-poc.apk
  '
ls -lh android-poc.apk
