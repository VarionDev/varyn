// Roomy's window: which screen is showing, and the buttons that move
// between them. Each screen has a file of its own.

import { getVersion } from "@tauri-apps/api/app";
import { message } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import * as api from "./api";
import { actOnPicked, formatSeconds, goTop, goUp, hasPicked, redrawMap, setScan, setScanner, showFolder } from "./browse";
import { $, formatCount, formatSize } from "./dom";
import { showDuplicates } from "./dupes";
import { fillIcons } from "./icons";
import { loadJunk, showJunk } from "./junk";
import { onMenu, setPicked, setScanned } from "./menu";
import { chooseFolder, editSettings, showPlaces, showReports, setTheme } from "./start";
import { checkForUpdate } from "./update";
import { initLanguage } from "./locale";
import { currentLanguage, t } from "./locale";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@tauri-apps/api/core";
import { showCleanup, rerenderCleanup } from "./cleanup";
import { rerenderUninstaller, showUninstaller } from "./uninstaller";

type Screen = "start" | "scanning" | "results" | "cleanup" | "apps";
type Tab = "map" | "junk" | "dupes";
declare const __APP_VERSION__: string;

let lastPath: string | null = null;
let appVersion = __APP_VERSION__;

function renderVersion() {
  $("#version").textContent = t("version", { version: appVersion });
}

function showScreen(screen: Screen) {
  for (const s of ["start", "scanning", "results", "cleanup", "apps"]) {
    $(`#${s}`).hidden = s !== screen;
  }
  setScanned(screen === "results");
}

let cleanupReturn: "start" | "results" = "start";
function enterCleanup(from: "start" | "results") {
  cleanupReturn = from;
  showScreen("cleanup");
  showCleanup();
}

function showTab(tab: Tab) {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".tabs button")) {
    button.classList.toggle("active", button.dataset.tab === tab);
  }
  for (const t of ["map", "junk", "dupes"]) {
    $(`#tab-${t}`).hidden = t !== tab;
  }
  $("#details").hidden = tab !== "map";
  // The Item menu only works on the Disk tab.
  setPicked(tab === "map" && hasPicked());
  if (tab === "map") redrawMap();
  if (tab === "junk") showJunk();
  if (tab === "dupes") showDuplicates();
}

// `expected` is how many bytes we think we'll find, when we know.
async function scan(path: string, expected?: number) {
  lastPath = path;
  const bar = $("#scan-progress");
  const fill = bar.firstElementChild as HTMLElement;
  bar.hidden = !expected;
  fill.style.width = "0%";
  $("#scan-bytes").textContent = "0 B";
  $("#scan-files").textContent = t("start");
  $("#scan-time").textContent = "0.0 s";
  $("#scan-current").textContent = path;
  showScreen("scanning");

  const stop = await api.onProgress((p) => {
    $("#scan-bytes").textContent = formatSize(p.bytes);
    $("#scan-files").textContent = t("scanFiles", { count: formatCount(p.files) });
    $("#scan-time").textContent = formatSeconds(p.seconds);
    $("#scan-current").textContent = p.current;
    if (expected) fill.style.width = `${Math.min((p.bytes / expected) * 100, 100)}%`;
  });
  try {
    setScan(await api.scan(path));
    showScreen("results");
    showTab("map");
    await showFolder();
    loadJunk();
  } catch (error) {
    // A cancelled scan just goes back to the start.
    if (!String(error).includes("cancelled")) alertError(error);
    await goHome();
  } finally {
    stop();
  }
}

function alertError(error: unknown) {
  message(String(error), { title: "Varyn", kind: "error" });
}

async function goHome() {
  showScreen("start");
  await showPlaces(scan);
}

function navigateUp() {
  if (!goUp(true)) void goHome();
}

