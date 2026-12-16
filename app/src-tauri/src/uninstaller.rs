//! Installed application inventory, native uninstallers and conservative
//! discovery of app-specific data left behind after uninstalling.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledApp {
    pub id: String,
    pub name: String,
    pub version: Option<String>,
    pub publisher: Option<String>,
    pub size: u64,
    pub source: String,
    pub can_uninstall: bool,
    pub icon_data: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Leftover {
    pub id: String,
    pub path: String,
    pub bytes: u64,
    pub files: u64,
    #[serde(skip)]
    target: LeftoverTarget,
}

#[derive(Clone, Debug)]
enum LeftoverTarget {
    FileSystem(PathBuf),
    #[cfg(windows)]
    Registry { prefix: String, key: String, view: u32 },
}

#[derive(Clone, Debug)]
pub struct ManagedApp {
    pub view: InstalledApp,
    pub action: UninstallAction,
    pub match_terms: Vec<String>,
}

#[derive(Clone, Debug)]
pub enum UninstallAction {
    #[cfg(windows)]
    Windows { command_line: String },
    #[cfg(windows)]
    Appx { package_full_name: String },
    #[cfg(target_os = "macos")]
    Bundle { path: PathBuf },
    #[cfg(target_os = "macos")]
    BrewCask { cask: String },
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    BrewFormula { formula: String },
    #[cfg(target_os = "linux")]
    Flatpak { app_id: String, user_install: bool },
    #[cfg(target_os = "linux")]
    Package { manager: String, package_id: String },
}

#[cfg(windows)]
fn powershell_command(script: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let mut command = Command::new("powershell.exe");
    command.args(["-NoProfile", "-NonInteractive", "-Command", script]);
    command.creation_flags(0x08000000);
    command
}

#[cfg(target_os = "linux")]
fn run_pkexec(program: &str, args: &[String]) -> std::io::Result<std::process::ExitStatus> {
    let mut command = Command::new("pkexec");
    command.arg(program).args(args).status()
}

pub fn discover() -> Result<Vec<ManagedApp>, String> {
    #[cfg(windows)]
    let mut apps = discover_windows()?;
    #[cfg(target_os = "macos")]
    let mut apps = discover_macos()?;
    #[cfg(target_os = "linux")]
    let mut apps = discover_linux()?;

    apps.sort_by_key(|a| a.view.name.to_lowercase());
    Ok(apps)
}

pub fn platform_name() -> &'static str {
    if cfg!(windows) { "windows" }
    else if cfg!(target_os = "macos") { "macos" }
    else if cfg!(target_os = "linux") { "linux" }
    else { "other" }
}

#[cfg(windows)]
fn discover_windows() -> Result<Vec<ManagedApp>, String> {
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_32KEY};
    use winreg::RegKey;

    const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    let locations = [
        (RegKey::predef(HKEY_CURRENT_USER), 0, "HKCU"),
        (RegKey::predef(HKEY_CURRENT_USER), KEY_WOW64_32KEY, "HKCU32"),
        (RegKey::predef(HKEY_LOCAL_MACHINE), 0, "HKLM"),
        (RegKey::predef(HKEY_LOCAL_MACHINE), KEY_WOW64_32KEY, "HKLM32"),
    ];
    let mut apps = Vec::new();
    let mut seen = HashSet::new();
    for (hive, flags, prefix) in locations {
        let Ok(root) = hive.open_subkey_with_flags(UNINSTALL_KEY, KEY_READ | flags) else { continue; };
        for key_name in root.enum_keys().filter_map(Result::ok) {
            let Ok(key) = root.open_subkey_with_flags(&key_name, KEY_READ | flags) else { continue; };
            let Ok(name) = key.get_value::<String, _>("DisplayName") else { continue; };
            let name = name.trim().to_string();
            if name.is_empty() || key.get_value::<u32, _>("SystemComponent").unwrap_or(0) != 0 { continue; }
            let uninstall = key.get_value::<String, _>("UninstallString").ok();
            let id = format!("{prefix}\\{UNINSTALL_KEY}\\{key_name}");
            if !seen.insert(id.clone()) { continue; }
            let size = key.get_value::<u32, _>("EstimatedSize").unwrap_or(0) as u64 * 1024;
            let version = key.get_value::<String, _>("DisplayVersion").ok().filter(|v| !v.is_empty());
            let publisher = key.get_value::<String, _>("Publisher").ok().filter(|v| !v.is_empty());
            let icon_data = key.get_value::<String, _>("DisplayIcon").ok().and_then(read_registered_icon);
            let terms = name_terms(&name);
            apps.push(ManagedApp {
                view: InstalledApp { id, name, version, publisher, size, source: "Windows registry".into(), can_uninstall: uninstall.is_some(), icon_data },
                action: uninstall.map(|command_line| UninstallAction::Windows { command_line }).unwrap_or_else(|| UninstallAction::Windows { command_line: String::new() }),
                match_terms: terms,
            });
        }
    }
    // MSIX/Store apps are not represented in the classic uninstall registry.
    // Query them through the built-in PowerShell cmdlet so Store installs are
    // visible alongside traditional installers.
    if let Ok(output) = powershell_command(
        "Get-AppxPackage | Where-Object { -not $_.NonRemovable } | ForEach-Object { $_.Name + \"`t\" + $_.Version + \"`t\" + $_.Publisher + \"`t\" + $_.PackageFullName + \"`t\" + $_.InstallLocation }",
    ).output() {
        for line in String::from_utf8_lossy(&output.stdout).lines() {
            let fields: Vec<_> = line.split('\t').map(str::trim).collect();
            if fields.len() < 4 || fields[0].is_empty() || fields[3].is_empty() { continue; }
            let id = format!("MSIX\\{}", fields[3]);
            if !seen.insert(id.clone()) { continue; }
            let name = fields[0].to_string();
            let size = fields.get(4).filter(|location| !location.is_empty()).map(|location| tree_size(Path::new(location)).0).unwrap_or(0);
            apps.push(ManagedApp {
                view: InstalledApp { id, name: name.clone(), version: Some(fields[1].into()), publisher: Some(fields[2].into()), size, source: "Windows Store (MSIX)".into(), can_uninstall: true, icon_data: None },
                action: UninstallAction::Appx { package_full_name: fields[3].to_string() },
                match_terms: name_terms(&name),
            });
        }
    }
    Ok(apps)
}

