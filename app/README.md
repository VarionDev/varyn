# Varyn

Varyn is a cross-platform desktop app based on Roomy. It scans disks and folders, displays a treemap, finds developer build caches and duplicate files, reviews cleanup candidates, and moves selected items to the system Trash. See the repository README for installation, languages, and release details.

The interface includes English, Persian, and Arabic language choices. Persian and Arabic switch the layout to right-to-left. The selected language is remembered on this computer.

## Run

Install Rust (including the platform's Tauri prerequisites) and Node.js 22 or newer, then run:

```sh
cd app
npm ci
npm run tauri dev
```

The Rust workspace is in the project root and contains the app backend and scanner core.

## Supported desktop systems

The app uses Tauri and Rust native builds. Windows, macOS, and Linux installers are built on their matching operating systems. The workflow at `.github/workflows/build.yml` runs all three builds for pushes, pull requests, and manual runs. macOS and Linux installers must be built on their respective operating systems, so a Windows development machine cannot create those two native installers by itself.
