// Draws the treemap that Rust lays out, and works out which box the mouse
// is over. Rust does the maths; all we do here is paint rectangles.

import * as api from "./api";
import type { Category, NodeId, Tile } from "./api";
import { formatSize } from "./dom";
import type { Word } from "./locale";

export const COLOURS: Record<Category, string> = {
  folder: "#78869a",
  video: "#e47789",
  image: "#eea34a",
  audio: "#a98be8",
  archive: "#c7a36e",
  document: "#71afd9",
  code: "#57b895",
  app: "#e98258",
  other: "#94a1b2",
};

export const NAMES: Record<Category, Word> = {
  folder: "categoryFolder",
  video: "categoryVideo",
  image: "categoryImage",
  audio: "categoryAudio",
  archive: "categoryArchive",
  document: "categoryDocument",
  code: "categoryCode",
  app: "categoryApp",
  other: "categoryOther",
};

const dark = window.matchMedia("(prefers-color-scheme: dark)");
function isDarkTheme(): boolean {
  const theme = document.documentElement.dataset.theme;
  return theme ? theme === "dark" : dark.matches;
}
// These must match `header`, `LABEL_WIDTH` and `LABEL_HEIGHT` in
// core/src/treemap.rs, which decide which folders have room for a name.
const HEADER = 22;
const LABEL_WIDTH = 84;
const LABEL_HEIGHT = 48;

// Folders get a little lighter (or darker, in dark mode) at each level, so
// you can see where one ends and the next begins.
function folderColour(depth: number): string {
  const lightness = isDarkTheme() ? 22 + Math.min(depth, 4) * 2 : 96 - Math.min(depth, 4) * 2;
  return `hsl(216 12% ${lightness}%)`;
}

export class Treemap {
  private ctx: CanvasRenderingContext2D;
  // Everything that doesn't change when the mouse moves is drawn once,
  // here, and copied to the screen in one go.
  private base = document.createElement("canvas");
  private tiles: Tile[] = [];
  private folderId: NodeId | null = null;
  private hovered: Tile | null = null;
  private resizeTimer = 0;
  selected: NodeId | null = null;
  // When set, everything else fades out.
  highlight: Category | null = null;

  // Set these to hear about the mouse.
  onHover: (tile: Tile | null, x: number, y: number) => void = () => {};
  onSelect: (tile: Tile | null) => void = () => {};
  onOpen: (tile: Tile) => void = () => {};

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;

    canvas.addEventListener("mousemove", (e) => {
      const tile = this.hit(e.offsetX, e.offsetY);
      if (tile !== this.hovered) {
        this.hovered = tile;
        this.draw();
      }
      this.onHover(tile, e.offsetX, e.offsetY);
    });
    canvas.addEventListener("mouseleave", () => {
      this.hovered = null;
      this.draw();
      this.onHover(null, 0, 0);
    });
    canvas.addEventListener("click", (e) => {
      const tile = this.hit(e.offsetX, e.offsetY);
      this.selected = tile?.id ?? null;
      this.draw();
      this.onSelect(tile);
    });
    canvas.addEventListener("dblclick", (e) => {
      const tile = this.hit(e.offsetX, e.offsetY);
      if (tile) this.onOpen(tile);
    });

