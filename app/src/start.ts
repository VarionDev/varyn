// The start screen and the settings dialog.

import { open } from "@tauri-apps/plugin-dialog";
import { save } from "@tauri-apps/plugin-dialog";
import * as api from "./api";
import { $, formatSize, h } from "./dom";
import { icon } from "./icons";
import { localeCode, t } from "./locale";
import { tx } from "./feature-locale";
import { disable as disableAutostart, enable as enableAutostart, isEnabled as isAutostartEnabled } from "@tauri-apps/plugin-autostart";
import { readScanSchedule, storeScanSchedule, todayScheduleKey } from "./scheduler";
import { isTauri } from "@tauri-apps/api/core";

// `scan` gets the path, and for a whole disk, how much we expect to find,
// so the scanning screen can show a proper progress bar.
export async function showPlaces(scan: (path: string, expected?: number) => void) {
  let places: api.Places;
  try { places = await api.places(); }
  catch { places = { home: null, disks: [], recent: [] }; }
  const cards: HTMLElement[] = [];

  if (places.home) {
    cards.push(
      h(
        "button",
        { class: "place", onclick: () => scan(places.home!) },
        h("span", { class: "place-icon" }, icon("home", 22)),
        h("span", { class: "place-text" }, h("strong", {}, t("home")), h("span", {}, places.home)),
        h("span", { class: "go" }, icon("chevron", 16)),
      ),
    );
  }
  for (const disk of places.disks) {
    const used = disk.total - disk.available;
    const share = (used / disk.total) * 100;
    cards.push(
      h(
        "button",
        { class: "place", onclick: () => scan(disk.mount, used) },
        h("span", { class: "place-icon" }, icon("disk", 22)),
        h(
          "span",
          { class: "place-text" },
          h("strong", {}, disk.name || disk.mount),
          h("span", {}, `${formatSize(disk.available)} ${t("free")} ${formatSize(disk.total)}`),
          h("span", { class: `meter${share > 90 ? " full" : ""}` }, h("span", { style: { width: `${share}%` } })),
        ),
        h("span", { class: "go" }, icon("chevron", 16)),
      ),
    );
  }
  $("#places").replaceChildren(...cards);

  $("#recent").replaceChildren(
    ...places.recent.map((path) =>
      h("button", { class: "chip", title: path, onclick: () => scan(path) }, icon("folder", 14), lastPart(path)),
    ),
  );
}