#[cfg(target_os = "macos")]
fn discover_macos() -> Result<Vec<ManagedApp>, String> {
    let mut roots = vec![PathBuf::from("/Applications")];
    if let Some(home) = dirs_home() { roots.push(home.join("Applications")); }
    let mut apps = Vec::new();
    let mut seen = HashSet::new();
    for root in roots {
        let Ok(items) = fs::read_dir(root) else { continue; };
        for item in items.filter_map(Result::ok) {
            let path = item.path();
            if path.extension().is_none_or(|ext| !ext.to_string_lossy().eq_ignore_ascii_case("app")) || !item.file_type().is_ok_and(|t| t.is_dir()) { continue; }
            let id = path.to_string_lossy().into_owned();
            if !seen.insert(id.clone()) { continue; }
            let name = path.file_stem().and_then(|s| s.to_str()).unwrap_or("Application").to_string();
            let size = tree_size(&path).0;
            apps.push(ManagedApp {
                view: InstalledApp { id, name: name.clone(), version: mac_bundle_version(&path), publisher: None, size, source: "macOS application bundle".into(), can_uninstall: !path.starts_with("/System/"), icon_data: mac_app_icon(&path) },
                action: UninstallAction::Bundle { path },
                match_terms: name_terms(&name),
            });
        }
    }
    if let Ok(out) = Command::new("brew").args(["list", "--cask", "--versions"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() {
            let mut fields = line.split_whitespace();
            let Some(cask) = fields.next() else { continue; };
            let version = fields.next().map(str::to_owned);
            let name = cask.replace('-', " ");
            let id = format!("homebrew-cask:{cask}");
            if !seen.insert(id.clone()) { continue; }
            apps.push(ManagedApp { view: InstalledApp { id, name: name.clone(), version, publisher: None, size: 0, source: "Homebrew Cask".into(), can_uninstall: true, icon_data: None }, action: UninstallAction::BrewCask { cask: cask.into() }, match_terms: name_terms(&name).into_iter().chain(std::iter::once(cask.into())).collect() });
        }
    }
    if let Ok(out) = Command::new("brew").args(["leaves", "--installed-on-request"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() {
            let formula = line.trim();
            if formula.is_empty() { continue; }
            let id = format!("homebrew-formula:{formula}");
            if !seen.insert(id.clone()) { continue; }
            let name = formula.replace('-', " ");
            apps.push(ManagedApp { view: InstalledApp { id, name: name.clone(), version: None, publisher: None, size: brew_formula_size(formula), source: "Homebrew Formula".into(), can_uninstall: true, icon_data: None }, action: UninstallAction::BrewFormula { formula: formula.into() }, match_terms: name_terms(&name).into_iter().chain(std::iter::once(formula.into())).collect() });
        }
    }
    Ok(apps)
}

#[cfg(target_os = "linux")]
fn discover_linux() -> Result<Vec<ManagedApp>, String> {
    let mut apps = Vec::new();
    let mut seen = HashSet::new();
    if let Ok(output) = Command::new("flatpak").args(["list", "--app", "--columns=application,name,version,installation"]).output() {
      let stdout = String::from_utf8_lossy(&output.stdout);
      for line in stdout.lines() {
        let fields: Vec<_> = line.split('\t').map(str::trim).collect();
        if fields.len() < 2 || fields[0].is_empty() || fields[1].is_empty() { continue; }
        let app_id = fields[0].to_string();
        if !seen.insert(format!("flatpak:{app_id}")) { continue; }
        let name = fields[1].to_string();
        let user_install = fields.get(3).is_some_and(|v| v.eq_ignore_ascii_case("user"));
        let size = flatpak_installed_size(&app_id, user_install);
        apps.push(ManagedApp {
            view: InstalledApp { id: app_id.clone(), name: name.clone(), version: fields.get(2).filter(|v| !v.is_empty()).map(|v| (*v).to_string()), publisher: None, size, source: "Flatpak".into(), can_uninstall: true, icon_data: flatpak_icon(&app_id) },
            action: UninstallAction::Flatpak { app_id: app_id.clone(), user_install },
            match_terms: name_terms(&name).into_iter().chain(std::iter::once(app_id.clone())).collect(),
        });
      }
    }
    discover_linux_packages(&mut apps, &mut seen);
    if let Ok(out) = Command::new("brew").args(["leaves", "--installed-on-request"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() {
            let formula = line.trim();
            if formula.is_empty() { continue; }
            let id = format!("homebrew-formula:{formula}");
            if !seen.insert(id.clone()) { continue; }
            let name = formula.replace('-', " ");
            apps.push(ManagedApp { view: InstalledApp { id, name: name.clone(), version: None, publisher: None, size: 0, source: "Homebrew Formula".into(), can_uninstall: true, icon_data: None }, action: UninstallAction::BrewFormula { formula: formula.into() }, match_terms: name_terms(&name).into_iter().chain(std::iter::once(formula.into())).collect() });
        }
    }
    Ok(apps)
}

#[cfg(target_os = "linux")]
fn flatpak_installed_size(app_id: &str, user_install: bool) -> u64 {
    let mut command = Command::new("flatpak");
    command.args(["info", "--show-size"]);
    if user_install { command.arg("--user"); } else { command.arg("--system"); }
    let Ok(output) = command.arg(app_id).output() else { return 0; };
    if !output.status.success() { return 0; }
    parse_human_size(String::from_utf8_lossy(&output.stdout).trim())
}

#[cfg(any(target_os = "linux", test))]
fn parse_human_size(value: &str) -> u64 {
    let parts: Vec<_> = value.split_whitespace().collect();
    let Some((index, token)) = parts.iter().enumerate().find(|(_, token)| token.chars().any(|c| c.is_ascii_digit())) else { return 0; };
    let Some(start) = token.find(|c: char| c.is_ascii_digit()) else { return 0; };
    let token = &token[start..];
    let split = token.find(|c: char| !c.is_ascii_digit() && c != '.' && c != ',').unwrap_or(token.len());
    let Ok(number) = token[..split].replace(',', ".").parse::<f64>() else { return 0; };
    let suffix = &token[split..];
    let unit = if suffix.is_empty() { parts.get(index + 1).copied().unwrap_or("B") } else { suffix }.trim_matches(|c: char| !c.is_ascii_alphabetic()).to_ascii_lowercase();
    let multiplier = match unit.as_str() {
        "b" | "byte" | "bytes" => 1.0,
        "k" | "kb" | "kib" => 1024.0,
        "m" | "mb" | "mib" => 1_048_576.0,
        "g" | "gb" | "gib" => 1_073_741_824.0,
        "t" | "tb" | "tib" => 1_099_511_627_776.0,
        _ => return 0,
    };
    (number * multiplier).min(u64::MAX as f64) as u64
}

#[cfg(test)]
mod size_tests {
    use super::parse_human_size;

    #[test]
    fn parses_flatpak_human_sizes() {
        assert_eq!(parse_human_size("1 KB"), 1024);
        assert_eq!(parse_human_size("1.5 MB"), 1_572_864);
        assert_eq!(parse_human_size("Installed size: 1.5 MB"), 1_572_864);
        assert_eq!(parse_human_size("1.5MB"), 1_572_864);
        assert_eq!(parse_human_size("2 GiB"), 2_147_483_648);
        assert_eq!(parse_human_size("unknown"), 0);
    }
}

#[cfg(target_os = "linux")]
fn discover_linux_packages(apps: &mut Vec<ManagedApp>, seen: &mut HashSet<String>) {
    let mut add = |manager: &str, id: String, name: String, version: Option<String>| {
        let key = format!("{manager}:{id}");
        if name.is_empty() || !seen.insert(key) || !linux_package_has_desktop_entry(manager, &id) { return; }
        let size = linux_package_size(manager, &id);
        apps.push(ManagedApp { view: InstalledApp { id: id.clone(), name: name.clone(), version, publisher: None, size, source: manager.into(), can_uninstall: true, icon_data: None }, action: UninstallAction::Package { manager: manager.into(), package_id: id.clone() }, match_terms: name_terms(&name).into_iter().chain(std::iter::once(id)).collect() });
    };
    if let Ok(manual) = Command::new("apt-mark").arg("showmanual").output() {
      let manual: HashSet<String> = String::from_utf8_lossy(&manual.stdout).lines().map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned).collect();
      if let Ok(out) = Command::new("dpkg-query").args(["-W", "-f=${Package}\t${Version}\t${Installed-Size}\n"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() { let f: Vec<_> = line.split('\t').collect(); if let Some(id) = f.first().filter(|v| !v.is_empty() && manual.contains(**v)) { add("APT/dpkg (manual)", (*id).into(), (*id).into(), f.get(1).map(|v| (*v).into())); } }
      }
    }
    if let Ok(out) = Command::new("dnf").args(["repoquery", "--userinstalled", "--qf", "%{name}\t%{version}-%{release}"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() { let f: Vec<_> = line.split('\t').collect(); if let Some(id) = f.first().filter(|v| !v.is_empty()) { add("RPM", (*id).into(), (*id).into(), f.get(1).map(|v| (*v).into())); } }
    }
    if let Ok(out) = Command::new("pacman").args(["-Qe"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines() { let f: Vec<_> = line.split_whitespace().collect(); if let Some(id) = f.first() { add("Pacman", (*id).into(), (*id).into(), f.get(1).map(|v| (*v).into())); } }
    }
    if let Ok(out) = Command::new("snap").args(["list"]).output() {
        for line in String::from_utf8_lossy(&out.stdout).lines().skip(1) { let f: Vec<_> = line.split_whitespace().collect(); if f.len() >= 2 { add("Snap", f[0].into(), f[0].into(), Some(f[1].into())); } }
    }
}

#[cfg(target_os = "linux")]
fn linux_package_has_desktop_entry(manager: &str, id: &str) -> bool {
    if manager == "Snap" {
        let user_apps = dirs_home().unwrap_or_default().join(".local/share/applications");
        return [PathBuf::from("/var/lib/snapd/desktop/applications"), user_apps].iter().any(|apps| {
            fs::read_dir(apps).ok().into_iter().flatten().filter_map(Result::ok).any(|entry| {
                entry.file_name().to_string_lossy().starts_with(&format!("{id}_"))
                    && entry.path().extension().is_some_and(|ext| ext == "desktop")
            })
        });
    }
    let (program, args): (&str, Vec<String>) = match manager {
        "APT/dpkg (manual)" => ("dpkg-query", vec!["-L".into(), id.into()]),
        "RPM" => ("rpm", vec!["-ql".into(), id.into()]),
        "Pacman" => ("pacman", vec!["-Ql".into(), id.into()]),
        _ => return false,
    };
    Command::new(program).args(args).output().is_ok_and(|out| {
        out.status.success() && String::from_utf8_lossy(&out.stdout).lines().any(|line| {
            let path = line.split_whitespace().last().unwrap_or(line);
            path.starts_with("/usr/share/applications/") && path.ends_with(".desktop")
        })
    })
}

#[cfg(target_os = "linux")]
fn linux_package_size(manager: &str, id: &str) -> u64 {
    match manager {
        "APT/dpkg (manual)" => Command::new("dpkg-query").args(["-W", "-f=${Installed-Size}", id]).output().ok()
            .and_then(|out| String::from_utf8(out.stdout).ok()?.trim().parse::<u64>().ok()).unwrap_or(0).saturating_mul(1024),
        "RPM" => Command::new("rpm").args(["-q", "--qf", "%{SIZE}", id]).output().ok()
            .and_then(|out| String::from_utf8(out.stdout).ok()?.trim().parse().ok()).unwrap_or(0),
        "Pacman" => Command::new("pacman").args(["-Qi", id]).output().ok().and_then(|out| {
            let text = String::from_utf8_lossy(&out.stdout);
            let value = text.lines().find(|line| line.trim_start().starts_with("Installed Size"))?.split(':').nth(1)?.trim();
            let mut parts = value.split_whitespace();
            let number = parts.next()?.parse::<f64>().ok()?;
            let multiplier = match parts.next()?.to_ascii_lowercase().as_str() { "b" => 1.0, "kib" => 1024.0, "mib" => 1_048_576.0, "gib" => 1_073_741_824.0, _ => return None };
            Some((number * multiplier) as u64)
        }).unwrap_or(0),
        _ => 0,
    }
}

pub fn uninstall(app: &ManagedApp) -> Result<(), String> {
    if !app.view.can_uninstall { return Err("This application has no registered uninstaller.".into()); }
    match &app.action {
        #[cfg(windows)]
        UninstallAction::Windows { command_line } => run_windows_uninstaller(command_line),
        #[cfg(windows)]
        UninstallAction::Appx { package_full_name } => {
            let escaped_name = package_full_name.replace('\'', "''");
            let status = powershell_command(&format!("Remove-AppxPackage -Package '{escaped_name}'")).status().map_err(|e| e.to_string())?;
            if status.success() { Ok(()) } else { Err(format!("MSIX removal returned {status}")) }
        }
        #[cfg(target_os = "macos")]
        UninstallAction::Bundle { path } => trash::delete(path).map_err(|e| e.to_string()),
        #[cfg(target_os = "macos")]
        UninstallAction::BrewCask { cask } => {
            let status = Command::new("brew").args(["uninstall", "--cask", cask]).status().map_err(|e| e.to_string())?;
            if status.success() { Ok(()) } else { Err(format!("Homebrew returned {status}")) }
        }
        #[cfg(any(target_os = "macos", target_os = "linux"))]
        UninstallAction::BrewFormula { formula } => {
            let status = Command::new("brew").args(["uninstall", "--formula", formula]).status().map_err(|e| e.to_string())?;
            if status.success() { Ok(()) } else { Err(format!("Homebrew returned {status}")) }
        }
        #[cfg(target_os = "linux")]
        UninstallAction::Flatpak { app_id, user_install } => {
            let args = vec!["uninstall".to_string(), "--assumeyes".into(), if *user_install { "--user".into() } else { "--system".into() }, app_id.clone()];
            let status = if *user_install {
                let mut command = Command::new("flatpak");
                command.args(&args).status()
            } else {
                run_pkexec("flatpak", &args)
            }.map_err(|e| format!("Could not request administrator approval: {e}"))?;
            if status.success() { Ok(()) } else { Err(format!("Flatpak returned {status}")) }
        }
        #[cfg(target_os = "linux")]
        UninstallAction::Package { manager, package_id } => {
            let (program, args): (&str, Vec<String>) = match manager.as_str() {
                "APT/dpkg (manual)" => ("apt-get", vec!["remove".into(), "-y".into(), "--".into(), package_id.clone()]),
                "RPM" => ("dnf", vec!["remove".into(), "-y".into(), "--noautoremove".into(), package_id.clone()]),
                "Pacman" => ("pacman", vec!["-R".into(), "--noconfirm".into(), package_id.clone()]),
                "Snap" => ("snap", vec!["remove".into(), package_id.clone()]),
                _ => return Err(format!("Unsupported package manager: {manager}")),
            };
            let status = run_pkexec(program, &args).map_err(|e| format!("Could not request administrator approval: {e}"))?;
            if status.success() { Ok(()) } else { Err(format!("{manager} returned {status}")) }
        }
    }
}

pub fn find_leftovers(app: &ManagedApp) -> Vec<Leftover> {
    let roots = data_roots();
    let terms: Vec<_> = app.match_terms.iter().map(|t| normalize(t)).filter(|t| t.len() >= 5).collect();
    let mut found = Vec::new();
    let mut seen = HashSet::new();
    let mut budget = 0usize;
    if !terms.is_empty() {
        for root in roots {
            collect_matches(&root, 0, &terms, &mut found, &mut seen, &mut budget);
            if found.len() >= 500 || budget >= 100_000 { break; }
        }
    }
    #[cfg(windows)]
    if let Some(registry) = find_registry_leftover(app) { found.push(registry); }
    found.sort_by_key(|a| std::cmp::Reverse(a.bytes));
    found
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LeftoverDeleteResult {
    pub bytes: u64,
    pub files: u64,
    pub failed: u64,
    pub registry_removed: u64,
    pub registry_backups: Vec<String>,
}

pub fn delete_leftovers(items: &[Leftover]) -> LeftoverDeleteResult {
    let allowed: Vec<_> = data_roots().into_iter().filter_map(|p| fs::canonicalize(p).ok()).collect();
    let mut result = LeftoverDeleteResult { bytes: 0, files: 0, failed: 0, registry_removed: 0, registry_backups: Vec::new() };
    for item in items {
        match &item.target {
            LeftoverTarget::FileSystem(path) => {
                let Ok(original_meta) = fs::symlink_metadata(path) else { result.failed += 1; continue; };
                if original_meta.file_type().is_symlink() { result.failed += 1; continue; }
                let Ok(canonical) = fs::canonicalize(path) else { result.failed += 1; continue; };
                if !allowed.iter().any(|root| canonical.starts_with(root)) { result.failed += 1; continue; }
                let Ok(meta) = fs::symlink_metadata(&canonical) else { result.failed += 1; continue; };
                if meta.file_type().is_symlink() { result.failed += 1; continue; }
                let (size, count) = tree_size(&canonical);
                match trash::delete(&canonical) {
                    Ok(()) => { result.bytes += size; result.files += count.max(1); }
                    Err(_) => result.failed += 1,
                }
            }
            #[cfg(windows)]
            LeftoverTarget::Registry { prefix, key, view } => {
                use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WRITE};
                use winreg::RegKey;
                let (hive_id, view_flag) = match prefix.as_str() {
                    "HKCU" => (HKEY_CURRENT_USER, 0),
                    "HKCU32" => (HKEY_CURRENT_USER, *view),
                    "HKLM" => (HKEY_LOCAL_MACHINE, 0),
                    "HKLM32" => (HKEY_LOCAL_MACHINE, *view),
                    _ => { result.failed += 1; continue; }
                };
                let Some((parent, leaf)) = key.rsplit_once('\\') else { result.failed += 1; continue; };
                let hive = RegKey::predef(hive_id);
                let Some(backup_path) = registry_backup(prefix, key, view_flag) else { result.failed += 1; continue; };
                match hive.open_subkey_with_flags(parent, KEY_READ | KEY_WRITE | view_flag)
                    .and_then(|parent| parent.delete_subkey_all(leaf)) {
                    Ok(()) => {
                        result.registry_removed += 1;
                        result.registry_backups.push(backup_path);
                    }
                    Err(_) => result.failed += 1,
                }
            }
        }
    }
    result
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UninstallCleanupResult {
    pub remaining: Vec<Leftover>,
}

/// Runs the platform uninstaller, waits for its entry to disappear, then only
/// returns a preview. No leftover files or registry keys are removed here.
pub fn uninstall_and_cleanup(app: &ManagedApp) -> Result<UninstallCleanupResult, String> {
    uninstall(app)?;
    let mut removed = false;
    for _ in 0..3 {
        if !discover()?.iter().any(|installed| installed.view.id == app.view.id) {
            removed = true;
            break;
        }
        std::thread::sleep(std::time::Duration::from_secs(2));
    }
    if !removed { return Err("The app still appears in the installed-app list. Its leftover data was not changed; wait for the uninstaller to finish, then refresh.".into()); }
    Ok(UninstallCleanupResult { remaining: find_leftovers(app) })
}

#[cfg(windows)]
fn find_registry_leftover(app: &ManagedApp) -> Option<Leftover> {
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WOW64_32KEY};
    use winreg::RegKey;
    let (prefix, key) = app.view.id.split_once('\\')?;
    let (hive_id, view) = match prefix {
        "HKCU" => (HKEY_CURRENT_USER, 0),
        "HKCU32" => (HKEY_CURRENT_USER, KEY_WOW64_32KEY),
        "HKLM" => (HKEY_LOCAL_MACHINE, 0),
        "HKLM32" => (HKEY_LOCAL_MACHINE, KEY_WOW64_32KEY),
        _ => return None,
    };
    if !key.starts_with(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\") { return None; }
    RegKey::predef(hive_id).open_subkey_with_flags(key, KEY_READ | view).ok()?;
    Some(Leftover {
        id: format!("registry:{prefix}\\{key}"),
        path: format!("Registry: {prefix}\\{key}"),
        bytes: 0,
        files: 0,
        target: LeftoverTarget::Registry { prefix: prefix.into(), key: key.into(), view },
    })
}

#[cfg(windows)]
fn registry_backup(hive: &str, key: &str, view: u32) -> Option<String> {
    use std::time::{SystemTime, UNIX_EPOCH};
    use std::os::windows::process::CommandExt;
    let root = std::env::var_os("LOCALAPPDATA").map(PathBuf::from)?.join("Varyn").join("RegistryBackups");
    fs::create_dir_all(&root).ok()?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    let safe: String = key.chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '_' }).take(80).collect();
    let view_label = if view & winreg::enums::KEY_WOW64_32KEY != 0 { "32" } else { "64" };
    let path = root.join(format!("{hive}_{view_label}_{stamp}_{safe}.reg"));
    let selector = format!("{hive}\\{key}");
    let mut command = Command::new("reg.exe");
    command.arg("export").arg(&selector).arg(&path).arg("/y");
    command.arg(if view & winreg::enums::KEY_WOW64_32KEY != 0 { "/reg:32" } else { "/reg:64" });
    let status = command.creation_flags(0x08000000).status().ok()?;
    (status.success() && path.metadata().is_ok()).then(|| path.to_string_lossy().into_owned())
}

#[cfg(windows)]
fn read_registered_icon(value: String) -> Option<String> {
    let value = value.trim().trim_matches('"');
    let path = value.rsplit_once(',').map_or(value, |(path, _)| path).trim_matches('"');
    let path = PathBuf::from(expand_icon_path(path));
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    let (mime, bytes) = match extension.as_str() {
        "ico" => ("image/x-icon", fs::read(path).ok()?),
        "png" => ("image/png", fs::read(path).ok()?),
        "svg" => ("image/svg+xml", fs::read(path).ok()?),
        #[cfg(windows)]
        "exe" | "dll" | "mun" => {
            let icon = icoextract_rs::IconExtractor::from_path(&path).ok()?.icon_by_index(0).ok()?.to_ico_bytes().ok()?;
            ("image/x-icon", icon)
        }
        _ => return None,
    };
    if bytes.len() > 2_000_000 { return None; }
    Some(format!("data:{mime};base64,{}", encode_base64(&bytes)))
}

#[cfg(windows)]
fn expand_icon_path(path: &str) -> String { expand_windows_environment(path) }
fn encode_base64(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(data.len().div_ceil(3) * 4);
    for chunk in data.chunks(3) {
        let a = chunk[0] as usize;
        let b = *chunk.get(1).unwrap_or(&0) as usize;
        let c = *chunk.get(2).unwrap_or(&0) as usize;
        out.push(TABLE[a >> 2] as char);
        out.push(TABLE[((a & 3) << 4) | (b >> 4)] as char);
        out.push(if chunk.len() > 1 { TABLE[((b & 15) << 2) | (c >> 6)] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[c & 63] as char } else { '=' });
    }
    out
}

#[cfg(target_os = "macos")]
fn mac_app_icon(app: &Path) -> Option<String> {
    let plist = fs::read_to_string(app.join("Contents/Info.plist")).ok()?;
    let key = plist.find("CFBundleIconFile")?;
    let tail = &plist[key..];
    let start = tail.find("<string>")? + "<string>".len();
    let end = tail[start..].find("</string>")? + start;
    let mut icon_name = tail[start..end].trim().to_string();
    if Path::new(&icon_name).extension().is_none() { icon_name.push_str(".icns"); }
    let resources = app.join("Contents/Resources");
    let icon_path = resources.join(&icon_name);
    let bytes = fs::read(&icon_path).ok().or_else(|| {
        fs::read_dir(&resources).ok()?.filter_map(Result::ok).map(|item| item.path()).find(|path| path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("icns"))).and_then(|path| fs::read(path).ok())
    })?;
    if bytes.len() > 5_000_000 || bytes.get(..4)? != b"icns" { return None; }
    let mut offset = 8usize;
    let mut pngs = Vec::new();
    while offset.checked_add(8)? <= bytes.len() {
        let kind = bytes.get(offset..offset + 4)?;
        let length = u32::from_be_bytes(bytes.get(offset + 4..offset + 8)?.try_into().ok()?) as usize;
        if length < 8 || offset.checked_add(length)? > bytes.len() { break; }
        let payload = &bytes[offset + 8..offset + length];
        if payload.starts_with(b"\x89PNG\r\n\x1a\n") { pngs.push((kind.to_vec(), payload.to_vec())); }
        offset += length;
    }
    pngs.sort_by(|a, b| b.0.cmp(&a.0));
    let png = pngs.first()?.1.as_slice();
    (png.len() <= 2_000_000).then(|| format!("data:image/png;base64,{}", encode_base64(png)))
}

#[cfg(target_os = "macos")]
fn mac_bundle_version(app: &Path) -> Option<String> {
    let plist = fs::read_to_string(app.join("Contents/Info.plist")).ok()?;
    for key in ["CFBundleShortVersionString", "CFBundleVersion"] {
        let marker = format!("<key>{key}</key>");
        let tail = plist.split_once(&marker)?.1;
        let start = tail.find("<string>")? + "<string>".len();
        let end = tail[start..].find("</string>")? + start;
        let value = tail[start..end].trim();
        if !value.is_empty() { return Some(value.to_string()); }
    }
    None
}
#[cfg(target_os = "linux")]
fn flatpak_icon(id: &str) -> Option<String> {
    let home = dirs_home()?;
    let roots = [home.join(".local/share/flatpak/exports/share/icons/hicolor"), PathBuf::from("/var/lib/flatpak/exports/share/icons/hicolor"), PathBuf::from("/usr/share/icons/hicolor")];
    for root in roots {
        for size in ["scalable/apps", "256x256/apps", "128x128/apps", "64x64/apps", "48x48/apps"] {
            for ext in ["png", "svg"] {
                let path = root.join(size).join(format!("{id}.{ext}"));
                if let Ok(bytes) = fs::read(path) {
                    if bytes.len() <= 2_000_000 {
                        let mime = if ext == "png" { "image/png" } else { "image/svg+xml" };
                        return Some(format!("data:{mime};base64,{}", encode_base64(&bytes)));
                    }
                }
            }
        }
    }
    None
}

fn name_terms(name: &str) -> Vec<String> {
    let mut terms = vec![name.to_string()];
    let lower = name.to_lowercase();
    if lower.contains("visual studio code") { terms.push("vscode".into()); }
    if lower.contains("google chrome") { terms.push("chrome".into()); }
    if lower.contains("mozilla firefox") { terms.push("firefox".into()); }
    if lower.contains("microsoft edge") { terms.push("edge".into()); }
    if lower.contains("microsoft teams") { terms.push("teams".into()); }
    terms
}

fn normalize(value: &str) -> String {
    value.chars().filter(|c| c.is_ascii_alphanumeric()).flat_map(char::to_lowercase).collect()
}

fn collect_matches(root: &Path, depth: usize, terms: &[String], out: &mut Vec<Leftover>, seen: &mut HashSet<PathBuf>, budget: &mut usize) {
    if depth > 2 || *budget >= 100_000 || out.len() >= 500 { return; }
    let Ok(items) = fs::read_dir(root) else { return; };
    for item in items.filter_map(Result::ok) {
        *budget += 1;
        let path = item.path();
        let Ok(kind) = item.file_type() else { continue; };
        if kind.is_symlink() { continue; }
        let name = path.file_name().and_then(|s| s.to_str()).unwrap_or_default();
        let normalized = normalize(name);
        // Deliberately require a normalized exact name match. Substring
        // matching confuses unrelated package folders (for example Store
        // package names containing a short desktop-app name).
        let matched = terms.contains(&normalized);
        if matched && seen.insert(path.clone()) {
            let (bytes, files) = tree_size(&path);
            let path_text = path.to_string_lossy().into_owned();
            out.push(Leftover { id: path_text.clone(), path: path_text, bytes, files, target: LeftoverTarget::FileSystem(path) });
        } else if kind.is_dir() && depth < 2 {
            collect_matches(&path, depth + 1, terms, out, seen, budget);
        }
        if *budget >= 100_000 || out.len() >= 500 { return; }
    }
}

fn tree_size(path: &Path) -> (u64, u64) {
    let Ok(metadata) = fs::symlink_metadata(path) else { return (0, 0); };
    if metadata.is_file() { return (metadata.len(), 1); }
    if !metadata.is_dir() || metadata.file_type().is_symlink() { return (0, 0); }
    let mut bytes = 0u64;
    let mut files = 0u64;
    let mut stack = vec![path.to_path_buf()];
    let mut budget = 0usize;
    while let Some(dir) = stack.pop() {
        let Ok(items) = fs::read_dir(dir) else { continue; };
        for item in items.filter_map(Result::ok) {
            budget += 1;
            if budget > 100_000 { return (bytes, files); }
            let Ok(kind) = item.file_type() else { continue; };
            if kind.is_symlink() { continue; }
            if kind.is_dir() { stack.push(item.path()); }
            else if kind.is_file() && let Ok(meta) = item.metadata() {
                bytes = bytes.saturating_add(meta.len()); files = files.saturating_add(1);
            }
        }
    }
    (bytes, files)
}

#[cfg(windows)]
fn data_roots() -> Vec<PathBuf> {
    ["APPDATA", "LOCALAPPDATA", "PROGRAMDATA"].into_iter().filter_map(std::env::var_os).map(PathBuf::from).collect()
}

#[cfg(target_os = "macos")]
fn data_roots() -> Vec<PathBuf> {
    let Some(home) = dirs_home() else { return Vec::new(); };
    let library = home.join("Library");
    ["Application Support", "Caches", "Preferences", "Logs", "Containers", "Group Containers", "Saved Application State"]
        .into_iter().map(|p| library.join(p)).collect()
}

#[cfg(target_os = "linux")]
fn data_roots() -> Vec<PathBuf> {
    let Some(home) = dirs_home() else { return Vec::new(); };
    [".config", ".cache", ".local/share", ".local/state", ".var/app"].into_iter().map(|p| home.join(p)).collect()
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn dirs_home() -> Option<PathBuf> {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from)
}

#[cfg(windows)]
fn run_windows_uninstaller(command_line: &str) -> Result<(), String> {
    use std::ffi::{c_void, OsString};
    use std::os::windows::ffi::{OsStrExt, OsStringExt};
    use std::os::windows::process::CommandExt;

    if command_line.trim().is_empty() { return Err("No registered uninstall command was found.".into()); }
    #[link(name = "shell32")]
    unsafe extern "system" { fn CommandLineToArgvW(cmd: *const u16, argc: *mut i32) -> *mut *mut u16; }
    #[link(name = "kernel32")]
    unsafe extern "system" { fn LocalFree(memory: *mut c_void) -> *mut c_void; }

    let wide: Vec<u16> = std::ffi::OsStr::new(command_line).encode_wide().chain(Some(0)).collect();
    let mut argc = 0;
    let argv = unsafe { CommandLineToArgvW(wide.as_ptr(), &mut argc) };
    if argv.is_null() || argc <= 0 { return Err("Could not read the registered uninstall command.".into()); }
    let parsed: Vec<OsString> = unsafe { std::slice::from_raw_parts(argv, argc as usize) }
        .iter().map(|arg| unsafe {
            let mut len = 0;
            while *(*arg).add(len) != 0 { len += 1; }
            OsString::from_wide(std::slice::from_raw_parts(*arg, len))
        }).collect();
    unsafe { LocalFree(argv.cast()); }
    let Some((program, args)) = parsed.split_first() else { return Err("Empty uninstall command.".into()); };
    let program = expand_windows_environment(program.to_string_lossy().as_ref());
    let mut args: Vec<OsString> = args.to_vec();
    if program.to_lowercase().ends_with("msiexec.exe") || program.eq_ignore_ascii_case("msiexec") {
        for arg in &mut args {
            let value = arg.to_string_lossy();
            if value.to_lowercase().starts_with("/i{") || value.to_lowercase().starts_with("/i {") {
                *arg = OsString::from(format!("/x{}", value[2..].trim_start()));
            }
        }
    }
    let status = Command::new(program).args(args).creation_flags(0x08000000).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err(format!("Uninstaller returned {status}")) }
}

#[cfg(windows)]
fn expand_windows_environment(value: &str) -> String {
    let mut result = String::new();
    let mut rest = value;
    while let Some(start) = rest.find('%') {
        result.push_str(&rest[..start]);
        let tail = &rest[start + 1..];
        let Some(end) = tail.find('%') else { result.push_str(&rest[start..]); return result; };
        let key = &tail[..end];
        if let Some(value) = std::env::var_os(key) { result.push_str(&value.to_string_lossy()); }
        else { result.push('%'); result.push_str(key); result.push('%'); }
        rest = &tail[end + 1..];
    }
    result.push_str(rest);
    result
}
