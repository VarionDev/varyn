import { ask, message } from "@tauri-apps/plugin-dialog";
import * as api from "./api";
import { $, formatCount, formatSize, h } from "./dom";
import { icon } from "./icons";
import { t, type Word } from "./locale";
import { isTauri } from "@tauri-apps/api/core";
import { tx } from "./feature-locale";

const labels: Record<string, [Word, Word]> = {
  temporary: ["cleanupTemporary", "cleanupTemporaryHint"],
  crash: ["cleanupCrash", "cleanupCrashHint"],
  "app-cache": ["cleanupAppCache", "cleanupAppCacheHint"],
  "browser-cache": ["cleanupBrowserCache", "cleanupBrowserCacheHint"],
  "shader-cache": ["cleanupShader", "cleanupShaderHint"],
  "update-leftovers": ["cleanupUpdate", "cleanupAdminHint"],
};

let groups: api.CleanupGroup[] = [];
let selected = new Set<string>();
let busy = false;
let emptyReason: Word | null = null;

export async function showCleanup() {
  if (!isTauri()) {
    groups = []; selected.clear(); emptyReason = "cleanupDesktopOnly";
    render();
    return;
  }
  await scanCleanup();
}

export function rerenderCleanup() { render(); }

async function chooseCleanupMode(): Promise<api.CleanupDeleteMode | null> {
  const dialog = $("#cleanup-mode-dialog") as HTMLDialogElement;
  dialog.returnValue = "";
  const buttons = [...dialog.querySelectorAll<HTMLButtonElement>("[data-cleanup-mode]")];
  for (const button of buttons) {
    button.onclick = () => {
      dialog.returnValue = button.dataset.cleanupMode || "";
      dialog.close();
    };
  }
  $("#cleanup-mode-cancel").onclick = () => dialog.close();
  for (const [selector, key] of [
    ["h2", "cleanupChooseMode"],
    ["p", "cleanupChooseModeHint"],
  ] as const) {
    const element = dialog.querySelector(selector);
    if (element) element.textContent = tx(key);
  }
  buttons.forEach((button) => { button.textContent = tx(button.dataset.cleanupMode === "recycle" ? "cleanupRecycleMode" : "cleanupPermanentMode"); });
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      const value = dialog.returnValue;
      resolve(value === "recycle" || value === "permanent" ? value : null);
    }, { once: true });
    dialog.showModal();
  });
}

async function scanCleanup() {
  busy = true;
  emptyReason = null;
  $("#cleanup-groups").replaceChildren(h("div", { class: "cleanup-loading" }, t("cleanupWorking")));
  ($("#cleanup-run") as HTMLButtonElement).disabled = true;
  try {
    groups = await api.cleanupScan();
    selected = new Set(groups.filter(g => !g.needsAdmin && g.id !== "shader-cache" && g.id !== "update-leftovers" && g.bytes > 0).map(g => g.id));
    render();
  } catch {
    emptyReason = "cleanupScanFailed";
    render();
  } finally { busy = false; updateTotals(); }
}

function updateTotals() {
  const found = groups.filter(g => !g.needsAdmin).reduce((n, g) => n + g.bytes, 0);
  const chosen = groups.filter(g => selected.has(g.id)).reduce((n, g) => n + g.bytes, 0);
  $("#cleanup-total").textContent = formatSize(found);
  $("#cleanup-selected-total").textContent = formatSize(chosen);
  ($("#cleanup-run") as HTMLButtonElement).disabled = busy || chosen === 0;
}

