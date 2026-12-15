export type Language = "en" | "fa" | "ar";

const words = {
  en: {
    tagline: "See what's filling your disk.", scan: "Scan", choose: "Choose a folder…", settings: "Settings",
    home: "Home folder", recent: "Recent", cancel: "Cancel", disk: "Disk", junk: "Developer junk",
    duplicates: "Duplicates", name: "Name", size: "Size", newScan: "New scan", stay: "Stay on one drive",
    stayHelp: "Don't scan other disks or network shares mounted inside a folder.", ignore: "Ignore duplicates smaller than",
    never: "Never scan", add: "Add folder…", save: "Save", free: "free of", files: "files", start: "Starting…",
    stop: "Stop", noJunk: "No developer junk", noJunkHint: "No node_modules, no build folders, no caches. Tidy!",
    lookingJunk: "Looking for junk…", comparing: "Comparing files. This reads them, so it can take a minute…",
    noDuplicates: "No duplicates", unique: "Every file here is one of a kind.", wasted: "could be saved",
    show: "Show", selected: "selected in", folders: "folders", file: "file", developerJunk: "Developer junk",
    junkHint: "Folders that programming tools make and can make again: installed packages, build output and download caches. Deleting them is safe, but the next build will take longer while they come back.",
    tickAll: "Select or clear all", copiesOf: "copies of", folderEmpty: "This folder is empty.",
    openFolder: "Open folder", open: "Open", showIn: "Show in", scannedIn: "scanned in",
    unreadable: "Varyn could not read this folder", duplicateLead: "These files are byte for byte identical. One copy is kept and the rest are selected.",
    chooseFolderTitle: "Choose a folder to scan", remove: "Remove", scanAgain: "Scan again", scanAnother: "Scan another folder or disk",
    scanFiles: "{count} files", scanErrors: "{count} items could not be read", guardedFiles: "{count} protected folders skipped",
    fullDiskAccess: "Allow Full Disk Access", selectedCount: "{count} selected", selectedFolders: "{count} folders",
    selectedFiles: "{count} files", inFiles: "in {count} files", percentOfFolder: "{percent} of this folder",
    otherAppsSkipped: "Other apps' data skipped", doubleClickOpen: "Double-click to open",
    fileCount: "{count} files", folderCount: "{count} folders",
    confirmMove: "Move {what} ({size}) to the {trash}? You can restore it until you empty the {trash}.",
    moving: "Moving {what} to the {trash}", progressOf: "{done} of {total}", someMoveFailed: "Some items could not be moved:",
    stopMoving: "Stopping…", moveTo: "Move to {trash}", filesUnit: "files", folderUnit: "folders",
    categoryFolder: "Folders", categoryVideo: "Video", categoryImage: "Images", categoryAudio: "Audio",
    categoryArchive: "Archives", categoryDocument: "Documents", categoryCode: "Code", categoryApp: "Apps", categoryOther: "Other",
    search: "Search names…", filterType: "File type", allTypes: "All types", minSize: "Minimum size (MB)",
    sortBy: "Sort", sortName: "Name", sortSmall: "Smallest first", sortLarge: "Largest first", clearFilters: "Clear",
    reports: "Scan reports", reportHistory: "Recent scans", compareScans: "Compare with previous scan",
    exportCsv: "Export CSV", noReports: "No saved scans yet.", scannedAt: "Scanned", totalSize: "Total size",
    difference: "Change", larger: "larger", smaller: "smaller", unchanged: "no change", added: "added", removed: "removed",
    reportSameRoot: "Compare scans of the same folder or disk.", saveReport: "Save report", theme: "Appearance",
    themeSystem: "System", themeLight: "Light", themeDark: "Dark", reportExported: "Report exported.",
    nothingScanned: "Nothing has been scanned yet.", scanFinished: "Scan complete", wait: "Please wait…",
    exportFailed: "Could not export the report: {error}", minSizePlaceholder: "Any size", language: "Language",
    version: "Version {version}", authorCredit: "By Varion", githubLink: "GitHub", telegramLink: "Telegram channel", menuApp: "Varyn", menuFile: "File", menuView: "View", menuItem: "Item", menuHelp: "Help",
    menuScanFolder: "Scan folder…", menuScanHome: "Scan home folder", menuScanAgain: "Scan again",
    menuStart: "Start screen", menuSettings: "Settings…", menuDisk: "Disk", menuJunk: "Developer junk",
    menuDuplicates: "Duplicates", menuUp: "Enclosing folder", menuTop: "Top folder", menuOpen: "Open",
    menuReveal: "Show in {manager}", menuCopyPath: "Copy path", menuTrash: "Move to {trash}",
    menuUpdates: "Check for updates…", menuAbout: "About Varyn", menuGitHub: "Varyn on GitHub",
    menuTutorial: "Read the tutorial", menuIssue: "Report a problem…", menuHide: "Hide Varyn",
    menuQuit: "Quit Varyn", menuExit: "Exit", menuServices: "Services", menuMinimize: "Minimize",
    menuMaximize: "Maximize", menuRestore: "Restore", menuHideOthers: "Hide others", menuShowAll: "Show all",
    updateFailed: "Could not check for updates.", upToDate: "You have the latest version of Varyn.", updateNow: "Update and restart", downloading: "Downloading…", updateAvailable: "Varyn {version} is available.", minimize: "Minimize", maximize: "Maximize", close: "Close", restore: "Restore",
    cleanup: "Cleanup", cleanupTitle: "Make room for what matters.", cleanupIntro: "Review old temporary files and rebuildable caches before cleaning.", cleanupScan: "Find cleanable files", cleanupAgain: "Scan again", cleanupFound: "Found", cleanupSafe: "safe to clean", cleanupEmpty: "Nothing old enough to clean was found.", cleanupSelected: "Selected to clean", cleanupButton: "Clean selected", cleanupWorking: "Finding cleanable files…", cleanupConfirm: "Permanently delete {files} old files ({size})? Caches can be rebuilt, but this action cannot be undone.", cleanupDone: "Removed {files} files and freed {size}.", cleanupFailed: "{count} files could not be removed. Review the lock details below, close the related apps and scan again.", cleanupFiles: "{count} files", cleanupAdmin: "Needs administrator access", cleanupAdminHint: "Windows keeps update leftovers protected. Restart Varyn as administrator to inspect and clean them.", cleanupRestartAdmin: "Restart as administrator", cleanupSafeBadge: "SAFE", cleanupNeedsAdmin: "NEEDS ADMIN", cleanupCloseApps: "Locked files are reported after cleanup with example names so you can find and close the app using them.", cleanupExamples: "Largest files found", cleanupNoSelection: "Select at least one cleanup group.", cleanupTemporary: "Temporary files", cleanupTemporaryHint: "Old temporary files left behind by apps. Only files older than one day are listed.", cleanupCrash: "Crash reports", cleanupCrashHint: "Old diagnostic reports. Kept for 14 days before they are offered.", cleanupAppCache: "App caches", cleanupAppCacheHint: "Rebuildable caches from Discord, VS Code, Slack, Teams, Spotify and Zoom.", cleanupBrowserCache: "Browser cache", cleanupBrowserCacheHint: "Saved copies of web pages. Cookies and sign-in data are never included.", cleanupShader: "Graphics shader cache", cleanupShaderHint: "Prebuilt graphics data. Games may rebuild it and load more slowly once.", cleanupUpdate: "Windows Update leftovers", cleanupBack: "Back", cleanupSpaceMap: "Space map", cleanupAppNote: "Close the app first if its cache files are locked.", cleanupDesktopOnly: "Run Varyn desktop to scan local cleanup candidates.", cleanupScanFailed: "Could not scan cleanup locations. Check folder access and try again.", cleanupAdminRestartFailed: "Could not restart Varyn with administrator access.",
    cleanupLockedHint: "The operating system confirmed {count} files are locked:",
    viewChart: "Categories", viewList: "File list", viewMap: "Treemap", categoryOverview: "Space by category", categoryOverviewHint: "Select a category to see its files.", categoryOpenList: "Show files in this category.", categoryMapHint: "Point at a category to highlight it on the treemap.",
  },
  fa: {
    tagline: "ببینید چه چیزی فضای دیسک را پر کرده است.", scan: "اسکن", choose: "انتخاب پوشه…", settings: "تنظیمات",
    home: "پوشهٔ خانه", recent: "موارد اخیر", cancel: "لغو", disk: "دیسک", junk: "فایل‌های اضافی توسعه‌دهندگان",
    duplicates: "فایل‌های تکراری", name: "نام", size: "حجم", newScan: "اسکن جدید", stay: "فقط در همین دیسک بمان",
    stayHelp: "دیسک‌های دیگر یا پوشه‌های شبکهٔ داخل این پوشه اسکن نشوند.", ignore: "نادیده گرفتن فایل‌های تکراری کوچک‌تر از",
    never: "هرگز اسکن نشود", add: "افزودن پوشه…", save: "ذخیره", free: "خالی از", files: "فایل", start: "در حال شروع…",
    stop: "توقف", noJunk: "فایل اضافی توسعه‌دهندگان پیدا نشد",
    noJunkHint: "نه پوشهٔ node_modules، نه فایل‌های ساخت و نه حافظهٔ موقت؛ همه‌چیز مرتب است!",
    lookingJunk: "در حال جست‌وجوی فایل‌های اضافی…", comparing: "در حال مقایسهٔ فایل‌ها. خواندن آن‌ها ممکن است کمی طول بکشد…",
    noDuplicates: "فایل تکراری پیدا نشد", unique: "همهٔ فایل‌های اینجا یکتا هستند.", wasted: "فضای قابل‌بازیابی",
    show: "نمایش", selected: "انتخاب‌شده در", folders: "پوشه", file: "فایل", developerJunk: "فایل‌های اضافی توسعه‌دهندگان",
    junkHint: "پوشه‌هایی که ابزارهای برنامه‌نویسی می‌سازند و می‌توان دوباره ساخت: بسته‌های نصب‌شده، خروجی ساخت و حافظهٔ موقت دانلود. حذفشان امن است، اما ساخت بعدی بیشتر طول می‌کشد.",
    tickAll: "انتخاب یا لغو انتخاب همه", copiesOf: "نسخه از", folderEmpty: "این پوشه خالی است.",
    openFolder: "باز کردن پوشه", open: "باز کردن", showIn: "نمایش در", scannedIn: "زمان اسکن",
    unreadable: "Varyn اجازهٔ دسترسی به این پوشه را نداشت",
    duplicateLead: "این فایل‌ها بایت‌به‌بایت یکسان‌اند. از هر گروه یک نسخه نگه داشته شده و بقیه برای حذف انتخاب شده‌اند.",
    chooseFolderTitle: "انتخاب پوشه برای اسکن", remove: "حذف از فهرست", scanAgain: "اسکن دوباره", scanAnother: "اسکن پوشه یا دیسک دیگر",
    scanFiles: "{count} فایل", scanErrors: "{count} مورد خوانده نشد", guardedFiles: "{count} پوشهٔ محافظت‌شده رد شد",
    fullDiskAccess: "دادن دسترسی کامل به دیسک", selectedCount: "{count} مورد انتخاب شد", selectedFolders: "{count} پوشه",
    selectedFiles: "{count} فایل", inFiles: "در {count} فایل", percentOfFolder: "{percent} از این پوشه",
    otherAppsSkipped: "داده‌های برنامه‌های دیگر رد شد", doubleClickOpen: "برای باز کردن دوبار کلیک کنید",
    fileCount: "{count} فایل", folderCount: "{count} پوشه",
    confirmMove: "{what} با حجم {size} به {trash} منتقل شود؟ تا وقتی سطل را خالی نکرده‌اید، می‌توانید آن را برگردانید.",
    moving: "در حال انتقال {what} به {trash}", progressOf: "{done} از {total}", someMoveFailed: "انتقال بعضی موارد انجام نشد:",
    stopMoving: "در حال توقف…", moveTo: "انتقال به {trash}", filesUnit: "فایل", folderUnit: "پوشه",
    categoryFolder: "پوشه‌ها", categoryVideo: "ویدئو", categoryImage: "تصاویر", categoryAudio: "صوت",
    categoryArchive: "بایگانی‌ها", categoryDocument: "اسناد", categoryCode: "کد", categoryApp: "برنامه‌ها", categoryOther: "سایر",
    search: "جست‌وجوی نام…", filterType: "نوع فایل", allTypes: "همهٔ انواع", minSize: "حداقل حجم (مگابایت)",
    sortBy: "مرتب‌سازی", sortName: "نام", sortSmall: "کوچک‌ترین اول", sortLarge: "بزرگ‌ترین اول", clearFilters: "پاک‌کردن",
    reports: "گزارش اسکن", reportHistory: "اسکن‌های اخیر", compareScans: "مقایسه با اسکن قبلی",
    exportCsv: "خروجی CSV", noReports: "هنوز گزارشی ذخیره نشده است.", scannedAt: "زمان اسکن", totalSize: "حجم کل",
    difference: "تغییر", larger: "بیشتر", smaller: "کمتر", unchanged: "بدون تغییر", added: "افزوده شد", removed: "حذف شد",
    reportSameRoot: "اسکن‌های یک پوشه یا دیسک را با هم مقایسه کنید.", saveReport: "ذخیرهٔ گزارش", theme: "نمایش",
    themeSystem: "هماهنگ با سیستم", themeLight: "روشن", themeDark: "تیره", reportExported: "گزارش ذخیره شد.",
    nothingScanned: "هنوز چیزی اسکن نشده است.", scanFinished: "اسکن کامل شد", wait: "لطفاً صبر کنید…",
    exportFailed: "ذخیرهٔ گزارش ناموفق بود: {error}", minSizePlaceholder: "بدون محدودیت", language: "زبان",
    version: "نسخهٔ {version}", authorCredit: "سازنده: Varion", githubLink: "گیت‌هاب", telegramLink: "کانال تلگرام", menuApp: "Varyn", menuFile: "پرونده", menuView: "نمایش", menuItem: "مورد", menuHelp: "راهنما",
    menuScanFolder: "اسکن پوشه…", menuScanHome: "اسکن پوشهٔ خانه", menuScanAgain: "اسکن دوباره",
    menuStart: "صفحهٔ آغاز", menuSettings: "تنظیمات…", menuDisk: "دیسک", menuJunk: "فایل‌های اضافی توسعه‌دهندگان",
    menuDuplicates: "فایل‌های تکراری", menuUp: "پوشهٔ بالاتر", menuTop: "پوشهٔ اصلی", menuOpen: "باز کردن",
    menuReveal: "نمایش در {manager}", menuCopyPath: "کپی مسیر", menuTrash: "انتقال به {trash}",
    menuUpdates: "بررسی به‌روزرسانی…", menuAbout: "دربارهٔ Varyn", menuGitHub: "Varyn در گیت‌هاب",
    menuTutorial: "خواندن آموزش", menuIssue: "گزارش مشکل…", menuHide: "پنهان کردن Varyn",
    menuQuit: "خروج از Varyn", menuExit: "خروج", menuServices: "سرویس‌ها", menuMinimize: "کوچک‌سازی",
    menuMaximize: "بزرگ‌نمایی", menuRestore: "بازگردانی", menuHideOthers: "پنهان کردن بقیه", menuShowAll: "نمایش همه",
    updateFailed: "بررسی به‌روزرسانی ناموفق بود.", upToDate: "Varyn به‌روز است.", updateNow: "به‌روزرسانی و راه‌اندازی دوباره", downloading: "در حال دریافت…", updateAvailable: "نسخهٔ {version} Varyn آماده است.", minimize: "کوچک‌سازی", maximize: "بزرگ‌نمایی", close: "بستن", restore: "بازگردانی",
    cleanup: "پاک‌سازی", cleanupTitle: "برای چیزهای مهم‌تر جا باز کنید.", cleanupIntro: "پیش از پاک‌سازی، فایل‌های موقت قدیمی و حافظه‌های نهانِ قابل‌بازسازی را بررسی کنید.", cleanupScan: "پیدا کردن فایل‌های قابل‌پاک‌سازی", cleanupAgain: "اسکن دوباره", cleanupFound: "پیدا شد", cleanupSafe: "قابل‌پاک‌سازی", cleanupEmpty: "فایل قدیمیِ قابل‌پاک‌سازی پیدا نشد.", cleanupSelected: "انتخاب‌شده برای پاک‌سازی", cleanupButton: "پاک‌سازی موارد انتخاب‌شده", cleanupWorking: "در حال پیدا کردن فایل‌ها…", cleanupConfirm: "برای همیشه {files} فایل قدیمی ({size}) حذف شوند؟ حافظه‌های نهان دوباره ساخته می‌شوند، اما این کار برگشت‌پذیر نیست.", cleanupDone: "{files} فایل حذف شد و {size} فضا آزاد شد.", cleanupFailed: "حذف {count} فایل ممکن نشد. برنامه‌هایی را که ممکن است از آن‌ها استفاده کنند ببندید و دوباره اسکن کنید.", cleanupFiles: "{count} فایل", cleanupAdmin: "نیازمند دسترسی مدیر", cleanupAdminHint: "ویندوز فایل‌های به‌روزرسانی را محافظت می‌کند. برای بررسی و پاک‌سازی، Varyn را با دسترسی مدیر دوباره اجرا کنید.", cleanupRestartAdmin: "اجرای دوباره با دسترسی مدیر", cleanupSafeBadge: "امن", cleanupNeedsAdmin: "نیازمند مدیر", cleanupCloseApps: "هنگام باز بودن برنامه‌ها ممکن است بعضی فایل‌ها قفل باشند.", cleanupExamples: "بزرگ‌ترین فایل‌های پیدا‌شده", cleanupNoSelection: "حداقل یک گروه را انتخاب کنید.", cleanupTemporary: "فایل‌های موقت", cleanupTemporaryHint: "فایل‌های موقت قدیمیِ باقی‌مانده از برنامه‌ها؛ فقط فایل‌های قدیمی‌تر از یک روز نمایش داده می‌شوند.", cleanupCrash: "گزارش‌های خرابی", cleanupCrashHint: "گزارش‌های تشخیصی قدیمی؛ پس از ۱۴ روز پیشنهاد می‌شوند.", cleanupAppCache: "حافظهٔ نهان برنامه‌ها", cleanupAppCacheHint: "حافظهٔ نهان Discord، VS Code و Slack که در صورت نیاز دوباره ساخته می‌شود.", cleanupBrowserCache: "حافظهٔ نهان مرورگر", cleanupBrowserCacheHint: "نسخه‌های ذخیره‌شدهٔ صفحه‌های وب؛ کوکی و اطلاعات ورود حذف نمی‌شوند.", cleanupShader: "حافظهٔ نهان گرافیک", cleanupShaderHint: "داده‌های گرافیکی ازپیش‌ساخته؛ بازی‌ها آن را دوباره می‌سازند و ممکن است بار اول کندتر اجرا شوند.", cleanupUpdate: "باقی‌مانده‌های به‌روزرسانی ویندوز", cleanupBack: "بازگشت", cleanupSpaceMap: "نقشهٔ فضا", cleanupAppNote: "اگر فایل‌های حافظهٔ نهان قفل‌اند، ابتدا برنامه را ببندید.", cleanupDesktopOnly: "برای اسکن فایل‌های محلی، نسخهٔ دسکتاپ Varyn را اجرا کنید.", cleanupScanFailed: "اسکن مسیرهای پاک‌سازی ممکن نشد. دسترسی پوشه‌ها را بررسی و دوباره تلاش کنید.", cleanupAdminRestartFailed: "اجرای دوبارهٔ Varyn با دسترسی مدیر ممکن نشد.",
    cleanupLockedHint: "\u0633\u06cc\u0633\u062a\u0645\u200c\u0639\u0627\u0645\u0644 \u0642\u0641\u0644 \u0628\u0648\u062f\u0646 {count} \u0641\u0627\u06cc\u0644 \u0631\u0627 \u062a\u0623\u06cc\u06cc\u062f \u06a9\u0631\u062f:",
    viewChart: "دسته‌بندی نموداری", viewList: "فهرست فایل‌ها", viewMap: "نقشهٔ درختی", categoryOverview: "فضای اشغال‌شده بر اساس دسته‌بندی", categoryOverviewHint: "یک دسته را انتخاب کنید تا فایل‌هایش را ببینید.", categoryOpenList: "نمایش فایل‌های این دسته‌بندی", categoryMapHint: "برای برجسته‌کردن دسته روی نقشه، نشانگر را روی آن ببرید."
  },
  ar: {
    tagline: "اكتشف ما الذي يملأ مساحة القرص.", scan: "فحص", choose: "اختر مجلدًا…", settings: "الإعدادات",
    home: "المجلد الرئيسي", recent: "الأخيرة", cancel: "إلغاء", disk: "القرص", junk: "ملفات المطورين غير الضرورية",
    duplicates: "الملفات المكررة", name: "الاسم", size: "الحجم", newScan: "فحص جديد", stay: "البقاء على القرص نفسه",
    stayHelp: "لا تفحص الأقراص الأخرى أو مشاركات الشبكة داخل هذا المجلد.", ignore: "تجاهل الملفات المكررة الأصغر من",
    never: "لا تفحص أبدًا", add: "إضافة مجلد…", save: "حفظ", free: "متاح من", files: "ملفات", start: "جارٍ البدء…",
    stop: "إيقاف", noJunk: "لا توجد ملفات مطورين غير ضرورية",
    noJunkHint: "لا مجلدات node_modules ولا ملفات بناء ولا ذاكرة مؤقتة؛ كل شيء مرتب!",
    lookingJunk: "جارٍ البحث عن الملفات غير الضرورية…", comparing: "جارٍ مقارنة الملفات. قد تستغرق قراءتها دقيقة…",
    noDuplicates: "لا توجد ملفات مكررة", unique: "كل ملف هنا فريد.", wasted: "مساحة يمكن استعادتها",
    show: "إظهار", selected: "محدد في", folders: "مجلدات", file: "ملف", developerJunk: "ملفات المطورين غير الضرورية",
    junkHint: "مجلدات تنشئها أدوات البرمجة ويمكن إنشاؤها مجددًا: الحزم المثبتة وملفات البناء والتنزيل المؤقتة. حذفها آمن، لكن البناء التالي سيستغرق وقتًا أطول.",
    tickAll: "تحديد الكل أو إلغاء تحديده", copiesOf: "نسخ من", folderEmpty: "هذا المجلد فارغ.",
    openFolder: "فتح المجلد", open: "فتح", showIn: "إظهار في", scannedIn: "مدة الفحص",
    unreadable: "لم يُسمح لـ Varyn بفتح هذا المجلد",
    duplicateLead: "هذه الملفات متطابقة بايتًا ببايت. احتُفظ بنسخة واحدة وحددت النسخ الأخرى للحذف.",
    chooseFolderTitle: "اختر مجلدًا للفحص", remove: "إزالة", scanAgain: "إعادة الفحص", scanAnother: "فحص مجلد أو قرص آخر",
    scanFiles: "{count} ملف", scanErrors: "تعذر قراءة {count} عنصر", guardedFiles: "تم تخطي {count} مجلد محمي",
    fullDiskAccess: "السماح بالوصول الكامل إلى القرص", selectedCount: "تم تحديد {count}", selectedFolders: "{count} مجلد",
    selectedFiles: "{count} ملف", inFiles: "في {count} ملف", percentOfFolder: "{percent} من هذا المجلد",
    otherAppsSkipped: "تم تخطي بيانات التطبيقات الأخرى", doubleClickOpen: "انقر مرتين للفتح",
    fileCount: "{count} ملف", folderCount: "{count} مجلد",
    confirmMove: "هل تريد نقل {what} ({size}) إلى {trash}؟ يمكنك استعادته قبل إفراغها.",
    moving: "جارٍ نقل {what} إلى {trash}", progressOf: "{done} من {total}", someMoveFailed: "تعذر نقل بعض العناصر:",
    stopMoving: "جارٍ الإيقاف…", moveTo: "نقل إلى {trash}", filesUnit: "ملفات", folderUnit: "مجلدات",
    categoryFolder: "مجلدات", categoryVideo: "فيديو", categoryImage: "صور", categoryAudio: "صوت",
    categoryArchive: "أرشيفات", categoryDocument: "مستندات", categoryCode: "شفرة", categoryApp: "تطبيقات", categoryOther: "أخرى",
    search: "ابحث بالاسم…", filterType: "نوع الملف", allTypes: "كل الأنواع", minSize: "الحد الأدنى للحجم (ميغابايت)",
    sortBy: "ترتيب", sortName: "الاسم", sortSmall: "الأصغر أولًا", sortLarge: "الأكبر أولًا", clearFilters: "مسح",
    reports: "تقارير الفحص", reportHistory: "الفحوصات الأخيرة", compareScans: "مقارنة بالفحص السابق",
    exportCsv: "تصدير CSV", noReports: "لا توجد تقارير محفوظة بعد.", scannedAt: "تاريخ الفحص", totalSize: "الحجم الإجمالي",
    difference: "التغيير", larger: "أكبر", smaller: "أصغر", unchanged: "دون تغيير", added: "أُضيف", removed: "أُزيل",
    reportSameRoot: "قارن بين فحصين للمجلد أو القرص نفسه.", saveReport: "حفظ التقرير", theme: "المظهر",
    themeSystem: "إعداد النظام", themeLight: "فاتح", themeDark: "داكن", reportExported: "تم تصدير التقرير.",
    nothingScanned: "لم يتم فحص أي شيء بعد.", scanFinished: "اكتمل الفحص", wait: "يرجى الانتظار…",
    exportFailed: "تعذر تصدير التقرير: {error}", minSizePlaceholder: "أي حجم", language: "اللغة",
    version: "الإصدار {version}", authorCredit: "بواسطة Varion", githubLink: "GitHub", telegramLink: "قناة Telegram", menuApp: "Varyn", menuFile: "ملف", menuView: "عرض", menuItem: "عنصر", menuHelp: "مساعدة",
    menuScanFolder: "فحص مجلد…", menuScanHome: "فحص المجلد الرئيسي", menuScanAgain: "إعادة الفحص",
    menuStart: "الشاشة الرئيسية", menuSettings: "الإعدادات…", menuDisk: "القرص", menuJunk: "ملفات المطور غير الضرورية",
    menuDuplicates: "الملفات المكررة", menuUp: "المجلد الأعلى", menuTop: "المجلد الرئيسي", menuOpen: "فتح",
    menuReveal: "إظهار في {manager}", menuCopyPath: "نسخ المسار", menuTrash: "نقل إلى {trash}",
    menuUpdates: "التحقق من التحديثات…", menuAbout: "حول Varyn", menuGitHub: "Varyn على GitHub",
    menuTutorial: "قراءة الدليل", menuIssue: "الإبلاغ عن مشكلة…", menuHide: "إخفاء Varyn",
    menuQuit: "إنهاء Varyn", menuExit: "خروج", menuServices: "الخدمات", menuMinimize: "تصغير",
    menuMaximize: "تكبير", menuRestore: "استعادة", menuHideOthers: "إخفاء الآخرين", menuShowAll: "إظهار الكل",
    updateFailed: "تعذر التحقق من التحديثات.", upToDate: "لديك أحدث إصدار من Varyn.", updateNow: "التحديث وإعادة التشغيل", downloading: "جارٍ التنزيل…", updateAvailable: "الإصدار {version} من Varyn متاح.", minimize: "تصغير", maximize: "تكبير", close: "إغلاق", restore: "استعادة",
    cleanup: "التنظيف", cleanupTitle: "أفسح مساحة لما يهمك.", cleanupIntro: "راجع الملفات المؤقتة القديمة وذاكرات التخزين القابلة لإعادة الإنشاء قبل التنظيف.", cleanupScan: "البحث عن ملفات قابلة للتنظيف", cleanupAgain: "إعادة الفحص", cleanupFound: "تم العثور على", cleanupSafe: "آمن للتنظيف", cleanupEmpty: "لم يتم العثور على ملفات قديمة قابلة للتنظيف.", cleanupSelected: "محدد للتنظيف", cleanupButton: "تنظيف المحدد", cleanupWorking: "جارٍ البحث عن الملفات…", cleanupConfirm: "هل تريد حذف {files} ملفًا قديمًا ({size}) نهائيًا؟ يمكن إعادة إنشاء ذاكرات التخزين، لكن لا يمكن التراجع عن هذا الإجراء.", cleanupDone: "تمت إزالة {files} ملفًا وتحرير {size}.", cleanupFailed: "تعذرت إزالة {count} ملفًا. أغلق التطبيقات التي قد تستخدمها ثم أعد الفحص.", cleanupFiles: "{count} ملفات", cleanupAdmin: "يتطلب صلاحيات المسؤول", cleanupAdminHint: "يحمي Windows ملفات التحديث. أعد تشغيل Varyn كمسؤول لفحصها وتنظيفها.", cleanupRestartAdmin: "إعادة التشغيل كمسؤول", cleanupSafeBadge: "آمن", cleanupNeedsAdmin: "يتطلب مسؤولًا", cleanupCloseApps: "قد تكون بعض الملفات مقفلة أثناء تشغيل التطبيقات.", cleanupExamples: "أكبر الملفات التي عُثر عليها", cleanupNoSelection: "حدد مجموعة واحدة على الأقل.", cleanupTemporary: "الملفات المؤقتة", cleanupTemporaryHint: "ملفات مؤقتة قديمة تركتها التطبيقات. نعرض الملفات الأقدم من يوم واحد فقط.", cleanupCrash: "تقارير الأعطال", cleanupCrashHint: "تقارير تشخيصية قديمة؛ لا تُعرض إلا بعد ١٤ يومًا.", cleanupAppCache: "ذاكرات التطبيقات", cleanupAppCacheHint: "ذاكرات Discord وVS Code وSlack، ويمكن للتطبيقات إعادة إنشائها عند الحاجة.", cleanupBrowserCache: "ذاكرة المتصفح", cleanupBrowserCacheHint: "نسخ محفوظة من صفحات الويب؛ لا نحذف ملفات تعريف الارتباط أو بيانات تسجيل الدخول.", cleanupShader: "ذاكرة الرسوميات", cleanupShaderHint: "بيانات رسوميات مسبقة البناء؛ قد تعيد الألعاب إنشاءها وتعمل ببطء عند التشغيل الأول.", cleanupUpdate: "بقايا تحديثات Windows", cleanupBack: "رجوع", cleanupSpaceMap: "خريطة المساحة", cleanupAppNote: "أغلق التطبيق أولًا إذا كانت ملفات ذاكرته مقفلة.", cleanupDesktopOnly: "شغّل تطبيق Varyn لسطح المكتب لفحص الملفات المحلية.", cleanupScanFailed: "تعذر فحص مواقع التنظيف. تحقق من صلاحيات المجلدات وحاول مجددًا.", cleanupAdminRestartFailed: "تعذرت إعادة تشغيل Varyn بصلاحيات المسؤول.",
    cleanupLockedHint: "\u0623\u0643\u062f \u0646\u0638\u0627\u0645 \u0627\u0644\u062a\u0634\u063a\u064a\u0644 \u0623\u0646 {count} \u0645\u0644\u0641\u0627\u062a \u0645\u0642\u0641\u0644\u0629:",
    viewChart: "الفئات بالرسم البياني", viewList: "قائمة الملفات", viewMap: "الخريطة الشجرية", categoryOverview: "المساحة حسب الفئة", categoryOverviewHint: "اختر فئة لعرض ملفاتها.", categoryOpenList: "عرض الملفات في هذه الفئة", categoryMapHint: "أشر إلى فئة لإبرازها على الخريطة الشجرية."
  }
} as const;