setScanner(scan);
fillIcons();
initLanguage();
renderVersion();
api.isAdmin().then((admin) => { $("#admin-badge").hidden = !admin; }).catch(console.error);
if (isTauri()) api.setMenuLanguage(currentLanguage()).catch(console.error);
document.addEventListener("varyn-language-change", () => { if (isTauri()) api.setMenuLanguage(currentLanguage()).catch(console.error); });
setTheme(localStorage.getItem("varyn-theme") || "system");
if (isTauri()) {
  const appWindow = getCurrentWindow();
  $("#win-minimize").onclick = () => appWindow.minimize();
  $("#win-maximize").onclick = () => appWindow.toggleMaximize();
  $("#win-close").onclick = () => appWindow.close();
  appWindow.onResized(async () => {
    const maximized = await appWindow.isMaximized();
    const button = $("#win-maximize");
    button.textContent = maximized ? "\u25a3" : "\u25a1";
    button.title = maximized ? t("restore") : t("maximize");
  });
}
document.addEventListener("varyn-language-change", () => {
  renderVersion();
  if (!$("#start").hidden) showPlaces(scan);
  if (!$("#cleanup").hidden) rerenderCleanup();
  if (!$("#apps").hidden) rerenderUninstaller();
});
// initLanguage() runs before the language-change listeners are attached, so
// load the home folder and available disks explicitly on the initial screen.
void showPlaces(scan);
$("#choose").onclick = async () => {
  const path = await chooseFolder();
  if (path) scan(path);
};
$("#open-settings").onclick = () => editSettings();
$("#open-reports").onclick = () => showReports();
$("#open-cleanup").onclick = () => enterCleanup("start");
$("#cleanup-from-results").onclick = () => enterCleanup("results");
$("#open-apps").onclick = () => { showScreen("apps"); void showUninstaller(); };
$("#set-check-updates").onclick = () => { void checkForUpdate(true); };
document.addEventListener("varyn-apps-back", () => { showScreen("start"); void showPlaces(scan); });
$("#cleanup-back").onclick = () => {
  showScreen(cleanupReturn);
  if (cleanupReturn === "results") showTab("map");
};
$("#cancel").onclick = () => api.cancelScan();
$("#up").onclick = navigateUp;
$("#rescan").onclick = () => lastPath && scan(lastPath);
$("#new-scan").onclick = () => goHome();
for (const button of document.querySelectorAll<HTMLButtonElement>(".tabs button")) {
  button.onclick = () => showTab(button.dataset.tab as Tab);
}
// Links open in the web browser, not inside Roomy's window.
$("#repo").onclick = (e) => {
  e.preventDefault();
  openUrl((e.currentTarget as HTMLAnchorElement).href);
};
getVersion().then((v) => { appVersion = v; renderVersion(); }).catch(console.warn);

// Backspace goes up a folder. With ⌘ or Ctrl it's a menu shortcut instead.
document.addEventListener("keydown", (e) => {
  if ($("#results").hidden || $("#tab-map").hidden || e.metaKey || e.ctrlKey) return;
  if (e.key === "Backspace") goUp();
});

async function scanHome() {
  const { home } = await api.places();
  if (home) scan(home);
}

onMenu((id) => {
  const results = !$("#results").hidden;
  switch (id) {
    case "scan-folder":
      chooseFolder().then((path) => {
        if (path) scan(path);
      });
      break;
    case "scan-home":
      scanHome();
      break;
    case "rescan":
      if (lastPath) scan(lastPath);
      break;
    case "start":
      goHome();
      break;
    case "settings":
      editSettings();
      break;
    case "check-updates":
      checkForUpdate(true);
      break;
    case "view-disk":
    case "view-junk":
    case "view-dupes":
      if (results) showTab(({ "view-disk": "map", "view-junk": "junk", "view-dupes": "dupes" } as const)[id]);
      break;
    case "go-up":
      if (results) navigateUp();
      break;
    case "go-top":
      if (results) goTop();
      break;
    default:
      // open, reveal, copy-path and trash act on what's picked.
      if (results && !$("#tab-map").hidden) actOnPicked(id);
  }
});

// The default right-click menu has Reload in it, which would lose the scan.
document.addEventListener("contextmenu", (e) => e.preventDefault());

// `roomy-app ~/Code` goes straight to scanning that folder.
if (isTauri()) api.launchPath().then((path) => (path ? scan(path) : goHome())).catch(() => goHome());
else goHome();
if (isTauri()) checkForUpdate();

