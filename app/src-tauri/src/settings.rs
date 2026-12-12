use std::fs;
use std::path::PathBuf;

use roomy_core::ScanOptions;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

/// Everything the user can change, saved as JSON between runs.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub one_file_system: bool,
    pub exclude: Vec<PathBuf>,
    pub min_duplicate_size: u64,
    /// Folders scanned lately, newest first.
    pub recent: Vec<PathBuf>,
    pub reports: Vec<ScanRecord>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanRecord {
    pub root: PathBuf,
    pub scanned_at: u64,
    pub seconds: f64,
    pub bytes: u64,
    pub files: u64,
    pub errors: u64,
    pub guarded: u64,
    pub entries: Vec<ScanEntry>,
    #[serde(default)]
    pub snapshot_id: Option<String>,
    #[serde(default)]
    pub snapshot_truncated: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanEntry {
    pub name: String,
    pub bytes: u64,
    pub files: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotEntry {
    pub path: String,
    pub kind: String,
    pub bytes: u64,
    pub files: u64,
    pub modified_at: u64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredSnapshot {
    pub entries: Vec<SnapshotEntry>,
    pub truncated: bool,
}

impl Default for Settings {
    fn default() -> Settings {
        let options = ScanOptions::recommended();
        Settings {
            one_file_system: options.one_file_system,
            exclude: options.exclude,
            min_duplicate_size: 1_000_000,
            recent: Vec::new(),
            reports: Vec::new(),
        }
    }
}

impl Settings {
    pub fn scan_options(&self) -> ScanOptions {
        ScanOptions {
            one_file_system: self.one_file_system,
            exclude: self.exclude.clone(),
            // Not saved: it depends on whether you've given Roomy Full
            // Disk Access, which can change between one scan and the next.
            guarded: roomy_core::scan::guarded_folders(),
        }
    }

    pub fn remember(&mut self, path: PathBuf) {
        self.recent.retain(|p| *p != path);
        self.recent.insert(0, path);
        self.recent.truncate(5);
    }

    pub fn record_scan(&mut self, report: ScanRecord) -> Vec<String> {
        self.reports.insert(0, report);
        // Keep enough history for seasonal comparisons while bounding the
        // settings file and snapshot directory.
        const MAX_REPORTS: usize = 100;
        if self.reports.len() > MAX_REPORTS {
            self.reports.drain(MAX_REPORTS..).filter_map(|r| r.snapshot_id).collect()
        } else {
            Vec::new()
        }
    }
}

fn snapshot_path(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    if id.is_empty() || !id.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return Err("Invalid scan snapshot id".into());
    }
    app.path().app_config_dir().map(|dir| dir.join("scan-snapshots").join(format!("{id}.json"))).map_err(|e| e.to_string())
}

pub fn save_snapshot(app: &AppHandle, id: &str, snapshot: &StoredSnapshot) -> Result<(), String> {
    let path = snapshot_path(app, id)?;
    if let Some(dir) = path.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    let bytes = serde_json::to_vec(snapshot).map_err(|e| e.to_string())?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, bytes).map_err(|e| e.to_string())?;
    fs::rename(temp, path).map_err(|e| e.to_string())
}

pub fn load_snapshot(app: &AppHandle, id: &str) -> Result<StoredSnapshot, String> {
    let path = snapshot_path(app, id)?;
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    serde_json::from_slice(&bytes).map_err(|e| e.to_string())
}

pub fn remove_snapshot(app: &AppHandle, id: &str) {
    if let Ok(path) = snapshot_path(app, id) { let _ = fs::remove_file(path); }
}

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("settings.json"))
}

/// Reads the settings file. A missing or broken file gives the defaults,
/// because nobody wants an app that won't start over a settings file.
pub fn load(app: &AppHandle) -> Settings {
    file(app)
        .and_then(|path| fs::read_to_string(path).ok())
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(app: &AppHandle, settings: &Settings) -> Result<(), String> {
    let path = file(app).ok_or("there's nowhere to save settings")?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| e.to_string())
}