function lastPart(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

export async function chooseFolder(): Promise<string | null> {
  const chosen = await open({ directory: true, title: "Choose a folder to scan" });
  return typeof chosen === "string" ? chosen : null;
}

export async function editSettings() {
  const settings = await api.getSettings();
  const dialog = $("#settings") as HTMLDialogElement;
  const oneFs = $("#set-one-fs") as HTMLInputElement;
  const minDupe = $("#set-min-dupe") as HTMLSelectElement;
  const exclude = [...settings.exclude];
  const theme = $("#set-theme") as HTMLSelectElement;
  const autostart = $("#set-autostart") as HTMLInputElement;
  const scheduleToggle = $("#set-schedule-enabled") as HTMLInputElement;
  const scheduleTime = $("#set-schedule-time") as HTMLInputElement;
  const scheduleFolder = $("#schedule-path");
  let schedule = readScanSchedule();
  const featureLabels: Record<string, string> = {
    startupTitle: tx("startupTitle"), startupLaunch: tx("startupLaunch"), startupLaunchHint: tx("startupLaunchHint"),
    scheduleTitle: tx("scheduleTitle"), scheduleEnabled: tx("scheduleEnabled"), scheduleTime: tx("scheduleTime"),
    scheduleChooseFolder: tx("scheduleChooseFolder"), scheduleHint: tx("scheduleHint"),
  };
  for (const [id, key] of Object.entries({ "startup-section-title": "startupTitle", "startup-label": "startupLaunch", "startup-hint": "startupLaunchHint", "schedule-section-title": "scheduleTitle", "schedule-label": "scheduleEnabled", "schedule-time-label": "scheduleTime", "schedule-hint": "scheduleHint" })) {
    $(`#${id}`).textContent = featureLabels[key];
  }
  $("#set-schedule-folder").textContent = featureLabels.scheduleChooseFolder;
  scheduleToggle.checked = schedule.enabled;
  scheduleTime.value = schedule.time;
  scheduleFolder.textContent = schedule.path;
  const updateScheduleControls = () => {
    const enabled = scheduleToggle.checked;
    scheduleTime.disabled = !enabled;
    ( $("#set-schedule-folder") as HTMLButtonElement).disabled = !enabled;
    $("#schedule-controls").setAttribute("aria-disabled", String(!enabled));
  };
  updateScheduleControls();
  scheduleToggle.onchange = updateScheduleControls;
  $("#set-schedule-folder").onclick = async () => {
    const path = await chooseFolder();
    if (path) { schedule.path = path; scheduleFolder.textContent = path; }
  };
  try { autostart.checked = isTauri() && await isAutostartEnabled(); }
  catch { autostart.checked = false; }
  theme.value = localStorage.getItem("varyn-theme") || "system";
  theme.onchange = () => setTheme(theme.value);

  const renderExclude = () => {
    $("#set-exclude").replaceChildren(
      ...exclude.map((path, i) =>
        h(
          "li",
          {},
          path,
          h(
            "button",
            { type: "button", class: "icon-only", title: "Remove", onclick: () => (exclude.splice(i, 1), renderExclude()) },
            icon("close", 14),
          ),
        ),
      ),
    );
  };

  oneFs.checked = settings.oneFileSystem;
  minDupe.value = String(settings.minDuplicateSize);
  renderExclude();
  $("#set-add-exclude").onclick = async () => {
    const path = await chooseFolder();
    if (path && !exclude.includes(path)) {
      exclude.push(path);
      renderExclude();
    }
  };

  $("#set-save").onclick = (event) => {
    if (scheduleToggle.checked && !schedule.path) {
      event.preventDefault();
      window.alert(tx("scheduleChooseFirst"));
    }
  };

  dialog.onclose = async () => {
    if (dialog.returnValue !== "save") return;
    await api.saveSettings({
      ...settings,
      oneFileSystem: oneFs.checked,
      minDuplicateSize: Number(minDupe.value),
      exclude,
    });
    if (isTauri()) {
      try {
        if (autostart.checked) await enableAutostart();
        else await disableAutostart();
      } catch (error) {
        console.error("Could not update startup setting", error);
      }
    }
    const now = new Date();
    const [hour, minute] = scheduleTime.value.split(":").map(Number);
    const isDueToday = now.getHours() * 60 + now.getMinutes() >= hour * 60 + minute;
    schedule = {
      enabled: scheduleToggle.checked,
      path: schedule.path,
      time: scheduleTime.value || "09:00",
      lastRunDate: scheduleToggle.checked && !schedule.enabled && isDueToday ? todayScheduleKey() : schedule.lastRunDate,
    };
    storeScanSchedule(schedule);
  };
  dialog.showModal();
}

export function setTheme(mode: string) {
  localStorage.setItem("varyn-theme", mode);
  document.documentElement.dataset.theme = mode === "system" ? "" : mode;
  if (mode === "system") delete document.documentElement.dataset.theme;
  document.dispatchEvent(new Event("varyn-theme-change"));
}

export async function showReports() {
  const reports = await api.scanHistory();
  const list = $("#report-list");
  const diff = $("#report-diff");
  list.replaceChildren(...reports.map((r, i) => h("div", { class: "report-row" },
    h("strong", {}, r.root), h("span", {}, new Date(r.scannedAt * 1000).toLocaleString(localeCode())),
    h("span", {}, formatSize(r.bytes) + " · " + r.files.toLocaleString(localeCode()) + " " + t("files")),
    h("span", {}, i === 0 ? t("recent") : ""),
  )));
  const newer = $("#report-current") as HTMLSelectElement;
  const older = $("#report-previous") as HTMLSelectElement;
  const snapshots = reports.filter(r => r.snapshotId);
  const makeOption = (r: api.ScanRecord) => h("option", { value: r.snapshotId! },
    r.root + " · " + new Date(r.scannedAt * 1000).toLocaleString(localeCode()));
  newer.replaceChildren(...(snapshots.length ? snapshots.map(makeOption) : [h("option", { value: "" }, t("noReports"))]));
  older.replaceChildren(...(snapshots.length > 1 ? snapshots.map(makeOption) : [h("option", { value: "" }, t("noReports"))]));
  if (snapshots.length > 1) {
    newer.value = snapshots[0].snapshotId!;
    older.value = (snapshots.find((r, index) => index > 0 && r.root === snapshots[0].root) || snapshots[1]).snapshotId!;
  }
  $("#report-current-label").textContent = tx("reportCurrent");
  $("#report-previous-label").textContent = tx("reportPrevious");
  const exportDiff = $("#report-export-diff") as HTMLButtonElement;
  exportDiff.textContent = tx("reportExportCompare");
  const updateCompareAvailability = () => {
    const newRecord = snapshots.find(r => r.snapshotId === newer.value);
    const oldRecord = snapshots.find(r => r.snapshotId === older.value);
    const available = Boolean(newRecord && oldRecord && newer.value !== older.value);
    exportDiff.disabled = !available;
    return available;
  };
  newer.onchange = updateCompareAvailability;
  older.onchange = updateCompareAvailability;
  updateCompareAvailability();
  diff.replaceChildren();
  $("#report-compare").onclick = async () => {
    diff.replaceChildren();
    if (!updateCompareAvailability()) {
      diff.append(h("p", {}, tx("reportDifferentScans")));
      return;
    }
    try {
      const result = await api.compareScans(newer.value, older.value);
      diff.append(h("div", { class: "report-diff-summary" },
        h("span", {}, tx("reportAdded") + ": " + result.added.toLocaleString(localeCode())),
        h("span", {}, tx("reportRemoved") + ": " + result.removed.toLocaleString(localeCode())),
        h("span", {}, tx("reportChanged") + ": " + result.changed.toLocaleString(localeCode())),
        h("span", {}, tx("reportSizeDelta") + ": " + (result.sizeDelta > 0 ? "+" : result.sizeDelta < 0 ? "−" : "") + formatSize(Math.abs(result.sizeDelta))),
      ));
      if (!result.changes.length) diff.append(h("p", {}, tx("reportNoChanges")));
      const changeList = h("div", { class: "report-change-list" });
      const moreChanges = h("button", { class: "ghost", type: "button" }, "") as HTMLButtonElement;
      let shownChanges = 0;
      const appendChanges = () => {
        const end = Math.min(shownChanges + 250, result.changes.length);
        changeList.append(...result.changes.slice(shownChanges, end).map(change => {
          const delta = change.deltaBytes;
          const before = change.beforeBytes === null ? "—" : formatSize(change.beforeBytes);
          const after = change.afterBytes === null ? "—" : formatSize(change.afterBytes);
          const amount = before + " → " + after + (delta === 0 ? "" : " (" + (delta > 0 ? "+" : "−") + formatSize(Math.abs(delta)) + ")");
          const stateKey = change.state === "added" ? "reportAdded" : change.state === "removed" ? "reportRemoved" : "reportChanged";
          return h("div", { class: "report-change " + change.state },
            h("span", { class: "report-change-state" }, tx(stateKey)),
            h("span", { class: "report-change-path", title: change.path }, change.path),
            h("span", { class: "report-change-delta" }, amount),
          );
        }));
        shownChanges = end;
        moreChanges.hidden = shownChanges >= result.changes.length;
        moreChanges.textContent = tx("reportLoadMore", { count: Math.min(250, result.changes.length - shownChanges) });
      };
      moreChanges.onclick = appendChanges;
      appendChanges();
      if (result.changes.length) diff.append(changeList);
      if (result.truncated) diff.append(h("p", { class: "report-truncated" }, tx("reportTruncated")));
      if (result.changes.length > 250) diff.append(moreChanges);
    } catch (error) {
      diff.append(h("p", {}, String(error)));
    }
  };
  exportDiff.onclick = async () => {
    if (!updateCompareAvailability()) return;
    const path = await save({ defaultPath: "varyn-scan-comparison.csv", filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (path) await api.exportScanComparison(newer.value, older.value, path);
  };
  $("#report-export").onclick = async () => {
    const path = await save({ defaultPath: "varyn-scan-report.csv", filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (path) await api.exportScanHistory(path);
  };
  ($("#reports-dialog") as HTMLDialogElement).showModal();
}
