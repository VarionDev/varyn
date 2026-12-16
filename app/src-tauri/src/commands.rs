//! The commands the user interface can call. Each one is a plain Rust
//! function; `#[tauri::command]` does the work of turning JSON from the
//! web page into arguments, and the return value back into JSON.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::Ordering;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use roomy_core::kinds::{self, Category, CategoryTotal};
use roomy_core::treemap::{self, Layout};
use roomy_core::{Kind, NodeId, Progress, Tree, dupes, junk};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_opener::OpenerExt;

use crate::AppState;
use crate::menu::MenuState;
use crate::settings::{self, ScanEntry, ScanRecord, Settings};

/// A file or folder, as the user interface sees it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeView {
    id: NodeId,
    name: String,
    size: u64,
    modified_at: u64,
    files: u64,
    kind: Kind,
    category: Category,
    unreadable: bool,
    has_children: bool,
}

impl NodeView {
    fn new(tree: &Tree, id: NodeId) -> NodeView {
        let node = &tree[id];
        NodeView {
            id,
            name: node.display_name(),
            size: node.size,
            modified_at: node.modified_at,
            files: node.files,
            kind: node.kind,
            category: Category::of(tree, id),
            unreadable: node.unreadable,
            has_children: !node.children.is_empty(),
        }
    }
}

/// Runs `f` on the current scan, or says there isn't one.
fn with_tree<T>(state: &AppState, f: impl FnOnce(&Tree) -> Result<T, String>) -> Result<T, String> {
    let tree = state.tree.read().unwrap();
    let tree = tree.as_ref().ok_or("nothing has been scanned yet")?;
    f(tree)
}

/// The same, for commands that change the tree.
fn with_tree_mut<T>(
    state: &AppState,
    f: impl FnOnce(&mut Tree) -> Result<T, String>,
) -> Result<T, String> {
    let mut tree = state.tree.write().unwrap();
    let tree = tree.as_mut().ok_or("nothing has been scanned yet")?;
    f(tree)
}

fn check(tree: &Tree, id: NodeId) -> Result<(), String> {
    if tree.contains(id) {
        Ok(())
    } else {
        Err("that isn't there any more".into())
    }
}

#[derive(Serialize)]
pub struct Disk {
    name: String,
    mount: PathBuf,
    total: u64,
    available: u64,
}

#[derive(Serialize)]
pub struct Places {
    home: Option<PathBuf>,
    disks: Vec<Disk>,
    recent: Vec<PathBuf>,
}

/// A folder named on the command line, as in `roomy-app ~/Code`.
#[tauri::command]
pub fn launch_path() -> Option<PathBuf> {
    std::env::args_os()
        .skip(1)
        .map(PathBuf::from)
        .find(|path| path.is_dir())
}

/// Somewhere to start: the home folder, the disks, and recent scans.
#[tauri::command]
pub fn places(app: AppHandle) -> Places {
    // If we can't list the disks, the start screen just doesn't show them.
    let disks = sysinfo::Disks::new_with_refreshed_list()
        .map(|disks| {
            disks
                .iter()
                .filter(|d| {
                    let mount = d.mount_point();
                    d.total_space() > 1_000_000_000
                        && !mount.starts_with("/System/Volumes")
                        && !mount.starts_with("/boot")
                        && !mount.starts_with("/snap")
                })
                .map(|d| Disk {
                    name: d.name().to_string_lossy().into_owned(),
                    mount: d.mount_point().to_path_buf(),
                    total: d.total_space(),
                    available: d.available_space(),
                })
                .collect()
        })
        .unwrap_or_default();
    Places {
        home: app.path().home_dir().ok(),
        disks,
        recent: settings::load(&app).recent,
    }
}

#[derive(Clone, Serialize)]
struct ProgressView {
    files: u64,
    bytes: u64,
    errors: u64,
    current: String,
    seconds: f64,
}

