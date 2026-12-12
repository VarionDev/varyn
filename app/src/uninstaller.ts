import { ask } from "@tauri-apps/plugin-dialog";
import * as api from "./api";
import { $, formatCount, formatSize, h } from "./dom";
import { icon } from "./icons";
import { isTauri } from "@tauri-apps/api/core";
import { appText } from "./uninstaller-locale";
import { localeCode } from "./locale";

let apps: api.InstalledApp[] = [];
let activeId: string | null = null;
let leftovers: api.AppLeftover[] = [];
let leftoversScanned = false;
let checked = new Set<string>();
let uninstalledIds = new Set<string>();
let busy = false;
let status: { text: string; error?: boolean } | null = null;
let generation = 0;
let platform = "";

export async function showUninstaller() {
  render();
  await loadApps();
}

export function rerenderUninstaller() { render(); }

async function loadApps() {
  const request = ++generation;
  busy = true;
  status = null;
  render();
  try {
    if (!isTauri()) throw new Error("This feature is available in the desktop app.");
    [apps, platform] = await Promise.all([api.installedApps(), api.appPlatform()]);
    if (request !== generation) return;
    uninstalledIds.clear();
    if (!apps.some(app => app.id === activeId)) {
      activeId = apps[0]?.id ?? null;
      leftovers = [];
      leftoversScanned = false;
      checked.clear();
    }
  } catch (error) {
    if (request === generation) status = { text: String(error), error: true };
  } finally {
    if (request === generation) { busy = false; render(); }
  }
}

function activeApp() { return apps.find(app => app.id === activeId) ?? null; }

function appIcon(app: api.InstalledApp, size: number): HTMLElement {
  const badge = h("span", { class: "app-card-icon" });
  if (app.iconData) {
    badge.append(h("img", { src: app.iconData, alt: "", width: size, height: size, loading: "lazy" }));
  } else {
    badge.textContent = [...app.name.trim()][0]?.toLocaleUpperCase(localeCode()) ?? "?";
    badge.classList.add("app-card-icon-fallback");
  }
  return badge;
}

function render() {
  const search = $("#apps-search") as HTMLInputElement;
  const searchValue = search.value.trim().toLocaleLowerCase(localeCode());
  $("#open-apps-label").textContent = appText("apps");
  $("#apps-back").textContent = appText("appsBack");
  $("#apps-refresh").title = appText("appsRefresh");
  ($( "#apps-refresh") as HTMLButtonElement).disabled = busy;
  $("#apps-eyebrow").textContent = appText("apps");
  $("#apps-title").textContent = appText("appsTitle");
  $("#apps-intro").textContent = appText("appsIntro");
  const platformNote = $("#apps-platform-note");
  platformNote.hidden = platform !== "linux";
  platformNote.textContent = platform === "linux" ? appText("appsLinuxHint") : "";
  search.placeholder = appText("appsSearch");
  const list = $("#apps-list");
  const filtered = apps.filter(app => app.name.toLocaleLowerCase(localeCode()).includes(searchValue) || (app.publisher ?? "").toLocaleLowerCase(localeCode()).includes(searchValue));
  const statusEl = $("#apps-status");
  statusEl.hidden = !status;
  statusEl.className = `app-status${status?.error ? " error" : ""}`;
  statusEl.textContent = status?.text ?? "";
  const appCards = filtered.map(app => h("button", {
    type: "button", class: `app-card${app.id === activeId ? " active" : ""}`, disabled: busy, onclick: () => selectApp(app.id),
  },
    appIcon(app, 20),
    h("span", { class: "app-card-copy" }, h("strong", {}, app.name), h("small", {}, app.source)),
    h("span", { class: "app-card-size" }, app.size > 0 ? formatSize(app.size) : ""),
  ));
  list.replaceChildren(...appCards);
  if (!apps.length && !busy && !status) list.append(h("p", { class: "apps-empty" }, appText("appsEmpty")));
  else if (apps.length > 0 && !filtered.length && !busy) list.append(h("p", { class: "apps-empty" }, appText("appsSearchEmpty")));
  if (busy && !apps.length) list.append(h("p", { class: "apps-empty" }, appText("appsLoading")));
  const active = activeApp();
  const detail = $("#apps-detail");
  if (!active) {
    detail.replaceChildren(h("div", { class: "apps-detail-empty" }, icon("apps", 28), h("span", {}, appText("appsCount", { count: formatCount(apps.length) }))));
    return;
  }
  const details: HTMLElement[] = [
    h("div", { class: "apps-detail-heading" }, appIcon(active, 28), h("div", {}, h("h2", {}, active.name), active.publisher ? h("p", {}, appText("appsBy", { publisher: active.publisher })) : null)),
    h("p", { class: "apps-source" }, appText("appsSource", { source: active.source })),
  ];
  if (active.version) details.push(h("p", { class: "apps-meta" }, active.version));
  if (active.size > 0) details.push(h("p", { class: "apps-meta" }, formatSize(active.size)));
  const actions = h("div", { class: "apps-actions" },
    h("button", { class: "danger", type: "button", disabled: busy || !active.canUninstall || uninstalledIds.has(active.id), onclick: () => uninstall(active) }, appText(uninstalledIds.has(active.id) ? "appsAlreadyUninstalled" : active.canUninstall ? "appsUninstall" : "appsCannotUninstall")),
    h("button", { class: "ghost", type: "button", disabled: busy, onclick: () => scanLeftovers(active) }, icon("reveal", 15), appText("appsScanLeftovers")),
  );
  details.push(actions);
  if (leftoversScanned) {
    details.push(h("section", { class: "leftovers-section" },
      h("div", { class: "leftovers-heading" }, h("div", {}, h("h3", {}, appText("appsLeftoversTitle", { name: active.name })), h("p", {}, appText("appsLeftoversIntro"))),
        h("button", { class: "icon-only", title: appText("appsRescan"), disabled: busy, onclick: () => scanLeftovers(active) }, icon("refresh", 16))),
      leftovers.length
        ? h("div", { class: "leftover-list" }, ...leftovers.map(item => h("label", { class: "leftover-item" },
          h("input", { type: "checkbox", checked: checked.has(item.id), onchange: (event: Event) => toggleLeftover(item.id, (event.currentTarget as HTMLInputElement).checked) }),
          h("span", { class: "leftover-path", title: item.path }, item.path),
          h("span", { class: "leftover-size" }, formatSize(item.bytes)),
        )))
        : h("p", { class: "apps-empty" }, appText("appsLeftoversEmpty")),
      leftovers.length ? h("div", { class: "leftovers-footer" },
        h("span", {}, appText("appsSelectedCount", { count: formatCount(checked.size) })),
        h("button", { class: "primary", type: "button", disabled: busy || checked.size === 0, onclick: () => removeLeftovers(active) }, icon("trash", 15), appText("appsRemoveSelected")),
      ) : null,
    ));
  }
  detail.replaceChildren(...details);
}

