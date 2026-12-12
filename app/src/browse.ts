// The Disk tab: the list of what's in a folder, the treemap next to it,
// and the bar along the bottom that says what you've picked.

import * as api from "./api";
import type { NodeId } from "./api";
import { fileManager, trashItems, trashName } from "./actions";
import { $, formatCount, formatSize, h, percent } from "./dom";
import { icon, type IconName } from "./icons";
import { setPicked } from "./menu";
import { COLOURS, NAMES, Treemap } from "./treemap";
import { localeCode } from "./locale";
import { t } from "./locale";
import { tx } from "./feature-locale";

type DiskView = "chart" | "list" | "map";

function setDiskView(view: DiskView) {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-disk-view]")) {
    const active = button.dataset.diskView === view;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  }
  for (const candidate of ["chart", "list", "map"] as const) {
    $(`#${candidate}-view`).hidden = candidate !== view;
  }
  if (view === "map") redrawMap();
}

document.addEventListener("varyn-language-change", () => {
  if (!$("#results").hidden && current) {
    renderList();
    renderLegend();
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-disk-view]")) {
  button.addEventListener("click", () => setDiskView(button.dataset.diskView as DiskView));
}

// The one thing picked in the list or the treemap.
interface Picked {
  id: NodeId;
  name: string;
  size: number;
  category: api.Category;
  hasChildren: boolean;
}

let current: api.FolderView | null = null;
let picked: Picked | null = null;
let lastScan: api.ScanSummary | null = null;
let listRenderRequest = 0;
const map = new Treemap($("#map") as HTMLCanvasElement);
const tooltip = $("#tooltip");

// Remembers how the last scan went, for the bar along the bottom.
export function setScan(summary: api.ScanSummary) {
  lastScan = summary;
}

export function formatSeconds(seconds: number): string {
  return seconds < 1 ? `${Math.ceil(seconds * 1000)} ms` : `${seconds.toFixed(seconds < 10 ? 1 : 0)} s`;
}

export async function showFolder(id?: NodeId) {
  current = await api.folder(id);
  pick(null);
  renderCrumbs();
  renderList();
  renderLegend();
  await map.show(current.node.id);
}

// Shows the same folder again after something in it changed. If the
// folder itself has gone, go back to the top.
export async function refresh() {
  try {
    await showFolder(current?.node.id);
  } catch {
    await showFolder();
  }
}

// Back to the folder that was scanned.
export function goTop() {
  if (current) showFolder();
}

export function hasPicked(): boolean {
  return picked !== null;
}

// The Item menu, acting on whatever is picked.
export function actOnPicked(action: string) {
  if (!picked) return;
  const item = picked;
  if (action === "open") open(item);
  if (action === "reveal") api.reveal(item.id);
  if (action === "copy-path") api.copyPath(item.id);
  if (action === "trash") remove(item);
}

// Starts a new scan. main.ts hands us its `scan` function, because the
// breadcrumbs and the up button can ask for one.
let scanFolder: (path: string) => void = () => {};
export function setScanner(scan: (path: string) => void) {
  scanFolder = scan;
}

// Goes up one folder. At the top of the scan there's nothing above us in
// the tree, so with `orScan` we scan the enclosing folder instead.
export function goUp(orScan = false): boolean {
  if (!current) return false;
  if (current.ancestors.length >= 2) {
    void showFolder(current.ancestors[current.ancestors.length - 2].id);
    return true;
  } else if (orScan) {
    const above = outside(current.ancestors[0].name);
    if (above.length > 0) {
      scanFolder(above[above.length - 1].path);
      return true;
    }
  }
  return false;
}

// The folders above the one that was scanned, from the top of the disk
// down. For /Users/me/Code that's /, /Users and /Users/me.
function outside(root: string): { name: string; path: string }[] {
  const windows = root.includes("\\");
  const sep = windows ? "\\" : "/";
  const parts = root.split(sep).filter(Boolean);
  if (parts.length === 0) return []; // The top of the disk
  const chain: { name: string; path: string }[] = [];
  let path = windows ? "" : "/";
  if (!windows) chain.push({ name: "/", path });
  for (const part of parts.slice(0, -1)) {
    path = windows && path === "" ? `${part}${sep}` : path.endsWith(sep) ? path + part : path + sep + part;
    chain.push({ name: part, path });
  }
  return chain;
}

function lastPart(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

// Lays the treemap out again, after its tab has been hidden.
export function redrawMap() {
  map.reload();
}

function renderCrumbs() {
  const crumbs = $("#crumbs");
  const ancestors = current!.ancestors;
  const above = outside(ancestors[0].name);
  const sep = () => h("span", { class: "sep" }, icon("chevron", 12));
  crumbs.replaceChildren();

  // Folders above the scan are dimmed. Clicking one scans it.
  for (const folder of above) {
    crumbs.append(
      h("button", { class: "outside", title: `Scan ${folder.path}`, onclick: () => scanFolder(folder.path) }, folder.name),
      sep(),
    );
  }
  // Folders inside the scan. The last one is where we are, so it isn't a button.
  ancestors.forEach((a, i) => {
    const name = i === 0 ? lastPart(a.name) : a.name;
    if (i > 0) crumbs.append(sep());
    if (i === ancestors.length - 1) {
      crumbs.append(h("span", { class: "here", title: current!.path }, name));
    } else {
      crumbs.append(h("button", { title: a.name, onclick: () => showFolder(a.id) }, name));
    }
  });

  const up = $("#up") as HTMLButtonElement;
  const hasParent = ancestors.length >= 2 || above.length > 0;
  up.disabled = false;
  up.replaceChildren(icon(hasParent ? "up" : "back", 16));
  up.title = ancestors.length >= 2 ? "Up one folder (Backspace)" : above.length > 0 ? "Scan the enclosing folder" : t("newScan");
}

function colourOf(item: { category: api.Category; hasChildren: boolean }): string {
  return item.hasChildren ? "var(--muted)" : COLOURS[item.category];
}

async function renderList() {
  const request = ++listRenderRequest;
  const list = $("#list");
  const folderId = current!.node.id;
  const total = current!.node.size;
  const query = ($("#item-search") as HTMLInputElement).value.trim().toLocaleLowerCase(localeCode());
  const type = ($("#type-filter") as HTMLSelectElement).value;
  const minBytes = Math.max(0, Number(($("#min-size") as HTMLInputElement).value) || 0) * 1_000_000;
  const olderDays = Number(($("#modified-age") as HTMLSelectElement).value) || 0;
  const modifiedBefore = olderDays ? Date.now() / 1000 - olderDays * 86_400 : 0;
  const sort = ($("#sort-items") as HTMLSelectElement).value;
  const recursive = ($("#search-subfolders") as HTMLInputElement).checked;
  let candidates: Array<api.NodeView & { path?: string }> = current!.children;
  if (recursive) {
    try {
      const found = await api.findFiles(folderId, query, type, minBytes, Math.floor(modifiedBefore));
      if (request !== listRenderRequest || current?.node.id !== folderId) return;
      candidates = found.map(item => ({ ...item.node, path: item.path }));
    } catch (error) {
      console.error("Could not search scan subfolders", error);
    }
  }
  const children = candidates.filter((child) =>
    child.name.toLocaleLowerCase(localeCode()).includes(query) &&
    (type === "all" || child.category === type) && child.size >= minBytes &&
    (!modifiedBefore || (child.modifiedAt > 0 && child.modifiedAt < modifiedBefore)),
  ).sort((a, b) => sort === "name-asc" ? a.name.localeCompare(b.name, localeCode())
    : sort === "size-asc" ? a.size - b.size
    : sort === "modified-asc" ? (a.modifiedAt || Number.MAX_SAFE_INTEGER) - (b.modifiedAt || Number.MAX_SAFE_INTEGER)
    : sort === "modified-desc" ? b.modifiedAt - a.modifiedAt
    : b.size - a.size);
  list.replaceChildren(
    ...children.map((child) => {
      const share = total > 0 ? (child.size / total) * 100 : 0;
      return h(
        "div",
        {
          class: `row${child.hasChildren ? " folder" : ""}`,
          "data-id": child.id,
          title: child.path || (child.unreadable ? t("unreadable") : child.name),
          onclick: () => pick(child),
          ondblclick: () => open(child),
        },
        h("span", { class: "kind", style: { color: colourOf(child) } }, icon(child.kind === "dir" ? "folder" : "file")),
        h(
          "span",
          { class: "name" },
          child.unreadable ? h("span", { class: "warn" }, icon("warning", 12)) : null,
          child.name,
          child.path ? h("small", { class: "result-path" }, child.path) : null,
        ),
        h("span", { class: "size" }, formatSize(child.size)),
        h(
          "div",
          { class: "share" },
          h("div", { class: "bar" }, h("div", { style: { width: `${share}%`, background: colourOf(child) } })),
          h("span", {}, percent(child.size, total)),
        ),
      );
    }),
  );
  if (children.length === 0) {
    list.append(h("p", { class: "empty" }, t("folderEmpty")));
  }
}

function renderFilterChoices() {
  $("#search-subfolders-label").textContent = tx("includeSubfolders");
  const age = $("#modified-age") as HTMLSelectElement;
  const ageValue = age.value;
  age.replaceChildren(
    h("option", { value: "0" }, `${tx("modifiedAge")}: ${tx("modifiedAny")}`),
    ...([[30, "modified30"], [90, "modified90"], [180, "modified180"], [365, "modified365"]] as const)
      .map(([days, key]) => h("option", { value: days }, tx(key))),
  );
  age.value = ageValue || "0";
  const sort = $("#sort-items") as HTMLSelectElement;
  const sortValue = sort.value || "size-desc";
  sort.replaceChildren(
    h("option", { value: "size-desc" }, t("sortLarge")),
    h("option", { value: "size-asc" }, t("sortSmall")),
    h("option", { value: "name-asc" }, t("sortName")),
    h("option", { value: "modified-asc" }, tx("sortOldest")),
    h("option", { value: "modified-desc" }, tx("sortNewest")),
  );
  sort.value = sortValue;
}

document.addEventListener("varyn-language-change", renderFilterChoices);
renderFilterChoices();
for (const id of ["item-search", "type-filter", "min-size", "modified-age", "sort-items", "search-subfolders"]) {
  $("#" + id).addEventListener(id === "item-search" || id === "min-size" ? "input" : "change", renderList);
}
$("#clear-filters").addEventListener("click", () => {
  ($("#item-search") as HTMLInputElement).value = "";
  ($("#type-filter") as HTMLSelectElement).value = "all";
  ($("#min-size") as HTMLInputElement).value = "";
  ($("#modified-age") as HTMLSelectElement).value = "0";
  ($("#search-subfolders") as HTMLInputElement).checked = false;
  ($("#sort-items") as HTMLSelectElement).value = "size-desc";
  renderList();
});

async function renderLegend() {
  const totals = await api.categories(current!.node.id);
  $("#legend").replaceChildren(
    ...totals.map((item) =>
      h(
        "span",
        {
          class: "chip",
          title: t("categoryMapHint"),
          onmouseenter: () => map.setHighlight(item.category),
          onmouseleave: () => map.setHighlight(null),
        },
        h("i", { style: { background: COLOURS[item.category] } }),
        t(NAMES[item.category]),
        h("b", {}, formatSize(item.size)),
      ),
    ),
  );
  renderCategoryChart(totals);
}

function renderCategoryChart(totals: api.CategoryTotal[]) {
  const chart = $("#chart-view");
  const total = current?.node.size ?? 0;
  const sorted = [...totals].sort((a, b) => b.size - a.size);
  chart.replaceChildren(
    h("header", { class: "category-chart-heading" },
      h("div", {}, h("h2", {}, t("categoryOverview")), h("p", {}, t("categoryOverviewHint"))),
      h("strong", {}, formatSize(total)),
    ),
    h("div", { class: "category-chart-list" }, ...sorted.map((item) => {
      const share = total > 0 ? Math.min(100, item.size / total * 100) : 0;
      const openList = () => {
        // Category totals include every descendant, so show the same recursive
        // scope in the file list and remove filters that could hide matches.
        ($("#item-search") as HTMLInputElement).value = "";
        ($("#min-size") as HTMLInputElement).value = "";
        ($("#modified-age") as HTMLSelectElement).value = "0";
        ($("#search-subfolders") as HTMLInputElement).checked = true;
        ($("#sort-items") as HTMLSelectElement).value = "size-desc";
        ($("#type-filter") as HTMLSelectElement).value = item.category;
        renderList();
        setDiskView("list");
      };
      return h("button", { class: "category-chart-row", type: "button", onclick: openList, title: t("categoryOpenList") },
        h("span", { class: "category-chart-label" },
          h("i", { style: { background: COLOURS[item.category] } }),
          h("span", {}, t(NAMES[item.category])),
          h("small", {}, t("cleanupFiles", { count: formatCount(item.files) })),
        ),
        h("span", { class: "category-chart-value" }, formatSize(item.size), h("small", {}, percent(item.size, total))),
        h("span", { class: "category-chart-track" }, h("span", { style: { width: `${share}%`, background: COLOURS[item.category] } })),
      );
    })),
  );
}

function join(folder: string, name: string): string {
  const sep = folder.includes("\\") ? "\\" : "/";
  return folder.endsWith(sep) ? folder + name : folder + sep + name;
}

function open(item: Picked) {
  if (item.hasChildren) showFolder(item.id);
  else api.openItem(item.id);
}

function pick(item: Picked | null) {
  picked = item;
  setPicked(item !== null);
  map.selected = item?.id ?? null;
  map.draw();
  for (const row of document.querySelectorAll<HTMLElement>("#list .row")) {
    const on = Number(row.dataset.id) === item?.id;
    row.classList.toggle("selected", on);
    if (on) row.scrollIntoView({ block: "nearest" });
  }
  renderDetails();
}

function button(label: string, name: IconName, onclick: () => void, cls = "") {
  return h("button", { class: cls, onclick }, icon(name, 15), label);
}

function renderDetails() {
  const details = $("#details");
  if (!current) return;
  const folder = current.node;
  if (!picked) {
    details.replaceChildren(
      h("span", { class: "kind", style: { color: "var(--muted)" } }, icon("folder", 22)),
      h(
        "div",
        { class: "what" },
        h(
          "div",
          {},
          h("strong", {}, formatSize(folder.size)),
          ` ${t("inFiles", { count: formatCount(folder.files) })}`,
          lastScan ? h("span", { class: "muted" }, ` · ${t("scannedIn")} ${formatSeconds(lastScan.seconds)}`) : null,
          lastScan && lastScan.errors > 0
            ? h("span", { class: "muted" }, ` · ${t("scanErrors", { count: formatCount(lastScan.errors) })}`)
            : null,
          lastScan && lastScan.guarded > 0
            ? h(
                "span",
                { class: "muted", title: t("otherAppsSkipped") },
                ` · ${t("guardedFiles", { count: formatCount(lastScan.guarded) })} (`,
                h(
                  "a",
                  {
                    href: "#",
                    class: "link",
                    onclick: (e: Event) => {
                      e.preventDefault();
                      api.fullDiskAccess();
                    },
                  },
                  t("fullDiskAccess"),
                ),
                ")",
              )
            : null,
        ),
        h("div", { class: "path" }, current.path),
      ),
      button(`${t("showIn")} ${fileManager}`, "reveal", () => api.reveal(folder.id)),
    );
    return;
  }
  const item = picked;
  details.replaceChildren(
    h("span", { class: "kind", style: { color: colourOf(item) } }, icon(item.hasChildren ? "folder" : "file", 22)),
    h(
      "div",
      { class: "what" },
      h(
        "div",
        {},
        h("strong", {}, item.name),
        h("span", { class: "muted" }, ` · ${formatSize(item.size)} · ${t("percentOfFolder", { percent: percent(item.size, folder.size) })}`),
      ),
      h("div", { class: "path" }, join(current.path, item.name)),
    ),
    button(item.hasChildren ? t("openFolder") : t("open"), "open", () => open(item)),
    button(`${t("showIn")} ${fileManager}`, "reveal", () => api.reveal(item.id)),
    button(t("moveTo", { trash: trashName }), "trash", () => remove(item), "danger"),
  );
}

async function remove(item: Picked) {
  const freed = await trashItems([item.id], `“${item.name}”`, item.size);
  if (freed !== null) await refresh();
}

// The treemap talks back through these.
map.onSelect = (tile) => pick(tile);
map.onOpen = (tile) => open(tile);
map.onHover = (tile, x, y) => {
  if (!tile) {
    tooltip.hidden = true;
    return;
  }
  const rect = map.canvas.getBoundingClientRect();
  tooltip.replaceChildren(
    h("strong", {}, tile.name),
    h("div", {}, `${formatSize(tile.size)} · ${t("percentOfFolder", { percent: percent(tile.size, current?.node.size ?? 0) })}`),
    h("small", {}, tile.hasChildren ? t("doubleClickOpen") : t(NAMES[tile.category])),
  );
  tooltip.hidden = false;
  // Keep the tooltip inside the window.
  const left = Math.min(rect.left + x + 14, window.innerWidth - tooltip.offsetWidth - 8);
  const top = Math.min(rect.top + y + 14, window.innerHeight - tooltip.offsetHeight - 8);
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
};