impl ProgressView {
    fn new(progress: &Progress, started: Instant) -> ProgressView {
        ProgressView {
            files: progress.files(),
            bytes: progress.bytes(),
            errors: progress.errors(),
            current: progress.current().display().to_string(),
            seconds: started.elapsed().as_secs_f64(),
        }
    }
}

/// What a finished scan sends back to the window.
#[derive(Serialize)]
pub struct ScanSummary {
    root: NodeView,
    /// How long the scan took.
    seconds: f64,
    /// Things we weren't allowed to read.
    errors: u64,
    /// Folders we didn't look inside, to spare you a popup for each app.
    guarded: u64,
}

/// Scans a folder. While it runs, the window gets a `scan-progress` event
/// ten times a second.
#[tauri::command]
pub async fn scan(app: AppHandle, path: PathBuf) -> Result<ScanSummary, String> {
    let options = settings::load(&app).scan_options();
    let progress = Arc::new(Progress::new());
    *app.state::<AppState>().progress.lock().unwrap() = Some(progress.clone());

    // Scanning takes a while and blocks the thread it's on, so it goes on a
    // thread of its own, away from the ones Tauri uses to answer the window.
    let handle = app.clone();
    let root = path.clone();
    let started = Instant::now();
    let (result, seconds, errors, guarded) = tauri::async_runtime::spawn_blocking(move || {
        thread::scope(|s| {
            let scanner = s.spawn(|| {
                let tree = roomy_core::scan(&root, &options, &progress);
                (tree, started.elapsed().as_secs_f64())
            });
            while !scanner.is_finished() {
                handle
                    .emit("scan-progress", ProgressView::new(&progress, started))
                    .ok();
                thread::sleep(Duration::from_millis(100));
            }
            let (tree, seconds) = scanner.join().unwrap();
            (tree, seconds, progress.errors(), progress.guarded())
        })
    })
    .await
    .map_err(|e| e.to_string())?;

    let state = app.state::<AppState>();
    *state.progress.lock().unwrap() = None;
    let tree = result.map_err(|e| e.to_string())?;
    let summary = ScanSummary {
        root: NodeView::new(&tree, tree.root()),
        seconds,
        errors,
        guarded,
    };
    let root_node = &tree[tree.root()];
    const MAX_SNAPSHOT_ENTRIES: usize = 1_000_000;
    let mut snapshot_entries = Vec::new();
    let mut snapshot_truncated = false;
    for id in tree.descendants(tree.root()) {
        if snapshot_entries.len() >= MAX_SNAPSHOT_ENTRIES {
            snapshot_truncated = true;
            break;
        }
        let node = &tree[id];
        let full_path = tree.path(id);
        let relative = full_path.strip_prefix(&path).unwrap_or(full_path.as_path()).to_string_lossy().replace('\\', "/");
        snapshot_entries.push(settings::SnapshotEntry {
            path: relative,
            kind: match node.kind { Kind::Dir => "folder", Kind::File => "file", Kind::Symlink => "symlink", Kind::Other => "other" }.into(),
            bytes: node.size,
            files: node.files,
            modified_at: node.modified_at,
        });
    }
    let snapshot_id = SystemTime::now().duration_since(UNIX_EPOCH).ok().map(|d| d.as_nanos().to_string());
    let snapshot_id = snapshot_id.filter(|id| settings::save_snapshot(&app, id, &settings::StoredSnapshot { entries: snapshot_entries, truncated: snapshot_truncated }).is_ok());
    let report = ScanRecord {
        root: path.clone(),
        scanned_at: SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs(),
        seconds,
        bytes: root_node.size,
        files: root_node.files,
        errors,
        guarded,
        entries: root_node.children.iter().map(|&id| ScanEntry { name: tree[id].display_name(), bytes: tree[id].size, files: tree[id].files }).collect(),
        snapshot_id,
        snapshot_truncated,
    };
    *state.tree.write().unwrap() = Some(tree);

    // Load the settings again, in case they changed while we were busy.
    let mut settings = settings::load(&app);
    settings.remember(path);
    let expired_snapshots = settings.record_scan(report);
    settings::save(&app, &settings).ok();
    for id in expired_snapshots { settings::remove_snapshot(&app, &id); }
    Ok(summary)
}

