use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};
use sysinfo::{ProcessesToUpdate, System};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupFile { pub name: String, pub bytes: u64 }

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupGroup {
    pub id: String,
    pub bytes: u64,
    pub files: u64,
    pub needs_admin: bool,
    pub active_apps: Vec<String>,
    pub examples: Vec<CleanupFile>,
    #[serde(skip)]
    paths: Vec<PathBuf>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResult { pub bytes: u64, pub files: u64, pub failed: u64, pub locked: u64, pub locked_examples: Vec<String> }

#[derive(Clone, Default)]
pub struct Snapshot { pub groups: Vec<CleanupGroup> }

struct Plan { id: &'static str, roots: Vec<PathBuf>, days: u64, needs_admin: bool }

fn add_existing(out: &mut Vec<PathBuf>, path: PathBuf) {
    if let Ok(meta) = std::fs::symlink_metadata(&path)
        && meta.is_dir() && !meta.file_type().is_symlink() && !out.contains(&path)
    { out.push(path); }
}

fn plans() -> Vec<Plan> {
    let mut plans = Vec::new();
    let mut temp = Vec::new(); add_existing(&mut temp, std::env::temp_dir());
    plans.push(Plan { id: "temporary", roots: temp, days: 1, needs_admin: false });

    let home = std::env::var_os("HOME").map(PathBuf::from);
    #[cfg(windows)]
    let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
    #[cfg(not(windows))]
    let local = home.clone();

    let mut crash = Vec::new();
    if let Some(base) = &local { add_existing(&mut crash, base.join("CrashDumps")); }
    #[cfg(target_os = "macos")]
    if let Some(base) = &home { add_existing(&mut crash, base.join("Library/Logs/DiagnosticReports")); }
    plans.push(Plan { id: "crash", roots: crash, days: 14, needs_admin: false });

    let mut app_cache = Vec::new();
    if let Some(base) = &local {
        for rel in ["Discord/Cache", "Discord/Code Cache", "Discord/GPUCache", "Code/Cache", "Code/Code Cache", "Code/GPUCache", "Slack/Cache", "Slack/Code Cache", "Microsoft/Teams/Cache", "Microsoft/Teams/Code Cache", "Microsoft/Teams/GPUCache", "Spotify/Browser/Cache", "Zoom/data/Cache"] { add_existing(&mut app_cache, base.join(rel)); }
    }
    #[cfg(windows)]
    if let Some(base) = std::env::var_os("APPDATA").map(PathBuf::from) {
        for rel in ["discord/Cache", "discord/Code Cache", "discord/GPUCache", "Code/Cache", "Code/Code Cache", "Code/GPUCache", "Slack/Cache", "Slack/Code Cache", "Microsoft/Teams/Cache", "Microsoft/Teams/Code Cache", "Microsoft/Teams/GPUCache", "Spotify/Browser/Cache", "Zoom/data/Cache", "npm-cache", "Yarn/Cache"] { add_existing(&mut app_cache, base.join(rel)); }
    }
    if let Some(base) = &home {
        for rel in [".cache/discord", ".cache/Code/Cache", ".cache/Code/Code Cache", ".cache/Code/GPUCache", ".cache/Slack", ".cache/teams-for-linux", ".cache/spotify", ".cache/zoom", ".cache/BraveSoftware/Brave-Browser/Default/Cache", ".cache/opera", ".cache/thumbnails", ".cache/pip", ".cache/yarn", ".cargo/registry/cache"] { add_existing(&mut app_cache, base.join(rel)); }
        #[cfg(target_os = "macos")]
        for rel in ["Library/Caches/com.hnc.Discord", "Library/Caches/com.microsoft.VSCode", "Library/Caches/com.tinyspeck.slackmacgap", "Library/Caches/com.microsoft.teams2", "Library/Caches/com.spotify.client", "Library/Caches/us.zoom.xos", "Library/Application Support/Code/Cache", "Library/Application Support/Code/Code Cache", "Library/Application Support/Code/GPUCache"] { add_existing(&mut app_cache, base.join(rel)); }
        add_existing(&mut app_cache, base.join(".npm/_logs"));
    }
    plans.push(Plan { id: "app-cache", roots: app_cache, days: 7, needs_admin: false });

    let mut browser = Vec::new();
    if let Some(base) = &local {
        for rel in ["Google/Chrome/User Data", "Microsoft/Edge/User Data"] {
            let profiles = base.join(rel);
            if let Ok(entries) = std::fs::read_dir(profiles) {
                for entry in entries.flatten() { add_existing(&mut browser, entry.path().join("Cache/Cache_Data")); }
            }
        }
        let profiles = base.join("Mozilla/Firefox/Profiles");
        if let Ok(entries) = std::fs::read_dir(&profiles) {
            for entry in entries.flatten() { add_existing(&mut browser, entry.path().join("cache2")); }
        }
    }
    if let Some(base) = &home {
        for rel in [".cache/google-chrome", ".cache/microsoft-edge", ".cache/chromium", ".cache/BraveSoftware/Brave-Browser"] {
            if let Ok(entries) = std::fs::read_dir(base.join(rel)) {
                for entry in entries.flatten() { add_existing(&mut browser, entry.path().join("Cache")); }
            }
        }
        let profiles = base.join(".cache/mozilla/firefox");
        if let Ok(entries) = std::fs::read_dir(profiles) { for entry in entries.flatten() { add_existing(&mut browser, entry.path().join("cache2")); } }
        #[cfg(target_os = "macos")]
        for rel in ["Library/Application Support/Google/Chrome", "Library/Application Support/Microsoft Edge", "Library/Application Support/BraveSoftware/Brave-Browser"] {
            if let Ok(entries) = std::fs::read_dir(base.join(rel).join("User Data")) {
                for entry in entries.flatten() { add_existing(&mut browser, entry.path().join("Cache/Cache_Data")); }
            }
        }
        #[cfg(target_os = "macos")]
        add_existing(&mut browser, base.join("Library/Caches/com.apple.Safari"));
    }
    plans.push(Plan { id: "browser-cache", roots: browser, days: 7, needs_admin: false });

    let mut shader = Vec::new();
    if let Some(base) = &local {
        for rel in ["D3DSCache", "NVIDIA/ComputeCache", "NVIDIA/GLCache", "NVIDIA/DXCache", "AMD/DxCache", "Intel/ShaderCache"] { add_existing(&mut shader, base.join(rel)); }
    }
    if let Some(base) = &home {
        for rel in [".cache/mesa_shader_cache", ".cache/nvidia/GLCache", ".cache/nvidia/ComputeCache"] { add_existing(&mut shader, base.join(rel)); }
        #[cfg(target_os = "macos")]
        add_existing(&mut shader, base.join("Library/Caches/com.apple.Metal"));
    }
    plans.push(Plan { id: "shader-cache", roots: shader, days: 7, needs_admin: false });

    #[cfg(windows)]
    {
        let windows = std::env::var_os("WINDIR").map(PathBuf::from).unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
        let update = windows.join("SoftwareDistribution/Download");
        plans.push(Plan { id: "update-leftovers", roots: if update.is_dir() { vec![update] } else { Vec::new() }, days: 30, needs_admin: !is_elevated() });
    }
    plans
}

#[cfg(windows)]
fn is_elevated() -> bool {
    #[link(name = "shell32")]
    unsafe extern "system" { fn IsUserAnAdmin() -> i32; }
    unsafe { IsUserAnAdmin() != 0 }
}

fn collect(root: &Path, dir: &Path, cutoff: SystemTime, depth: usize, files: &mut Vec<(PathBuf, u64)>) {
    if depth > 24 || files.len() >= 150_000 { return; }
    let Ok(entries) = std::fs::read_dir(dir) else { return; };
    for entry in entries.flatten() {
        if files.len() >= 150_000 { break; }
        let path = entry.path();
        let Ok(meta) = std::fs::symlink_metadata(&path) else { continue; };
        if meta.file_type().is_symlink() { continue; }
        if meta.is_dir() { collect(root, &path, cutoff, depth + 1, files); }
        else if meta.is_file() && is_stale(&meta, cutoff) && path.starts_with(root) {
            files.push((path, meta.len()));
        }
    }
}

fn is_stale(meta: &std::fs::Metadata, cutoff: SystemTime) -> bool {
    stale_by_timestamps(meta.modified().ok(), meta.accessed().ok(), cutoff)
}

fn stale_by_timestamps(modified: Option<SystemTime>, accessed: Option<SystemTime>, cutoff: SystemTime) -> bool {
    modified.is_some_and(|modified| modified < cutoff)
        && accessed.map(|accessed| accessed < cutoff).unwrap_or(true)
}

fn running_process_names() -> HashSet<String> {
    let Ok(mut system) = System::new() else { return HashSet::new(); };
    system.refresh_processes(ProcessesToUpdate::All, true);
    system.processes().values().map(|process| {
        let name = process.name().to_string_lossy().to_ascii_lowercase();
        name.strip_suffix(".exe").unwrap_or(&name).to_string()
    }).collect()
}

fn active_app_names(group_id: &str, processes: &HashSet<String>) -> Vec<String> {
    let candidates: &[(&str, &[&str])] = match group_id {
        "app-cache" => &[("Discord", &["discord"]), ("VS Code", &["code"]), ("Slack", &["slack"]), ("Teams", &["teams", "ms-teams"]), ("Spotify", &["spotify"]), ("Zoom", &["zoom"]), ("npm", &["npm"]), ("Yarn", &["yarn"])],
        "browser-cache" => &[("Chrome", &["chrome", "google chrome"]), ("Edge", &["msedge", "microsoft edge"]), ("Firefox", &["firefox"]), ("Brave", &["brave", "brave browser"]), ("Chromium", &["chromium"]), ("Opera", &["opera"]), ("Safari", &["safari"])],
        _ => return Vec::new(),
    };
    candidates.iter().filter_map(|(label, names)| {
        processes.iter().any(|process| names.contains(&process.as_str())).then_some((*label).to_string())
    }).collect()
}

pub fn scan() -> Snapshot {
    let now = SystemTime::now();
    let processes = running_process_names();
    let mut groups = Vec::new();
    for plan in plans() {
        let mut paths = Vec::new();
        let cutoff = now.checked_sub(Duration::from_secs(plan.days * 86_400)).unwrap_or(SystemTime::UNIX_EPOCH);
        for root in &plan.roots { collect(root, root, cutoff, 0, &mut paths); }
        if paths.is_empty() && !plan.needs_admin { continue; }
        let bytes = paths.iter().map(|(_, n)| *n).sum();
        let mut examples: Vec<_> = paths.iter().map(|(p, n)| CleanupFile { name: p.file_name().unwrap_or_default().to_string_lossy().into_owned(), bytes: *n }).collect();
        examples.sort_by_key(|f| std::cmp::Reverse(f.bytes)); examples.truncate(5);
        let active_apps = active_app_names(plan.id, &processes);
        groups.push(CleanupGroup { id: plan.id.into(), bytes, files: paths.len() as u64, needs_admin: plan.needs_admin, active_apps, examples, paths: paths.into_iter().map(|(p, _)| p).collect() });
    }
    Snapshot { groups }
}

pub fn delete(snapshot: &Snapshot, selected: &[String], mode: &str) -> Result<CleanupResult, String> {
    if mode != "recycle" && mode != "permanent" {
        return Err("Unknown cleanup deletion mode".into());
    }
    let mut result = CleanupResult { bytes: 0, files: 0, failed: 0, locked: 0, locked_examples: Vec::new() };
    for group in snapshot.groups.iter().filter(|g| selected.contains(&g.id) && !g.needs_admin) {
        for path in &group.paths {
            let Ok(meta) = std::fs::symlink_metadata(path) else { continue; };
            if !meta.is_file() || meta.file_type().is_symlink() { result.failed += 1; continue; }
            let mut locked_error = false;
            let outcome: Result<(), String> = if mode == "recycle" {
                trash::delete(path).map_err(|error| {
                    locked_error = is_locked_trash_error(&error);
                    error.to_string()
                })
            } else {
                std::fs::remove_file(path).map_err(|error| {
                    locked_error = is_locked_io_error(&error);
                    error.to_string()
                })
            };
            match outcome {
                Ok(()) => { result.files += 1; result.bytes += meta.len(); }
                Err(_) => {
                    result.failed += 1;
                    if locked_error {
                        result.locked += 1;
                        if result.locked_examples.len() < 8 {
                            result.locked_examples.push(path.file_name().unwrap_or_default().to_string_lossy().into_owned());
                        }
                    }
                },
            }
        }
    }
    Ok(result)
}


fn is_locked_code(code: i32) -> bool {
    #[cfg(windows)]
    { matches!(code, 32 | 33) }
    #[cfg(unix)]
    { matches!(code, 16 | 26) }
    #[cfg(not(any(windows, unix)))]
    { let _ = code; false }
}

fn is_locked_io_error(error: &std::io::Error) -> bool {
    error.kind() == std::io::ErrorKind::WouldBlock || error.raw_os_error().is_some_and(is_locked_code)
}

fn is_locked_trash_error(error: &trash::Error) -> bool {
    match error {
        trash::Error::Os { code, .. } => is_locked_code(*code),
        other => {
            let message = other.to_string().to_ascii_lowercase();
            message.contains("resource busy") || message.contains("text file busy") || message.contains("sharing violation") || message.contains("being used by another process")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::stale_by_timestamps;
    use std::time::{Duration, SystemTime};

    #[test]
    fn cache_file_must_be_old_and_not_recently_accessed() {
        let now = SystemTime::now();
        let cutoff = now - Duration::from_secs(7 * 86_400);
        let old = cutoff - Duration::from_secs(1);
        assert!(stale_by_timestamps(Some(old), Some(old), cutoff));
        assert!(!stale_by_timestamps(Some(old), Some(now), cutoff));
        assert!(!stale_by_timestamps(Some(now), Some(old), cutoff));
        assert!(!stale_by_timestamps(None, Some(old), cutoff));
    }
}
