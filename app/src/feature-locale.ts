import { currentLanguage } from "./locale";

type ExtraKey =
  | "cleanupChooseMode" | "cleanupChooseModeHint" | "cleanupRecycleMode" | "cleanupPermanentMode"
  | "cleanupConfirmRecycle" | "cleanupConfirmPermanent" | "cleanupDoneRecycle" | "cleanupDonePermanent"
  | "modifiedAge" | "modifiedAny" | "modified30" | "modified90" | "modified180" | "modified365"
  | "sortOldest" | "sortNewest" | "reportCurrent" | "reportPrevious" | "reportAdded"
  | "reportRemoved" | "reportChanged" | "reportSizeDelta" | "reportNoChanges" | "reportTruncated" | "reportExportCompare" | "includeSubfolders"| "reportDifferentScans";

const extra: Record<"en" | "fa" | "ar", Record<ExtraKey, string>> = {
  en: {
    cleanupChooseMode: "Choose how to clean",
    cleanupChooseModeHint: "Choose whether to move selected files to the Recycle Bin or delete them permanently.",
    cleanupRecycleMode: "Move to Recycle Bin",
    cleanupPermanentMode: "Delete permanently",
    cleanupConfirmRecycle: "Move {files} files ({size}) to the Recycle Bin?",
    cleanupConfirmPermanent: "Permanently delete {files} files ({size})? This cannot be undone.",
    cleanupDoneRecycle: "Moved {files} files to the Recycle Bin ({size}).",
    cleanupDonePermanent: "Permanently deleted {files} files ({size}).",
    modifiedAge: "Last modified",
    modifiedAny: "Any time",
    modified30: "Over 30 days ago",
    modified90: "Over 90 days ago",
    modified180: "Over 6 months ago",
    modified365: "Over a year ago",
    sortOldest: "Oldest modified",
    sortNewest: "Recently modified",
    reportCurrent: "Newer scan",
    reportPrevious: "Older scan",
    reportAdded: "Added",
    reportRemoved: "Removed",
    reportChanged: "Changed",
    reportSizeDelta: "Total size change",
    reportNoChanges: "No file or folder changes were found.",
    reportTruncated: "Comparison is partial: a scan exceeded 100,000 items or the change list exceeded 10,000.",
    reportExportCompare: "Export comparison CSV",
    includeSubfolders: "Search subfolders too",
    reportDifferentScans: "These scans are from different locations and cannot be compared.",
  },
  fa: {
    cleanupChooseMode: "روش پاک‌سازی را انتخاب کنید",
    cleanupChooseModeHint: "فایل‌ها به سطل بازیافت منتقل شوند یا برای همیشه حذف شوند؟",
    cleanupRecycleMode: "انتقال به سطل بازیافت",
    cleanupPermanentMode: "حذف دائمی",
    cleanupConfirmRecycle: "{files} فایل ({size}) به سطل بازیافت منتقل شوند؟",
    cleanupConfirmPermanent: "{files} فایل ({size}) برای همیشه حذف شوند؟ این کار برگشت‌پذیر نیست.",
    cleanupDoneRecycle: "{files} فایل ({size}) به سطل بازیافت منتقل شد.",
    cleanupDonePermanent: "{files} فایل ({size}) برای همیشه حذف شد.",
    modifiedAge: "آخرین تغییر",
    modifiedAny: "همهٔ زمان‌ها",
    modified30: "قدیمی‌تر از ۳۰ روز",
    modified90: "قدیمی‌تر از ۹۰ روز",
    modified180: "قدیمی‌تر از ۶ ماه",
    modified365: "قدیمی‌تر از یک سال",
    sortOldest: "قدیمی‌ترین تغییر",
    sortNewest: "تازه‌ترین تغییر",
    reportCurrent: "اسکن جدیدتر",
    reportPrevious: "اسکن قدیمی‌تر",
    reportAdded: "افزوده‌شده",
    reportRemoved: "حذف‌شده",
    reportChanged: "تغییریافته",
    reportSizeDelta: "تغییر حجم کل",
    reportNoChanges: "تغییری در فایل‌ها یا پوشه‌ها پیدا نشد.",
    reportTruncated: "مقایسه کامل نیست: یکی از اسکن‌ها بیش از ۱۰۰٬۰۰۰ مورد یا فهرست تغییرها بیش از ۱۰٬۰۰۰ مورد داشته است.",
    reportExportCompare: "خروجی CSV مقایسه",
    includeSubfolders: "جست‌وجو در زیرپوشه‌ها",
    reportDifferentScans: "این اسکن‌ها مربوط به مسیرهای متفاوتی هستند و امکان مقایسه آن‌ها وجود ندارد.",
  },
  ar: {
    cleanupChooseMode: "اختر طريقة التنظيف",
    cleanupChooseModeHint: "اختر نقل الملفات إلى سلة المحذوفات أو حذفها نهائيًا.",
    cleanupRecycleMode: "نقل إلى سلة المحذوفات",
    cleanupPermanentMode: "حذف نهائي",
    cleanupConfirmRecycle: "نقل {files} ملفًا ({size}) إلى سلة المحذوفات؟",
    cleanupConfirmPermanent: "حذف {files} ملفًا ({size}) نهائيًا؟ لا يمكن التراجع.",
    cleanupDoneRecycle: "تم نقل {files} ملفًا ({size}) إلى سلة المحذوفات.",
    cleanupDonePermanent: "تم حذف {files} ملفًا ({size}) نهائيًا.",
    modifiedAge: "آخر تعديل",
    modifiedAny: "كل الأوقات",
    modified30: "أقدم من ٣٠ يومًا",
    modified90: "أقدم من ٩٠ يومًا",
    modified180: "أقدم من ٦ أشهر",
    modified365: "أقدم من سنة",
    sortOldest: "الأقدم تعديلًا",
    sortNewest: "الأحدث تعديلًا",
    reportCurrent: "الفحص الأحدث",
    reportPrevious: "الفحص الأقدم",
    reportAdded: "مضاف",
    reportRemoved: "محذوف",
    reportChanged: "متغير",
    reportSizeDelta: "تغير الحجم الإجمالي",
    reportNoChanges: "لم يتم العثور على تغييرات في الملفات أو المجلدات.",
    reportTruncated: "المقارنة غير مكتملة: تجاوز أحد الفحصين ١٠٠٬٠٠٠ عنصر أو تجاوزت قائمة التغييرات ١٠٬٠٠٠ عنصر.",
    reportExportCompare: "تصدير المقارنة بصيغة CSV",
    includeSubfolders: "البحث داخل المجلدات الفرعية",
    reportDifferentScans: "عمليات الفحص هذه تخص مواقع مختلفة ولا يمكن مقارنتها.",
  },
};

export function tx(key: ExtraKey, vars: Record<string, string | number> = {}): string {
  return Object.entries(vars).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), extra[currentLanguage()][key]);
}

export type { ExtraKey };