/// Opens the Full Disk Access page of System Settings, where you can let
/// Roomy see every app's data without being asked about each one.
#[tauri::command]
pub fn full_disk_access() -> Result<(), String> {
    std::process::Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cancel_scan(state: State<AppState>) {
    if let Some(progress) = state.progress.lock().unwrap().as_ref() {
        progress.cancel();
    }
}

#[derive(Serialize)]
pub struct FolderView {
    node: NodeView,
    path: PathBuf,
    /// From the scanned folder down to this one.
    ancestors: Vec<NodeView>,
    children: Vec<NodeView>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FindFile {
    node: NodeView,
    path: PathBuf,
}

/// Everything the window needs to show one folder. Leave out `id` for the
/// folder that was scanned.
#[tauri::command]
pub fn folder(state: State<AppState>, id: Option<NodeId>) -> Result<FolderView, String> {
    with_tree(&state, |tree| {
        let id = id.unwrap_or(tree.root());
        check(tree, id)?;
        Ok(FolderView {
            node: NodeView::new(tree, id),
            path: tree.path(id),
            ancestors: tree
                .ancestors(id)
                .into_iter()
                .map(|a| NodeView::new(tree, a))
                .collect(),
            children: tree[id]
                .children
                .iter()
                .map(|&c| NodeView::new(tree, c))
                .collect(),
        })
    })
}

#[tauri::command]
pub fn find_files(
    state: State<AppState>,
    folder_id: NodeId,
    query: String,
    category: String,
    min_size: u64,
    modified_before: u64,
) -> Result<Vec<FindFile>, String> {
    with_tree(&state, |tree| {
        if !tree.contains(folder_id) { return Err("that folder isn't in the current scan".into()); }
        let query = query.to_lowercase();
        let mut found = Vec::new();
        for id in tree.descendants(folder_id) {
            let node = &tree[id];
            if node.kind == Kind::Dir || node.size < min_size ||
                (modified_before > 0 && (node.modified_at == 0 || node.modified_at >= modified_before)) ||
                (!query.is_empty() && !node.display_name().to_lowercase().contains(&query))
            { continue; }
            let kind = Category::of(tree, id);
            if category != "all" && format!("{kind:?}").to_lowercase() != category { continue; }
            found.push(FindFile { node: NodeView::new(tree, id), path: tree.path(id) });
        }
        found.sort_by_key(|item| std::cmp::Reverse(item.node.size));
        found.truncate(500_000);
        Ok(found)
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TileView {
    id: NodeId,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    depth: u32,
    name: String,
    size: u64,
    category: Category,
    has_children: bool,
}

/// Lays out a treemap of a folder for a canvas `width` by `height` pixels.
#[tauri::command]
pub fn treemap(
    state: State<AppState>,
    id: NodeId,
    width: f64,
    height: f64,
) -> Result<Vec<TileView>, String> {
    with_tree(&state, |tree| {
        check(tree, id)?;
        let tiles = treemap::layout(tree, id, width, height, &Layout::default());
        Ok(tiles
            .into_iter()
            .map(|t| {
                let node = &tree[t.id];
                TileView {
                    id: t.id,
                    x: t.rect.x,
                    y: t.rect.y,
                    w: t.rect.w,
                    h: t.rect.h,
                    depth: t.depth,
                    name: node.display_name(),
                    size: node.size,
                    category: Category::of(tree, t.id),
                    has_children: !node.children.is_empty(),
                }
            })
            .collect())
    })
}

#[tauri::command]
pub fn categories(state: State<AppState>, id: NodeId) -> Result<Vec<CategoryTotal>, String> {
    with_tree(&state, |tree| {
        check(tree, id)?;
        Ok(kinds::totals(tree, id))
    })
}

/// Shows a file or folder in Finder, Explorer or the file manager.
#[tauri::command]
pub fn reveal(app: AppHandle, state: State<AppState>, id: NodeId) -> Result<(), String> {
    let path = with_tree(&state, |tree| {
        check(tree, id)?;
        Ok(tree.path(id))
    })?;
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|e| e.to_string())
}

/// Opens a file with whatever app normally opens it.
#[tauri::command]
pub fn open_item(app: AppHandle, state: State<AppState>, id: NodeId) -> Result<(), String> {
    let path = with_tree(&state, |tree| {
        check(tree, id)?;
        Ok(tree.path(id))
    })?;
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Puts the full path of a file or folder on the clipboard.
#[tauri::command]
pub fn copy_path(app: AppHandle, state: State<AppState>, id: NodeId) -> Result<(), String> {
    let path = with_tree(&state, |tree| {
        check(tree, id)?;
        Ok(tree.path(id))
    })?;
    app.clipboard()
        .write_text(path.to_string_lossy())
        .map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct TrashResult {
    freed: u64,
    failed: Vec<String>,
}

#[derive(Clone, Serialize)]
struct TrashProgress {
    done: usize,
    total: usize,
    bytes: u64,
}

/// How many things to hand the Trash at once. On a Mac each batch is one
/// request to the Finder, which takes about the same time for one file as
/// for a hundred, so batching is what makes deleting thousands quick.
const TRASH_BATCH: usize = 100;

/// Moves things to the Trash and takes them out of the tree. While it runs,
/// the window gets a `trash-progress` event after each batch.
#[tauri::command]
pub async fn trash(app: AppHandle, ids: Vec<NodeId>) -> Result<TrashResult, String> {
    app.state::<AppState>()
        .stop_trash
        .store(false, Ordering::Relaxed);
    // Work out what to delete, then let go of the tree while the slow part
    // runs, so the window can carry on drawing.
    let items: Vec<(NodeId, PathBuf, u64)> = with_tree(&app.state::<AppState>(), |tree| {
        let picked: HashSet<NodeId> = ids.iter().copied().collect();
        Ok(ids
            .iter()
            .copied()
            // Skip anything already gone, and anything inside a folder
            // that's going too: it goes to the Trash with its folder.
            .filter(|&id| tree.contains(id) && id != tree.root())
            .filter(|&id| !tree.ancestors(id).iter().any(|a| picked.contains(a)))
            .map(|id| (id, tree.path(id), tree[id].size))
            .filter(|(_, path, _)| !is_protected_delete_path(path))
            .collect())
    })?;

    let handle = app.clone();
    let paths: Vec<(PathBuf, u64)> = items.iter().map(|(_, p, s)| (p.clone(), *s)).collect();
    let failed = tauri::async_runtime::spawn_blocking(move || {
        let total = paths.len();
        let (mut done, mut bytes) = (0, 0);
        let mut failed = Vec::new();
        for batch in paths.chunks(TRASH_BATCH) {
            if handle
                .state::<AppState>()
                .stop_trash
                .load(Ordering::Relaxed)
            {
                break;
            }
            let batch_paths: Vec<&PathBuf> = batch.iter().map(|(p, _)| p).collect();
            if trash::delete_all(&batch_paths).is_err() {
                // Something in this batch went wrong. Go through it one at a
                // time to find out what.
                for path in batch_paths {
                    if path.symlink_metadata().is_ok()
                        && let Err(e) = trash::delete(path)
                    {
                        failed.push(format!("{}: {e}", path.display()));
                    }
                }
            }
            done += batch.len();
            bytes += batch.iter().map(|(_, s)| s).sum::<u64>();
            handle
                .emit("trash-progress", TrashProgress { done, total, bytes })
                .ok();
        }
        failed
    })
    .await
    .map_err(|e| e.to_string())?;

    // Take out of the tree whatever really left the disk.
    with_tree_mut(&app.state::<AppState>(), |tree| {
        let mut freed = 0;
        for (id, path, _) in items {
            // A new scan may have replaced the tree while we were busy.
            if tree.contains(id) && tree.path(id) == path && path.symlink_metadata().is_err() {
                freed += tree.remove(id);
            }
        }
        Ok(TrashResult { freed, failed })
    })
}

fn is_protected_delete_path(path: &std::path::Path) -> bool {
    let Ok(path) = fs::canonicalize(path) else { return true; };
    if let Some(home) = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from).and_then(|p| fs::canonicalize(p).ok()) && path == home { return true; }
    #[cfg(windows)]
    {
        for key in ["WINDIR", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"] {
            if let Some(root) = std::env::var_os(key).map(PathBuf::from).and_then(|p| fs::canonicalize(p).ok()) && path.starts_with(root) { return true; }
        }
        if path.parent().is_none() { return true; }
    }
    #[cfg(target_os = "macos")]
    for root in ["/System", "/Library", "/usr", "/bin", "/sbin", "/etc", "/private/var"] { if path.starts_with(root) { return true; } }
    #[cfg(target_os = "linux")]
    for root in ["/boot", "/dev", "/etc", "/lib", "/lib64", "/proc", "/root", "/run", "/sbin", "/sys", "/usr", "/var"] { if path.starts_with(root) { return true; } }
    false
}

/// Stops a move to the Trash after the batch it's on. What has gone
/// already stays in the Trash.
#[tauri::command]
pub fn cancel_trash(state: State<AppState>) {
    state.stop_trash.store(true, Ordering::Relaxed);
}

#[derive(Serialize)]
pub struct JunkView {
    id: NodeId,
    name: String,
    description: String,
    size: u64,
    path: PathBuf,
}

/// Developer junk anywhere in the scan, biggest first.
#[tauri::command]
pub fn junk(state: State<AppState>) -> Result<Vec<JunkView>, String> {
    with_tree(&state, |tree| {
        Ok(junk::find(tree, tree.root(), &junk::detectors())
            .into_iter()
            .map(|j| JunkView {
                path: tree.path(j.id),
                id: j.id,
                name: j.name,
                description: j.description,
                size: j.size,
            })
            .collect())
    })
}

#[derive(Serialize)]
pub struct Copy {
    id: NodeId,
    path: PathBuf,
}

#[derive(Serialize)]
pub struct DuplicateView {
    size: u64,
    wasted: u64,
    copies: Vec<Copy>,
}

/// Files that are exact copies of each other. This reads the files, so it
/// runs on its own thread like the scan.
#[tauri::command]
pub async fn duplicates(app: AppHandle) -> Result<Vec<DuplicateView>, String> {
    let min_size = settings::load(&app).min_duplicate_size;
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<AppState>();
        with_tree(&state, |tree| {
            Ok(dupes::find(tree, tree.root(), min_size)
                .into_iter()
                .take(500)
                .map(|g| DuplicateView {
                    size: g.size,
                    wasted: g.wasted(),
                    copies: g
                        .ids
                        .iter()
                        .map(|&id| Copy {
                            id,
                            path: tree.path(id),
                        })
                        .collect(),
                })
                .collect())
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Settings {
    settings::load(&app)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: Settings) -> Result<(), String> {
    settings::save(&app, &settings)
}

#[tauri::command]
pub fn scan_history(app: AppHandle) -> Vec<ScanRecord> { settings::load(&app).reports }

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanChange {
    state: String,
    path: String,
    entry_kind: String,
    before_bytes: Option<u64>,
    after_bytes: Option<u64>,
    before_modified_at: Option<u64>,
    after_modified_at: Option<u64>,
    delta_bytes: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanDiff {
    added: u64,
    removed: u64,
    changed: u64,
    size_delta: i64,
    changes: Vec<ScanChange>,
    truncated: bool,
}

fn compare_snapshots(app: &AppHandle, newer_id: &str, older_id: &str, max_changes: Option<usize>) -> Result<ScanDiff, String> {
    if newer_id == older_id { return Err("Choose two different scans".into()); }
    let newer = settings::load_snapshot(app, newer_id)?;
    let older = settings::load_snapshot(app, older_id)?;
    let reports = settings::load(app).reports;
    let newer_report = reports.iter().find(|r| r.snapshot_id.as_deref() == Some(newer_id)).ok_or("Scan report not found")?;
    let older_report = reports.iter().find(|r| r.snapshot_id.as_deref() == Some(older_id)).ok_or("Scan report not found")?;
    // Snapshot paths are relative to each scan root, so separate folders or
    // disks can be compared by their relative structure as well.
    let newer_bytes = newer_report.bytes;
    let older_bytes = older_report.bytes;
    let older_by_path: HashMap<&str, &settings::SnapshotEntry> = older.entries.iter().map(|e| (e.path.as_str(), e)).collect();
    let newer_by_path: HashMap<&str, &settings::SnapshotEntry> = newer.entries.iter().map(|e| (e.path.as_str(), e)).collect();
    let mut added = 0;
    let mut removed = 0;
    let mut changed = 0;
    let mut changes = Vec::new();
    for entry in &newer.entries {
        if let Some(previous) = older_by_path.get(entry.path.as_str()) {
            if entry.bytes != previous.bytes || entry.files != previous.files || entry.modified_at != previous.modified_at {
                changed += 1;
                changes.push(ScanChange { state: "changed".into(), path: entry.path.clone(), entry_kind: entry.kind.clone(), before_bytes: Some(previous.bytes), after_bytes: Some(entry.bytes), before_modified_at: Some(previous.modified_at), after_modified_at: Some(entry.modified_at), delta_bytes: (entry.bytes as i128 - previous.bytes as i128).clamp(i64::MIN as i128, i64::MAX as i128) as i64 });
            }
        } else {
            added += 1;
            changes.push(ScanChange { state: "added".into(), path: entry.path.clone(), entry_kind: entry.kind.clone(), before_bytes: None, after_bytes: Some(entry.bytes), before_modified_at: None, after_modified_at: Some(entry.modified_at), delta_bytes: entry.bytes.min(i64::MAX as u64) as i64 });
        }
    }
    for entry in &older.entries {
        if !newer_by_path.contains_key(entry.path.as_str()) {
            removed += 1;
            changes.push(ScanChange { state: "removed".into(), path: entry.path.clone(), entry_kind: entry.kind.clone(), before_bytes: Some(entry.bytes), after_bytes: None, before_modified_at: Some(entry.modified_at), after_modified_at: None, delta_bytes: -(entry.bytes.min(i64::MAX as u64) as i64) });
        }
    }
    changes.sort_by_key(|c| std::cmp::Reverse(c.delta_bytes.unsigned_abs()));
    let was_capped = max_changes.is_some_and(|limit| changes.len() > limit);
    if let Some(limit) = max_changes { changes.truncate(limit); }
    let size_delta = (newer_bytes as i128 - older_bytes as i128).clamp(i64::MIN as i128, i64::MAX as i128) as i64;
    Ok(ScanDiff { added, removed, changed, size_delta, changes, truncated: newer.truncated || older.truncated || was_capped })
}

#[tauri::command]
pub fn compare_scans(app: AppHandle, newer_id: String, older_id: String) -> Result<ScanDiff, String> {
    compare_snapshots(&app, &newer_id, &older_id, Some(50_000))
}

#[tauri::command]
pub fn export_scan_comparison(app: AppHandle, newer_id: String, older_id: String, path: PathBuf) -> Result<(), String> {
    fn csv(s: &str) -> String { format!("\"{}\"", s.replace('"', "\"\"")) }
    let diff = compare_snapshots(&app, &newer_id, &older_id, None)?;
    let complete = !diff.truncated;
    let mut out = String::from("\u{feff}change,path,type,before_bytes,after_bytes,before_modified_unix,after_modified_unix,delta_bytes,comparison_complete\n");
    out.push_str(&format!("metadata,comparison_complete,,,,,,,{complete}\n"));
    for change in diff.changes {
        out.push_str(&format!("{},{},{},{},{},{},{},{},{}\n", change.state, csv(&change.path), change.entry_kind, change.before_bytes.map_or(String::new(), |v| v.to_string()), change.after_bytes.map_or(String::new(), |v| v.to_string()), change.before_modified_at.map_or(String::new(), |v| v.to_string()), change.after_modified_at.map_or(String::new(), |v| v.to_string()), change.delta_bytes, complete));
    }
    fs::write(path, out).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_scan_history(app: AppHandle, path: PathBuf) -> Result<(), String> {
    fn csv(s: &str) -> String { format!("\"{}\"", s.replace('"', "\"\"")) }
    let reports = settings::load(&app).reports;
    let mut out = String::from("\u{feff}root,scanned_at_unix,seconds,total_bytes,total_files,errors,guarded,entry_name,entry_bytes,entry_files\n");
    for r in reports { for e in r.entries {
      out.push_str(&format!("{},{},{},{},{},{},{},{},{},{}\n", csv(&r.root.to_string_lossy()), r.scanned_at, r.seconds, r.bytes, r.files, r.errors, r.guarded, csv(&e.name), e.bytes, e.files));
    }}
    fs::write(path, out).map_err(|e| e.to_string())
}

/// Greys out the menu items that don't make sense right now.
#[tauri::command]
pub fn menu_state(menu: State<MenuState>, scanned: bool, picked: bool) {
    menu.update(scanned, picked);
}

#[tauri::command]
pub fn set_menu_language(app: AppHandle, menu: State<MenuState>, language: String) -> Result<(), String> {
    let (native_menu, next_state) = crate::menu::build(&app, &language).map_err(|e| e.to_string())?;
    app.set_menu(native_menu).map_err(|e| e.to_string())?;
    menu.replace(next_state);
    Ok(())
}

#[tauri::command]
pub async fn cleanup_scan(app: AppHandle) -> Result<Vec<crate::cleanup::CleanupGroup>, String> {
    let snapshot = tauri::async_runtime::spawn_blocking(crate::cleanup::scan).await.map_err(|e| e.to_string())?;
    let groups = snapshot.groups.clone();
    *app.state::<AppState>().cleanup_snapshot.lock().unwrap() = Some(snapshot);
    Ok(groups)
}

#[tauri::command]
pub async fn cleanup_delete(app: AppHandle, selected: Vec<String>, mode: String) -> Result<crate::cleanup::CleanupResult, String> {
    let snapshot = app.state::<AppState>().cleanup_snapshot.lock().unwrap().clone().ok_or("scan for cleanup candidates first")?;
    tauri::async_runtime::spawn_blocking(move || crate::cleanup::delete(&snapshot, &selected, &mode)).await.map_err(|e| e.to_string())?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppLeftoverDeleteResult {
    bytes: u64,
    files: u64,
    failed: u64,
    registry_removed: u64,
    remaining: Vec<crate::uninstaller::Leftover>,
}

#[tauri::command]
pub async fn installed_apps(state: State<'_, AppState>) -> Result<Vec<crate::uninstaller::InstalledApp>, String> {
    let apps = tauri::async_runtime::spawn_blocking(crate::uninstaller::discover).await.map_err(|e| e.to_string())??;
    let mut stored = state.applications.lock().unwrap();
    let views: Vec<_> = apps.iter().map(|app| app.view.clone()).collect();
    for app in apps { stored.insert(app.view.id.clone(), app); }
    Ok(views)
}

#[tauri::command]
pub fn app_platform() -> &'static str { crate::uninstaller::platform_name() }

#[tauri::command]
pub async fn uninstall_app(state: State<'_, AppState>, id: String) -> Result<crate::uninstaller::UninstallCleanupResult, String> {
    let app = state.applications.lock().unwrap().get(&id).cloned().ok_or("Application list is out of date. Refresh it and try again.")?;
    let result = tauri::async_runtime::spawn_blocking(move || crate::uninstaller::uninstall_and_cleanup(&app)).await.map_err(|e| e.to_string())??;
    state.app_leftovers.lock().unwrap().insert(id, result.remaining.clone());
    Ok(result)
}

#[tauri::command]
pub async fn scan_app_leftovers(state: State<'_, AppState>, id: String) -> Result<Vec<crate::uninstaller::Leftover>, String> {
    let app = state.applications.lock().unwrap().get(&id).cloned().ok_or("Application list is out of date. Refresh it and try again.")?;
    let found = tauri::async_runtime::spawn_blocking(move || crate::uninstaller::find_leftovers(&app)).await.map_err(|e| e.to_string())?;
    state.app_leftovers.lock().unwrap().insert(id, found.clone());
    Ok(found)
}

#[tauri::command]
pub async fn delete_app_leftovers(state: State<'_, AppState>, id: String, selected: Vec<String>) -> Result<AppLeftoverDeleteResult, String> {
    let items = {
        let leftovers = state.app_leftovers.lock().unwrap();
        let known = leftovers.get(&id).ok_or("Scan for application leftovers first.")?;
        let selected: std::collections::HashSet<_> = selected.into_iter().collect();
        known.iter().filter(|item| selected.contains(&item.id)).cloned().collect::<Vec<_>>()
    };
    if items.is_empty() { return Err("Select at least one leftover item.".into()); }
    let app = state.applications.lock().unwrap().get(&id).cloned().ok_or("Application record was lost. Refresh and scan again.")?;
    if tauri::async_runtime::spawn_blocking(crate::uninstaller::discover).await.map_err(|e| e.to_string())??.iter().any(|installed| installed.view.id == id) {
        return Err("This app is still installed. Remove it successfully before deleting leftover data.".into());
    }
    let deleted = tauri::async_runtime::spawn_blocking(move || crate::uninstaller::delete_leftovers(&items)).await.map_err(|e| e.to_string())?;
    let remaining = tauri::async_runtime::spawn_blocking(move || crate::uninstaller::find_leftovers(&app)).await.map_err(|e| e.to_string())?;
    state.app_leftovers.lock().unwrap().insert(id, remaining.clone());
    Ok(AppLeftoverDeleteResult { bytes: deleted.bytes, files: deleted.files, failed: deleted.failed, registry_removed: deleted.registry_removed, remaining })
}

#[tauri::command]
pub fn restart_as_admin(app: AppHandle) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use std::ptr::null_mut;
        #[link(name = "shell32")]
        unsafe extern "system" { fn ShellExecuteW(hwnd: *mut std::ffi::c_void, operation: *const u16, file: *const u16, parameters: *const u16, directory: *const u16, show: i32) -> *mut std::ffi::c_void; }
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let verb: Vec<u16> = std::ffi::OsStr::new("runas").encode_wide().chain(Some(0)).collect();
        let file: Vec<u16> = exe.as_os_str().encode_wide().chain(Some(0)).collect();
        let result = unsafe { ShellExecuteW(null_mut(), verb.as_ptr(), file.as_ptr(), std::ptr::null(), std::ptr::null(), 1) } as isize;
        if result <= 32 { return Err("Administrator restart was cancelled or failed.".into()); }
        app.exit(0);
        Ok(())
    }
    #[cfg(not(windows))]
    { let _ = app; Err("Administrator restart is available on Windows only.".into()) }
}

#[tauri::command]
pub fn is_admin() -> bool {
    #[cfg(windows)]
    {
        #[link(name = "shell32")]
        unsafe extern "system" { fn IsUserAnAdmin() -> i32; }
        unsafe { IsUserAnAdmin() != 0 }
    }
    #[cfg(unix)]
    {
        unsafe extern "C" { fn geteuid() -> u32; }
        unsafe { geteuid() == 0 }
    }
    #[cfg(not(any(windows, unix)))]
    { false }
}
