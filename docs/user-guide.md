# Varyn user guide

## Safe cleanup

1. Run a cleanup scan and review each category and its largest examples.
2. Close browsers or apps that Varyn reports as locking files.
3. Choose Recycle Bin/Trash when you may want recovery; choose permanent deletion only when you are sure. Permanent deletion cannot be undone.
4. If files remain, the result lists confirmed locked-file examples. Close the app using them and scan again. Other failures can be caused by permissions, missing files, or system protection.

Cleanup currently covers old temporary files, crash reports, rebuildable caches for selected common apps and browsers, graphics shader caches, and Windows Update downloads. It does not claim to clean every installed application. Cache folders can vary by app version and app may recreate them. Cookie databases, browser profiles, sign-in data, and personal documents are excluded.

## Remove applications

Varyn uses the operating system's package inventory or native uninstaller where available. Linux inventory can include Flatpak and package managers such as APT, RPM, Pacman, Snap, and Homebrew when installed; macOS includes app bundles and Homebrew Cask/Formula; Windows includes classic uninstall registry entries and removable MSIX packages. Coverage depends on the package manager and the current user.

After the native uninstaller succeeds, Varyn searches likely app-data matches and moves matched items to the system trash. Matching uses app names and known data locations, so it can miss renamed data or include a similarly named folder. Review the leftover list after removal and restore unrelated items from Trash before emptying it. Windows registry entries are backed up before exact app matches are removed.

## Scan history and comparison

Varyn retains up to 100 reports. Full snapshots are capped at one million entries per scan, and the on-screen comparison lists up to 50,000 largest changes. The report marks incomplete comparisons. On-screen changes load in batches to keep the interface responsive. CSV export includes every change from the saved snapshots, including more than the on-screen 50,000-item cap; its first metadata row marks whether the snapshots themselves were complete. If a scan exceeded one million entries, its saved snapshot and export are partial.

## Permissions

- Scanning readable folders works without administrator access; protected folders may be skipped.
- macOS may require Full Disk Access to read protected locations.
- Windows Update cleanup requires restarting Varyn as administrator.
- Package managers may request administrator authentication when uninstalling.

## Updates and operating-system trust

Updater packages are signed with Varyn's Tauri updater key. The updater signature validates the update package; it is separate from operating-system publisher signing. Windows Authenticode and Apple Developer ID signing/notarization need valid certificates owned by the publisher. If not configured, the app may build and update while Windows or macOS still warns that the publisher is unverified.