function render() {
  const container = $("#cleanup-groups");
  const admin = groups.some(g => g.needsAdmin);
  $("#cleanup-admin").hidden = !admin;
  const visible = groups.filter(g => g.bytes > 0 || g.needsAdmin);
  if (!visible.length) {
    const text = t(emptyReason || "cleanupEmpty");
    container.replaceChildren(h("div", { class: "cleanup-empty" }, ...(emptyReason ? [h("p", {}, text)] : [icon("sparkle", 28), h("p", {}, text)])));
    updateTotals(); return;
  }
  container.replaceChildren(...visible.map(group => {
    const [title, hint] = labels[group.id] || ["cleanup", "cleanupIntro"];
    const checkbox = h("input", { type: "checkbox", checked: selected.has(group.id), disabled: group.needsAdmin, "aria-label": t(title) }) as HTMLInputElement;
    checkbox.onchange = () => { if (checkbox.checked) selected.add(group.id); else selected.delete(group.id); updateTotals(); };
    const rows = group.examples.map(file => h("li", {}, h("span", {}, file.name), h("span", {}, formatSize(file.bytes))));
    return h("article", { class: `cleanup-card${group.needsAdmin ? " admin-only" : ""}` },
      h("div", { class: "cleanup-card-main" },
        h("label", { class: "cleanup-check" }, checkbox),
        h("span", { class: "cleanup-icon" }, icon(group.id === "browser-cache" ? "disk" : group.id === "crash" ? "warning" : group.id === "temporary" ? "refresh" : "sparkle", 21)),
        h("div", { class: "cleanup-copy" }, h("strong", {}, t(title)), h("p", {}, t(hint)),
          !group.needsAdmin && group.activeApps.length ? h("small", { class: "cleanup-warning" }, `${t("cleanupAppNote")} ${group.activeApps.join(", ")}`) : null),
        h("div", { class: "cleanup-stats" }, h("strong", {}, group.needsAdmin ? "N/A" : formatSize(group.bytes)),
          h("span", { class: `cleanup-badge${group.needsAdmin ? " admin" : ""}` }, t(group.needsAdmin ? "cleanupNeedsAdmin" : "cleanupSafeBadge")),
          !group.needsAdmin ? h("small", {}, t("cleanupFiles", { count: formatCount(group.files) })) : null),
      ),
      rows.length ? h("details", { class: "cleanup-details" }, h("summary", {}, t("cleanupExamples")), h("ul", {}, ...rows)) : null,
    );
  }));
  updateTotals();
}

$("#cleanup-rescan").addEventListener("click", scanCleanup);
$("#cleanup-run").addEventListener("click", async () => {
  if (!selected.size || busy) return;
  const bytes = groups.filter(g => selected.has(g.id)).reduce((n, g) => n + g.bytes, 0);
  const files = groups.filter(g => selected.has(g.id)).reduce((n, g) => n + g.files, 0);
  const mode = await chooseCleanupMode();
  if (!mode) return;
  const confirmKey = mode === "recycle" ? "cleanupConfirmRecycle" : "cleanupConfirmPermanent";
  const confirmed = await ask(tx(confirmKey, { files: formatCount(files), size: formatSize(bytes) }), { title: "Varyn", kind: "warning", okLabel: t("cleanupButton"), cancelLabel: t("cancel") });
  if (!confirmed) return;
  busy = true; updateTotals();
  try {
    const result = await api.cleanupDelete([...selected], mode);
    const doneKey = mode === "recycle" ? "cleanupDoneRecycle" : "cleanupDonePermanent";
    const summary = result.failed ? t("cleanupFailed", { count: formatCount(result.failed) }) : tx(doneKey, { files: formatCount(result.files), size: formatSize(result.bytes) });
    const locked = result.locked ? "\n\n" + t("cleanupLockedHint", { count: formatCount(result.locked) }) + (result.lockedExamples.length ? "\n" + result.lockedExamples.join("\n") : "") : "";
    await message(summary + locked, { title: "Varyn", kind: result.failed ? "warning" : "info" });
    await scanCleanup();
  } catch (error) { await message(String(error), { title: "Varyn", kind: "error" }); busy = false; updateTotals(); }
});
$("#cleanup-admin-restart").addEventListener("click", async () => {
  try { await api.restartAsAdmin(); }
  catch { await message(t("cleanupAdminRestartFailed"), { title: "Varyn", kind: "warning" }); }
});