function selectApp(id: string) {
  if (activeId === id) return;
  activeId = id;
  leftovers = [];
  leftoversScanned = false;
  checked.clear();
  status = null;
  render();
}

async function uninstall(app: api.InstalledApp) {
  if (busy) return;
  const sure = await ask(appText("appsConfirmUninstall", { name: app.name }), { title: "Varyn", kind: "warning", okLabel: appText("appsUninstall"), cancelLabel: appText("cancel") });
  if (!sure) return;
  busy = true;
  status = null;
  render();
  try {
    const result = await api.uninstallApp(app.id);
    uninstalledIds.add(app.id);
    leftovers = result.remaining;
    leftoversScanned = true;
    checked.clear();
    status = {
      text: appText("appsCleanupDone", { files: formatCount(result.files), size: formatSize(result.bytes), registry: formatCount(result.registryRemoved), failed: formatCount(result.failed) }),
      error: result.failed > 0,
    };
  } catch (error) {
    status = { text: appText("appsUninstallFailed", { error: String(error) }), error: true };
  } finally {
    busy = false;
    render();
  }
}

async function scanLeftovers(app: api.InstalledApp) {
  if (busy) return;
  busy = true;
  status = null;
  render();
  try {
    leftovers = await api.scanAppLeftovers(app.id);
    leftoversScanned = true;
    status = { text: appText("appsScanDone", { count: formatCount(leftovers.length) }) };
    checked.clear();
  } catch (error) {
    status = { text: String(error), error: true };
  } finally {
    busy = false;
    render();
  }
}

function toggleLeftover(id: string, enabled: boolean) {
  if (enabled) checked.add(id); else checked.delete(id);
  render();
}

async function removeLeftovers(app: api.InstalledApp) {
  if (busy) return;
  const selected = leftovers.filter(item => checked.has(item.id));
  if (!selected.length) { status = { text: appText("appsSelectLeftovers"), error: true }; render(); return; }
  const bytes = selected.reduce((sum, item) => sum + item.bytes, 0);
  const sure = await ask(appText("appsConfirmLeftovers", { count: formatCount(selected.length), size: formatSize(bytes) }), { title: "Varyn", kind: "warning", okLabel: appText("appsRemoveSelected"), cancelLabel: appText("cancel") });
  if (!sure) return;
  busy = true;
  render();
  try {
    const result = await api.deleteAppLeftovers(app.id, selected.map(item => item.id));
    leftovers = result.remaining;
    leftoversScanned = true;
    checked.clear();
    status = { text: result.failed ? appText("appsLeftoversFailed", { count: formatCount(result.failed) }) : appText("appsRemovedLeftovers", { count: formatCount(result.files), size: formatSize(result.bytes) }), error: result.failed > 0 };
  } catch (error) {
    status = { text: String(error), error: true };
  } finally {
    busy = false;
    render();
  }
}

$("#apps-back").addEventListener("click", () => document.dispatchEvent(new Event("varyn-apps-back")));
$("#apps-refresh").addEventListener("click", () => loadApps());
$("#apps-search").addEventListener("input", render);
document.addEventListener("varyn-language-change", render);
