<div align="center">

<img src=".github/assets/readme/banner.svg" width="100%" alt="Varyn: disk space visualizer and cleanup utility for Windows, macOS and Linux">

![Tauri 2](https://img.shields.io/badge/Tauri_2-0C2415?style=for-the-badge) ![Rust](https://img.shields.io/badge/Rust-14A53C?style=for-the-badge) ![Apache-2.0](https://img.shields.io/badge/Apache--2.0-0FA838?style=for-the-badge)

**A cross-platform disk space visualizer and cleanup utility,<br>built from the Roomy codebase and customized for Varion.**

The interface speaks **Persian** (default), **English** and **Arabic**.

[**Download**](https://github.com/VarionDev/Varyn/releases) · [Features](#features) · [Install](#install) · [Development](#development) · [License](#license)

</div>

<img src=".github/assets/readme/divider.svg" width="100%" alt="">

<a id="features"></a>
<img src=".github/assets/readme/h-features.svg" width="100%" alt="Features">

<img src=".github/assets/readme/features.svg" width="100%" alt="Feature overview, described in text below">

<details>
<summary><b>Full feature details</b></summary>

- Scan disks and folders, browse large files in treemap and list views, and filter results.
- Save scan reports, compare scans by relative paths (including different roots), and export a CSV report.
- Review cache, temporary file, crash-report, shader-cache, and Windows Update cleanup candidates. Choose recycle-bin or permanent deletion when supported; candidates are listed for review before cleanup.
- Find installed applications and launch their platform uninstallers. Inventory sources vary by OS (see below).
- Display reported install sizes when the operating system or package manager exposes them; missing size metadata is shown as unavailable.
- After uninstalling, search likely app-data locations for leftovers and let the user review them before cleanup.
- Show elevated status in the window chrome and support custom branding.

</details>

### Where the app inventory comes from

| Platform | Sources |
|:--|:--|
| **Windows** | Uninstall registry, removable MSIX packages |
| **macOS** | `/Applications` and the current user's Applications folder |
| **Linux** | Flatpak and desktop applications installed through APT, RPM, Pacman or Snap |

> [!NOTE]
> Linux package-manager inventory is best-effort and includes packages with desktop launchers. System package removal requests administrator authentication. macOS app removal moves the selected bundle to the trash.

> Varyn checks for known apps that are open while scanning their caches and names them in the cleanup list. File locks can still change after a scan, so locked files are reported if the operating system refuses cleanup.

> [!IMPORTANT]
> Leftover candidates are shown for review after uninstall. Registry candidates are backed up before removal. Permanent deletion cannot be undone.

<img src=".github/assets/readme/divider.svg" width="100%" alt="">

<a id="install"></a>
<img src=".github/assets/readme/h-install.svg" width="100%" alt="Install">

Download the installer for your operating system from [**Varyn GitHub Releases**](https://github.com/VarionDev/Varyn/releases).

| Windows | macOS | Linux |
|:-:|:-:|:-:|
| Setup `.exe` | `.dmg` | Debian package `.deb` |

A release is published automatically after the Windows, macOS, and Linux build jobs all succeed. If a platform build fails, the release stays in draft for review.

<img src=".github/assets/readme/divider.svg" width="100%" alt="">

<a id="development"></a>
<img src=".github/assets/readme/h-dev.svg" width="100%" alt="Development">

**Requirements:** Rust stable, Node.js 22, and the platform libraries required by Tauri 2.

```powershell
git clone https://github.com/VarionDev/Varyn.git
cd Varyn/app
npm ci
npm run tauri dev
```

Build the frontend with `npm run build`. From the repository root, validate Rust with:

```powershell
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

<img src=".github/assets/readme/divider.svg" width="100%" alt="">

<a id="releases-and-updates"></a>
<img src=".github/assets/readme/h-release.svg" width="100%" alt="Releases and Updates">

The release workflow builds Windows, macOS, and Linux packages when a `v*` tag matches the versions in the Cargo, npm, and Tauri manifests. It creates a draft release.

Automatic updates require a Tauri updater signing key pair:

| What | Where to store it |
|:--|:--|
| Public key | `VARYN_UPDATER_PUBLIC_KEY` repository variable |
| Private key and password | GitHub Actions secrets |

> [!CAUTION]
> Never commit the private key.

Windows Authenticode signing and Apple Developer ID signing/notarization require valid certificates and secrets. Without them, the installer still builds but the operating system may show trust warnings; setup details are in [`.github/RELEASE.md`](.github/RELEASE.md).

The updater endpoint defaults to `VarionDev/Varyn`; update `app/src-tauri/tauri.conf.json` if the repository changes. Unsigned builds may show operating-system trust warnings.

<img src=".github/assets/readme/divider.svg" width="100%" alt="">

<a id="license"></a>
<img src=".github/assets/readme/h-license.svg" width="100%" alt="License">

See [LICENSE](LICENSE) and [NOTICE](NOTICE) for the upstream license and attribution.

<div align="center">

**Built with care by Varion.**<br>
Think • Build • Evolve

</div>
