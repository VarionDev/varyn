# Varyn release setup

Push a `v*` tag matching the version in `Cargo.toml`, `app/package.json`, `app/package-lock.json`, and `app/src-tauri/tauri.conf.json` to build Windows, universal macOS, and Linux packages. The workflow checks version consistency and updater signing configuration before building, then publishes the GitHub release only after all three platform jobs succeed. A failed platform build leaves the draft for review.

Set the repository variable `VARYN_UPDATER_PUBLIC_KEY` to the public key created by `npm run tauri signer generate`. Put the matching private key in the `TAURI_SIGNING_PRIVATE_KEY` Actions secret, and its password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The private key must never be committed or added as a repository variable. The configured updater feed uses `https://github.com/VarionDev/Varyn/releases/latest/download/latest.json`; change the endpoint in `app/src-tauri/tauri.conf.json` if the repository slug differs.

For Windows installer signing, set `VARYN_WINDOWS_CERTIFICATE_THUMBPRINT` as a repository variable and `WINDOWS_CERTIFICATE` (base64 PFX) plus `WINDOWS_CERTIFICATE_PASSWORD` as Actions secrets. For macOS signing and notarization, set `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, and `APPLE_TEAM_ID` as Actions secrets. The certificate must be exported as a valid base64 PKCS#12 file, and the signing identity, Apple account, app-specific password, and team ID must match it. Releases can still build without platform certificates, but Windows and macOS may show trust warnings.

The workflow runs product checks and tests on pushes and pull requests for `main` and `master`. The release workflow compiles and bundles all three platforms from the tagged commit.
