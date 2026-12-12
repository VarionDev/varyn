# Varyn

Varyn is a cross-platform disk space visualizer and cleanup utility, built from the Roomy codebase and customized for Varion. The desktop app supports Windows, macOS, and Linux, with Persian as the default language and English and Arabic available in the interface.

## Features

- Scan disks and folders, browse large files in treemap and list views, and filter results.
- Save scan reports, compare scans by relative paths (including different roots), and export a CSV report.
- Review cache, temporary file, crash-report, shader-cache, and Windows Update cleanup candidates. Choose recycle-bin or permanent deletion when supported; candidates are listed for review before cleanup.
- Find installed applications and launch their platform uninstallers. Inventory sources vary by OS: Windows uninstall registry and removable MSIX packages; macOS applications in `/Applications` and the current user's Applications folder; Linux Flatpak, manually installed APT packages, RPM, Pacman, and Snap.
- After uninstalling, search likely app-data locations for leftovers and let the user review them before cleanup.
- Show elevated status in the window chrome and support custom branding.

Package-manager inventory is best-effort and can include command-line tools. Package managers may ask for administrator authentication or reject removal. macOS app removal moves the selected bundle to the trash. Leftover data is never removed without review.

## Install

Download the installer for your operating system from the [Varyn GitHub Releases](https://github.com/VarionDev/Varyn/releases) page. On Windows, use the `.msi` or setup executable; on macOS, use the `.dmg`; on Linux, use the Debian package. The release workflow currently creates a draft release; a maintainer must review and publish it.

## Development

Requirements: Rust stable, Node.js 22, and the platform libraries required by Tauri 2. On Windows:

```powershell
cd E:\code\roomy
cd app
npm ci
npm run tauri dev
```

Build the frontend with `npm run build`. From the repository root, validate Rust with `cargo fmt --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and `cargo test --workspace`.

## Releases and updates

The release workflow builds Windows, macOS, and Linux packages when a `v*` tag matches the versions in Cargo, npm, and Tauri manifests. It creates a draft release. Automatic updates require a Tauri updater signing key pair: store the public key as the `VARYN_UPDATER_PUBLIC_KEY` repository variable and the private key and password as GitHub Actions secrets. Never commit the private key. Windows signing and Apple signing/notarization require additional certificates and secrets. Setup details are in [`.github/RELEASE.md`](.github/RELEASE.md).

The updater endpoint defaults to `VarionDev/Varyn`; update `app/src-tauri/tauri.conf.json` if the repository changes. Unsigned builds may show operating-system trust warnings.

## License

See [LICENSE](LICENSE) and [NOTICE](NOTICE) for the upstream license and attribution.
