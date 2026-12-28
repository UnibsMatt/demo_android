# Android POC

A small proof-of-concept Android app built with [Expo](https://expo.dev) and React Native. It also runs in a browser.

- Live dashboard with a chart of temperature, network and CPU load. The data is simulated.
- Device actions: vibrate, send a notification, get the location (simulated by default; switch to real GPS in the settings).
- Settings saved on the device in SQLite.

## Requirements

The scripts are written for Alpine Linux. Docker must be installed and running: the APK is built in a container because the Android SDK tools need glibc.

## Setup

Run as root. This installs Node.js, npm and adb, pulls the build image and installs the npm packages:

```sh
./setup.sh
```

## Development

```sh
cd app
npm start        # Expo dev server
npm run web      # run in a browser
```

## Build the APK

```sh
./build.sh
```

This writes `android-poc.apk` to the repository root. Later builds redo only what changed.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ARCH` | `arm64-v8a` | Target architecture; use `x86_64` for an emulator |
| `CLEAN` | unset | Set to `1` to reinstall packages and regenerate the native project |
| `CPUS` | `8` | CPU limit for the container |
| `MEM` | `6g` | Memory limit for the container |

Install it on a device connected with USB debugging enabled:

```sh
adb install -r android-poc.apk
```

## Project structure

```
app/
  App.js      dashboard and device actions
  src/        chart, settings, simulator, theme and UI components
  assets/     icons and splash image
build.sh      builds the APK in Docker
setup.sh      installs the prerequisites
```
