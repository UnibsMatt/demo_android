# Android POC

A small proof-of-concept Android app built with [Expo](https://expo.dev) and React Native. It also runs in a browser.

- **Sensors:** reads ISS sensor frames from an MQTT broker and shows the peaks of X, Y, Z and ADIN over the last 10 minutes, 1 hour or 4 hours, with the basic sensor information. Read-only: it never publishes.
- **Phone:** a live dashboard with a chart of temperature, network and CPU. Temperature and network are simulated. The CPU value is real: the average core clock as a percentage of its maximum, because Android does not let apps read the total CPU load. In a browser it is simulated.
- Keeps reading the CPU in the background, with an ongoing notification (can be turned off in the settings).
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

## Sensor data

Open the Sensors tab and enter the address, port and topic of the broker (default `1883` and `iss/#`). Username and password are optional; the password is kept in Android's encrypted storage. The connection has no TLS, so use it on a trusted network only. The payload is the binary frame of `iss-sim`; both the simulator and the real firmware layouts are read.

Sensor data is never written to storage. The app keeps only the header of the latest frame and the peaks (the larger of |min| and |max| of each frame) in memory, and removes them after 4 hours. With "Run in background" on, it keeps reading while off screen; with it off, leaving the app disconnects and clears everything. Closing the app always clears everything.

## Project structure

```
app/
  App.js      dashboard and device actions
  src/        chart, settings, simulator, theme and UI components
  modules/    native Android code: MQTT reader, CPU monitor and vibration
  assets/     icons and splash image
build.sh      builds the APK in Docker
setup.sh      installs the prerequisites
```
