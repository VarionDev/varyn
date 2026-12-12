// A few small helpers so we don't need a framework.
import { localeCode } from "./locale";

type Child = Node | string | null | undefined | false;

// Makes an element. `h("p", { class: "note" }, "Hello")` is <p class="note">Hello</p>.
// Text always goes in as text, never as HTML, so a file called
// "<script>.txt" can't do anything nasty.
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2), value as EventListener);
    } else if (key === "class") {
      el.className = String(value);
    } else if (key === "style" && typeof value === "object") {
      Object.assign(el.style, value);
    } else if (value === true) {
      el.setAttribute(key, "");
    } else {
      el.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child);
  }
  return el;
}

export function $(selector: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`no element matches ${selector}`);
  return el;
}

// The same as format_size in core/src/size.rs.
export function formatSize(bytes: number): string {
  const units = ["KB", "MB", "GB", "TB", "PB", "EB"];
  if (bytes < 1000) return `${bytes} B`;
  let value = bytes;
  let unit = "B";
  for (const u of units) {
    value /= 1000;
    unit = u;
    if (value < 1000) break;
  }
  return `${value.toLocaleString(localeCode(), { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString(localeCode());
}

export function percent(part: number, whole: number): string {
  if (whole === 0) return new Intl.NumberFormat(localeCode(), { style: "percent", maximumFractionDigits: 0 }).format(0);
  const ratio = part / whole;
  if (ratio < 0.01) return `<${new Intl.NumberFormat(localeCode(), { style: "percent", maximumFractionDigits: 0 }).format(0.01)}`;
  return new Intl.NumberFormat(localeCode(), { style: "percent", maximumFractionDigits: 0 }).format(ratio);
}
