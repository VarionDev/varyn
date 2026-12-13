import { tx } from "./feature-locale";

const STORAGE_KEY = "varyn-scan-schedule-v1";

export interface ScanSchedule {
  enabled: boolean;
  path: string;
  time: string;
  lastRunDate: string;
}

const emptySchedule = (): ScanSchedule => ({ enabled: false, path: "", time: "09:00", lastRunDate: "" });

export function readScanSchedule(): ScanSchedule {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<ScanSchedule> | null;
    if (!value || typeof value !== "object") return emptySchedule();
    return {
      enabled: value.enabled === true,
      path: typeof value.path === "string" ? value.path : "",
      time: typeof value.time === "string" && /^\d{2}:\d{2}$/.test(value.time) ? value.time : "09:00",
      lastRunDate: typeof value.lastRunDate === "string" ? value.lastRunDate : "",
    };
  } catch {
    return emptySchedule();
  }
}

export function storeScanSchedule(schedule: ScanSchedule) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(schedule));
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

let timer: number | undefined;
let running = false;
let runScan: ((path: string) => Promise<boolean>) | undefined;

export function startScheduledScans(scan: (path: string) => Promise<boolean>) {
  runScan = scan;
  if (timer !== undefined) window.clearInterval(timer);
  void checkSchedule();
  timer = window.setInterval(() => void checkSchedule(), 20_000);
}

async function checkSchedule() {
  const schedule = readScanSchedule();
  if (!schedule.enabled || !schedule.path || !runScan || running) return;
  const now = new Date();
  const [hours, minutes] = schedule.time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return;
  const due = new Date(now);
  due.setHours(hours, minutes, 0, 0);
  if (now.getTime() < due.getTime() || schedule.lastRunDate === dateKey(now)) return;
  // Leave an in-progress user scan alone; the next timer tick will retry.
  const scanScreen = document.querySelector<HTMLElement>("#scanning");
  if (scanScreen && !scanScreen.hidden) return;

  running = true;
  schedule.lastRunDate = dateKey(now);
  storeScanSchedule(schedule);
  try {
    const completed = await runScan(schedule.path);
    showScheduleToast(tx(completed ? "scheduleFinished" : "scheduleFailed"));
  } catch (error) {
    console.error("Scheduled scan failed", error);
    showScheduleToast(tx("scheduleFailed"));
  } finally {
    running = false;
  }
}

function showScheduleToast(message: string) {
  const toast = document.querySelector<HTMLElement>("#schedule-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  window.setTimeout(() => { toast.hidden = true; }, 6500);
}

export function todayScheduleKey() {
  return dateKey(new Date());
}
