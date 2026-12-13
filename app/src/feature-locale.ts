import { currentLanguage } from "./locale";

type ExtraKey =
  | "cleanupChooseMode" | "cleanupChooseModeHint" | "cleanupRecycleMode" | "cleanupPermanentMode"
  | "cleanupConfirmRecycle" | "cleanupConfirmPermanent" | "cleanupDoneRecycle" | "cleanupDonePermanent"
  | "modifiedAge" | "modifiedAny" | "modified30" | "modified90" | "modified180" | "modified365"
  | "sortOldest" | "sortNewest" | "reportCurrent" | "reportPrevious" | "reportAdded"
  | "reportRemoved" | "reportChanged" | "reportSizeDelta" | "reportNoChanges" | "reportTruncated" | "reportExportCompare" | "includeSubfolders"| "reportDifferentScans"
  | "navWorkspace" | "navManage" | "navOverview" | "navScan" | "navScanHint" | "navCleanup" | "navCleanupHint" | "navApps" | "navAppsHint" | "navReports" | "navSettings" | "navReady" | "navRecent" | "navRecentHint" | "navTools"
  | "startupTitle" | "startupLaunch" | "startupLaunchHint" | "scheduleTitle" | "scheduleEnabled" | "scheduleTime" | "scheduleFolder" | "scheduleChooseFolder" | "scheduleHint" | "scheduleChooseFirst" | "scheduleFinished" | "scheduleFailed";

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
    reportTruncated: "Comparison is partial: a scan exceeded 1,000,000 items or the change list exceeded 50,000.",
    reportExportCompare: "Export comparison CSV",
    includeSubfolders: "Search subfolders too",
    reportDifferentScans: "Select two different scans to compare.",
    navWorkspace: "Workspace", navManage: "Organize", navOverview: "Overview", navScan: "Scan a folder", navScanHint: "Choose a drive or a folder to explore its contents.", navCleanup: "Cleanup", navCleanupHint: "Review caches and temporary files.", navApps: "Applications", navAppsHint: "Uninstall apps and review their leftovers.", navReports: "Scan reports", navSettings: "Settings", navReady: "Ready", navRecent: "Recent scans", navRecentHint: "Pick up where you left off.", navTools: "Tools",
    startupTitle: "Startup", startupLaunch: "Launch Varyn when I sign in", startupLaunchHint: "Varyn will start when you sign in to your computer.", scheduleTitle: "Scheduled scan", scheduleEnabled: "Run a scan every day", scheduleTime: "Scan time", scheduleFolder: "Choose folder", scheduleChooseFolder: "Choose folder…", scheduleHint: "The scan runs while Varyn is open. If it is closed, it runs when Varyn next opens that day.", scheduleChooseFirst: "Choose a folder before enabling the schedule.", scheduleFinished: "Scheduled scan completed.", scheduleFailed: "Scheduled scan could not be completed.",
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
    reportTruncated: "مقایسه کامل نیست: یکی از اسکن‌ها بیش از ۱٬۰۰۰٬۰۰۰ مورد یا فهرست تغییرها بیش از ۵۰٬۰۰۰ مورد داشته است.",
    reportExportCompare: "خروجی CSV مقایسه",
    includeSubfolders: "جست‌وجو در زیرپوشه‌ها",
    reportDifferentScans: "برای مقایسه، دو اسکن متفاوت را انتخاب کنید.",
    navWorkspace: "فضای کار", navManage: "مدیریت", navOverview: "نمای کلی", navScan: "اسکن پوشه", navScanHint: "برای بررسی محتویات، یک دیسک یا پوشه انتخاب کنید.", navCleanup: "پاک‌سازی", navCleanupHint: "حافظه‌های پنهان و فایل‌های موقت را بررسی کنید.", navApps: "برنامه‌ها", navAppsHint: "برنامه‌ها را حذف و باقی‌مانده‌هایشان را بررسی کنید.", navReports: "گزارش اسکن", navSettings: "تنظیمات", navReady: "آماده", navRecent: "اسکن‌های اخیر", navRecentHint: "اسکن را از همان‌جا ادامه دهید.", navTools: "ابزارها",
    startupTitle: "شروع به کار", startupLaunch: "اجرای Varyn پس از ورود به سیستم", startupLaunchHint: "Varyn هنگام ورود شما به رایانه اجرا می‌شود.", scheduleTitle: "زمان‌بندی اسکن", scheduleEnabled: "اجرای اسکن هر روز", scheduleTime: "زمان اسکن", scheduleFolder: "انتخاب پوشه", scheduleChooseFolder: "انتخاب پوشه…", scheduleHint: "اسکن وقتی اجرا می‌شود که Varyn باز باشد. اگر بسته باشد، در همان روز و هنگام اجرای بعدی Varyn انجام می‌شود.", scheduleChooseFirst: "برای فعال‌کردن زمان‌بندی، ابتدا پوشه‌ای انتخاب کنید.", scheduleFinished: "اسکن زمان‌بندی‌شده انجام شد.", scheduleFailed: "اسکن زمان‌بندی‌شده انجام نشد.",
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
    reportTruncated: "المقارنة غير مكتملة: تجاوز أحد الفحصين ١٬٠٠٠٬٠٠٠ عنصر أو تجاوزت قائمة التغييرات ٥٠٬٠٠٠ عنصر.",
    reportExportCompare: "تصدير المقارنة بصيغة CSV",
    includeSubfolders: "البحث داخل المجلدات الفرعية",
    reportDifferentScans: "اختر فحصين مختلفين للمقارنة.",
    navWorkspace: "مساحة العمل", navManage: "إدارة", navOverview: "نظرة عامة", navScan: "فحص مجلد", navScanHint: "اختر قرصاً أو مجلداً لاستكشاف محتوياته.", navCleanup: "التنظيف", navCleanupHint: "راجع ذاكرات التخزين والملفات المؤقتة.", navApps: "التطبيقات", navAppsHint: "أزل التطبيقات وراجع مخلفاتها.", navReports: "تقارير الفحص", navSettings: "الإعدادات", navReady: "جاهز", navRecent: "عمليات الفحص الأخيرة", navRecentHint: "تابع من حيث توقفت.", navTools: "الأدوات",
    startupTitle: "بدء التشغيل", startupLaunch: "تشغيل Varyn عند تسجيل الدخول", startupLaunchHint: "سيبدأ Varyn عند تسجيل الدخول إلى الكمبيوتر.", scheduleTitle: "الفحص المجدول", scheduleEnabled: "إجراء فحص كل يوم", scheduleTime: "وقت الفحص", scheduleFolder: "اختيار مجلد", scheduleChooseFolder: "اختيار مجلد…", scheduleHint: "يعمل الفحص عندما يكون Varyn مفتوحًا. إذا كان مغلقًا، فسيعمل عند فتحه مجددًا في اليوم نفسه.", scheduleChooseFirst: "اختر مجلدًا قبل تفعيل الجدولة.", scheduleFinished: "اكتمل الفحص المجدول.", scheduleFailed: "تعذر إكمال الفحص المجدول.",
  },
};

export function tx(key: ExtraKey, vars: Record<string, string | number> = {}): string {
  return Object.entries(vars).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), extra[currentLanguage()][key]);
}

export type { ExtraKey };
