// Things you can do to a file, shared by every part of the window.

import { ask, message } from "@tauri-apps/plugin-dialog";
import * as api from "./api";
import { $, formatCount, formatSize } from "./dom";
import { t } from "./locale";

const platform = navigator.userAgent;

// What the file manager is called here.
export const fileManager = platform.includes("Mac")
  ? "Finder"
  : platform.includes("Windows")
    ? "Explorer"
    : "Files";

export const trashName = platform.includes("Windows") ? "Recycle Bin" : "Trash";

// Asks first, then moves things to the Trash. Returns the bytes freed, or
// null if the user changed their mind.
export async function trashItems(ids: api.NodeId[], what: string, size: number): Promise<number | null> {
  const sure = await ask(
    t("confirmMove", { what, size: formatSize(size), trash: trashName }),
    { title: "Varyn", kind: "warning", okLabel: t("moveTo", { trash: trashName }), cancelLabel: t("cancel") },
  );
  if (!sure) return null;

  // Moving thousands of files takes a while, so cover the window with a
  // progress bar. It also stops you clicking on things that are going.
  const overlay = $("#trashing");
  const fill = overlay.querySelector<HTMLElement>(".progress > div")!;
  $("#trash-title").textContent = t("moving", { what, trash: trashName });
  $("#trash-stats").textContent = `0 of ${formatSize(size)}`;
  fill.style.width = "0%";
  const stop = $("#trash-cancel") as HTMLButtonElement;
  stop.disabled = false;
  stop.textContent = t("stop");
  stop.onclick = () => {
    stop.disabled = true;
    stop.textContent = t("stopMoving");
    api.cancelTrash();
  };
  overlay.hidden = false;
  const unlisten = await api.onTrashProgress((p) => {
    fill.style.width = `${(p.done / p.total) * 100}%`;
    $("#trash-stats").textContent =
      p.total > 1
        ? `${formatSize(p.bytes)} / ${formatSize(size)} · ${t("progressOf", { done: formatCount(p.done), total: formatCount(p.total) })}`
        : `${formatSize(p.bytes)} / ${formatSize(size)}`;
  });
  let result: api.TrashResult;
  try {
    result = await api.trash(ids);
  } finally {
    unlisten();
    overlay.hidden = true;
  }
  if (result.failed.length > 0) {
    await message(`${t("someMoveFailed")}\n\n${result.failed.slice(0, 8).join("\n")}`, {
      title: "Varyn",
      kind: "error",
    });
  }
  return result.freed;
}
