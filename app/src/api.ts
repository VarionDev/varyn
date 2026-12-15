// Typed wrappers around the Rust commands in src-tauri/src/commands.rs.
// The shapes here mirror the structs that Rust sends back.

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type NodeId = number;

export type Category =
  | "folder" | "video" | "image" | "audio" | "archive"
  | "document" | "code" | "app" | "other";

export interface NodeView {
  id: NodeId;
  name: string;
  size: number;
  modifiedAt: number;
  files: number;
  kind: "file" | "dir" | "symlink" | "other";
  category: Category;
  unreadable: boolean;
  hasChildren: boolean;
}

export interface FolderView {
  node: NodeView;
  path: string;
  ancestors: NodeView[];
  children: NodeView[];
}
export interface FindFile { node: NodeView; path: string }

export interface Tile {
  id: NodeId;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  name: string;
  size: number;
  category: Category;
  hasChildren: boolean;
}

export interface CategoryTotal {
  category: Category;
  size: number;
  files: number;
}

export interface Progress {
  files: number;
  bytes: number;
  errors: number;
  current: string;
  seconds: number;
}

export interface TrashProgress {
  done: number;
  total: number;
  bytes: number;
}

export interface ScanSummary {
  root: NodeView;
  seconds: number;
  errors: number;
  guarded: number;
}

export interface Disk {
  name: string;
  mount: string;
  total: number;
  available: number;
}

export interface Places {
  home: string | null;
  disks: Disk[];
  recent: string[];
}

export interface JunkItem {
  id: NodeId;
  name: string;
  description: string;
  size: number;
  path: string;
}

export interface DuplicateGroup {
  size: number;
  wasted: number;
  copies: { id: NodeId; path: string }[];
}

export interface TrashResult {
  freed: number;
  failed: string[];
}

export interface Settings {
  oneFileSystem: boolean;
  exclude: string[];
  minDuplicateSize: number;
  recent: string[];
}
export interface ScanRecord { root: string; scannedAt: number; seconds: number; bytes: number; files: number; errors: number; guarded: number; entries: {name:string;bytes:number;files:number}[]; snapshotId?: string | null; snapshotTruncated?: boolean }
export interface ScanChange { state: "added" | "removed" | "changed"; path: string; entryKind: string; beforeBytes: number | null; afterBytes: number | null; beforeModifiedAt: number | null; afterModifiedAt: number | null; deltaBytes: number }
export interface ScanDiff { added: number; removed: number; changed: number; sizeDelta: number; changes: ScanChange[]; truncated: boolean }
export type CleanupDeleteMode = "recycle" | "permanent";
export interface CleanupGroup { id: string; bytes: number; files: number; needsAdmin: boolean; examples: {name:string;bytes:number}[] }
export interface CleanupResult { bytes: number; files: number; failed: number; locked: number; lockedExamples: string[] }
export interface InstalledApp { id: string; name: string; version: string | null; publisher: string | null; size: number; source: string; canUninstall: boolean; iconData: string | null }
export interface AppLeftover { id: string; path: string; bytes: number; files: number }
export interface AppLeftoverDeleteResult { bytes: number; files: number; failed: number; remaining: AppLeftover[] }
export interface AppUninstallResult { bytes: number; files: number; failed: number; registryRemoved: number; registryBackups: string[]; registryFailed: number; remaining: AppLeftover[] }

export const places = () => invoke<Places>("places");
export const isAdmin = () => invoke<boolean>("is_admin");
export const launchPath = () => invoke<string | null>("launch_path");
export const scan = (path: string) => invoke<ScanSummary>("scan", { path });
export const cancelScan = () => invoke<void>("cancel_scan");
export const cancelTrash = () => invoke<void>("cancel_trash");
export const fullDiskAccess = () => invoke<void>("full_disk_access");
export const folder = (id?: NodeId) => invoke<FolderView>("folder", { id });
export const findFiles = (folderId: NodeId, query: string, category: string, minSize: number, modifiedBefore: number) =>
  invoke<FindFile[]>("find_files", { folderId, query, category, minSize, modifiedBefore });
export const treemap = (id: NodeId, width: number, height: number) =>
  invoke<Tile[]>("treemap", { id, width, height });
export const categories = (id: NodeId) => invoke<CategoryTotal[]>("categories", { id });
export const reveal = (id: NodeId) => invoke<void>("reveal", { id });
export const openItem = (id: NodeId) => invoke<void>("open_item", { id });
export const copyPath = (id: NodeId) => invoke<void>("copy_path", { id });
export const trash = (ids: NodeId[]) => invoke<TrashResult>("trash", { ids });
export const junk = () => invoke<JunkItem[]>("junk");
export const duplicates = () => invoke<DuplicateGroup[]>("duplicates");
export const getSettings = () => invoke<Settings>("get_settings");
export const saveSettings = (settings: Settings) => invoke<void>("save_settings", { settings });
export const scanHistory = () => invoke<ScanRecord[]>("scan_history");
export const exportScanHistory = (path: string) => invoke<void>("export_scan_history", { path });
export const compareScans = (newerId: string, olderId: string) => invoke<ScanDiff>("compare_scans", { newerId, olderId });
export const exportScanComparison = (newerId: string, olderId: string, path: string) => invoke<void>("export_scan_comparison", { newerId, olderId, path });
export const cleanupScan = () => invoke<CleanupGroup[]>("cleanup_scan");
export const cleanupDelete = (selected: string[], mode: CleanupDeleteMode) => invoke<CleanupResult>("cleanup_delete", { selected, mode });
export const installedApps = () => invoke<InstalledApp[]>("installed_apps");
export const appPlatform = () => invoke<string>("app_platform");
export const uninstallApp = (id: string) => invoke<AppUninstallResult>("uninstall_app", { id });
export const scanAppLeftovers = (id: string) => invoke<AppLeftover[]>("scan_app_leftovers", { id });
export const deleteAppLeftovers = (id: string, selected: string[]) => invoke<AppLeftoverDeleteResult>("delete_app_leftovers", { id, selected });
export const restartAsAdmin = () => invoke<void>("restart_as_admin");
export const menuState = (scanned: boolean, picked: boolean) =>
  invoke<void>("menu_state", { scanned, picked });
export const setMenuLanguage = (language: string) => invoke<void>("set_menu_language", { language });

export const onProgress = (f: (p: Progress) => void): Promise<UnlistenFn> =>
  listen<Progress>("scan-progress", (e) => f(e.payload));

export const onTrashProgress = (f: (p: TrashProgress) => void): Promise<UnlistenFn> =>
  listen<TrashProgress>("trash-progress", (e) => f(e.payload));