export type Word = keyof typeof words.en;
let language: Language = (localStorage.getItem("varyn-language") as Language) || "fa";
if (!(language in words)) language = "fa";
const locales: Record<Language, string> = { en: "en-US", fa: "fa-IR", ar: "ar" };

export function currentLanguage(): Language { return language; }
export function localeCode(): string { return locales[language]; }
export function t(key: Word, vars: Record<string, string | number> = {}): string {
  let value: string = words[language][key];
  for (const [name, raw] of Object.entries(vars)) {
    const replacement = typeof raw === "number" ? new Intl.NumberFormat(localeCode()).format(raw) : raw;
    value = value.replaceAll("{"+name+"}", replacement);
  }
  return value;
}
export function setLanguage(next: Language) {
  language = next;
  localStorage.setItem("varyn-language", next);
  document.documentElement.lang = next;
  document.documentElement.dir = next === "en" ? "ltr" : "rtl";
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n as Word;
    el.textContent = t(key);
  });
  document.querySelectorAll<HTMLInputElement>("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder as Word);
  });
  document.querySelectorAll<HTMLElement>("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle as Word);
  });
  document.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria as Word));
  });
  document.dispatchEvent(new CustomEvent("varyn-language-change"));
}
export function initLanguage() {
  const selector = document.querySelector<HTMLSelectElement>("#language");
  if (!selector) return;
  selector.value = language;
  selector.onchange = () => setLanguage(selector.value as Language);
  setLanguage(language);
}