    // Lay out again when the window changes size, but not on every pixel.
    new ResizeObserver(() => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.reload(), 120);
    }).observe(canvas.parentElement!);
    dark.addEventListener("change", () => this.paintBase());
    document.addEventListener("varyn-theme-change", () => this.paintBase());
  }

  async show(id: NodeId) {
    this.folderId = id;
    this.selected = null;
    await this.reload();
  }

  async reload() {
    if (this.folderId === null) return;
    const { width, height } = this.canvas.parentElement!.getBoundingClientRect();
    if (width === 0 || height === 0) return; // Hidden, nothing to draw
    // A canvas has its own pixel size. On a high DPI screen we make it
    // bigger than it looks, so it isn't blurry.
    // Two full-size canvases are kept for hover highlighting. A capped backing
    // scale prevents those buffers from consuming hundreds of MB on 4K/HiDPI
    // displays while remaining crisp at normal window sizes.
    const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    for (const c of [this.canvas, this.base]) {
      c.width = Math.round(width * ratio);
      c.height = Math.round(height * ratio);
    }
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.tiles = await api.treemap(this.folderId, width, height);
    this.hovered = null;
    this.paintBase();
  }

  setHighlight(category: Category | null) {
    this.highlight = category;
    this.paintBase();
  }

  // The deepest box under a point. Children come after their parents in
  // the list, so the last match wins.
  private hit(x: number, y: number): Tile | null {
    for (let i = this.tiles.length - 1; i >= 0; i--) {
      const t = this.tiles[i];
      if (x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) return t;
    }
    return null;
  }

  private paintBase() {
    const ctx = this.base.getContext("2d")!;
    const ratio = this.base.width / Math.max(this.canvas.clientWidth, 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.base.width, this.base.height);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";

    for (const t of this.tiles) {
      if (t.hasChildren) this.paintFolder(ctx, t);
      else this.paintFile(ctx, t);
    }
    this.draw();
  }

  private paintFolder(ctx: CanvasRenderingContext2D, t: Tile) {
    const inset = 1;
    const radius = Math.min(8, t.w / 5, t.h / 5);
    ctx.beginPath();
    ctx.roundRect(t.x + inset, t.y + inset, Math.max(0, t.w - inset * 2), Math.max(0, t.h - inset * 2), radius);
    ctx.fillStyle = folderColour(t.depth);
    ctx.fill();
    ctx.strokeStyle = isDarkTheme() ? "rgba(255,255,255,.13)" : "rgba(25,35,48,.13)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (t.w >= LABEL_WIDTH && t.h >= LABEL_HEIGHT) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(t.x + inset, t.y + inset, Math.max(0, t.w - inset * 2), HEADER, [radius, radius, 0, 0]);
      ctx.clip();
      ctx.fillStyle = isDarkTheme() ? "rgba(255,255,255,.075)" : "rgba(25,35,48,.065)";
      ctx.fillRect(t.x + inset, t.y + inset, t.w - inset * 2, HEADER);
      ctx.restore();
      this.text(ctx, t, this.fitText(ctx, t.name, t.w - 18), t.x + 9, t.y + 5, isDarkTheme() ? "#f0f3f7" : "#26313e", "650 11px");
    }
  }

  private paintFile(ctx: CanvasRenderingContext2D, t: Tile) {
    const faded = this.highlight !== null && this.highlight !== t.category;
    const colour = COLOURS[t.category];
    if (faded) {
      ctx.fillStyle = isDarkTheme() ? "#2a2f37" : "#dde1e6";
      ctx.fillRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
      return;
    }
    const inset = 1.25;
    const radius = Math.min(6, t.w / 5, t.h / 5);
    const shade = ctx.createLinearGradient(t.x, t.y, t.x + t.w, t.y + t.h);
    shade.addColorStop(0, mix(colour, "#ffffff", 0.075));
    shade.addColorStop(1, mix(colour, "#000000", 0.09));
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.roundRect(t.x + inset, t.y + inset, Math.max(0, t.w - inset * 2), Math.max(0, t.h - inset * 2), radius);
    ctx.fill();
    ctx.strokeStyle = isDarkTheme() ? "rgba(12,16,22,.48)" : "rgba(255,255,255,.56)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (t.w >= 82 && t.h >= 40) {
      this.text(ctx, t, this.fitText(ctx, t.name, t.w - 20), t.x + 9, t.y + 8, isDarkTheme() ? "rgba(255,255,255,.98)" : "rgba(25,32,42,.92)", "650 11px");
      if (t.h >= 48) {
        this.text(ctx, t, formatSize(t.size), t.x + 9, t.y + 24, isDarkTheme() ? "rgba(255,255,255,.78)" : "rgba(25,32,42,.68)", "10px");
      }
    }
  }

  private fitText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string {
    if (ctx.measureText(value).width <= maxWidth) return value;
    let text = value;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxWidth) text = text.slice(0, -1);
    return text.length > 1 ? `${text}…` : "";
  }

  private text(ctx: CanvasRenderingContext2D, t: Tile, text: string, x: number, y: number, colour: string, font: string) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(t.x + 2, t.y, t.w - 6, t.h);
    ctx.clip();
    ctx.font = `${font} system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = colour;
    ctx.direction = document.documentElement.dir === "rtl" ? "rtl" : "ltr";
    ctx.textAlign = "left";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Copies the base picture to the screen, then adds the hover and
  // selection outlines on top.
  draw() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.base, 0, 0);
    const ratio = this.canvas.width / Math.max(this.canvas.clientWidth, 1);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    if (this.hovered) {
      const t = this.hovered;
      ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
      ctx.beginPath();
      ctx.roundRect(t.x + 1, t.y + 1, Math.max(0, t.w - 2), Math.max(0, t.h - 2), Math.min(6, t.w / 5, t.h / 5));
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.88)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    const selected = this.tiles.find((t) => t.id === this.selected);
    if (selected) {
      ctx.strokeStyle = isDarkTheme() ? "#d9f99d" : "#166534";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(selected.x + 1.5, selected.y + 1.5, Math.max(0, selected.w - 3), Math.max(0, selected.h - 3), Math.min(7, selected.w / 5, selected.h / 5));
      ctx.stroke();
    }
  }
}

// Mixes two #rrggbb colours. `amount` 0 gives `a`, 1 gives `b`.
function mix(a: string, b: string, amount: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const channel = (shift: number) => {
    const ca = (pa >> shift) & 255;
    const cb = (pb >> shift) & 255;
    return Math.round(ca + (cb - ca) * amount);
  };
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}
