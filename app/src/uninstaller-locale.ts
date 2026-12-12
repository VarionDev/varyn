import { currentLanguage } from "./locale";

type Key =
  | "apps" | "appsTitle" | "appsIntro" | "appsRefresh" | "appsSearch" | "appsLoading" | "appsEmpty"
  | "appsSearchEmpty" | "appsBy" | "appsSource" | "appsUninstall" | "appsCannotUninstall"
  | "appsConfirmUninstall" | "appsUninstalled" | "appsAlreadyUninstalled" | "appsUninstallFailed" | "appsScanLeftovers"
  | "appsLeftoversTitle" | "appsLeftoversIntro" | "appsLeftoversEmpty" | "appsRemoveSelected"
  | "appsConfirmLeftovers" | "appsRemovedLeftovers" | "appsLeftoversFailed" | "appsSelectLeftovers" | "appsScanDone" | "cancel"
  | "appsLinuxHint" | "appsBack" | "appsCount" | "appsSelectedCount" | "appsRescan" | "appsCleanupDone";

const text: Record<"en" | "fa" | "ar", Record<Key, string>> = {
  en: {
    apps: "Apps", appsTitle: "Installed apps", appsIntro: "Run each app’s own uninstaller, then review its leftover data.",
    appsRefresh: "Refresh list", appsSearch: "Search apps…", appsLoading: "Looking for installed apps…",
    appsEmpty: "No supported installed apps were found.", appsSearchEmpty: "No apps match this search.",
    appsBy: "by {publisher}", appsSource: "Installed through {source}", appsUninstall: "Uninstall", appsAlreadyUninstalled: "Uninstaller finished",
    appsCannotUninstall: "No uninstaller is registered", appsConfirmUninstall: "Start the system uninstaller for {name}? Review its prompts before confirming removal.",
    appsUninstalled: "The system uninstaller closed. Check that the app was removed, then review its leftover data.",
    appsUninstallFailed: "The uninstaller could not be completed: {error}", appsScanLeftovers: "Find leftovers",
    appsLeftoversTitle: "Possible leftovers for {name}", appsLeftoversIntro: "Review every path. Selected items will be moved to the Recycle Bin.",
    appsLeftoversEmpty: "No matching app data was found in the scanned locations.", appsRemoveSelected: "Move selected to Recycle Bin",
    appsConfirmLeftovers: "Move {count} selected items ({size}) to the Recycle Bin?",
    appsRemovedLeftovers: "Moved {count} items ({size}) to the Recycle Bin.",
    appsLeftoversFailed: "{count} items could not be moved. Rescan and review the remaining paths.",
    appsSelectLeftovers: "Select at least one leftover path.",
    appsScanDone: "Found {count} possible paths. Review them before cleaning.", cancel: "Cancel",
    appsLinuxHint: "Linux support currently lists Flatpak apps. Use your distribution’s app manager for other package formats.",
    appsBack: "Back to apps", appsCount: "{count} apps", appsSelectedCount: "{count} selected",
    appsRescan: "Scan leftovers again",
    appsCleanupDone: "Removed {files} files ({size}) to the Recycle Bin; backed up and removed {registry} app registry keys. Failures: {failed}.",
  },
  fa: {
    apps: "برنامه‌ها", appsTitle: "برنامه‌های نصب‌شده", appsIntro: "حذف‌کنندهٔ خود برنامه را اجرا کنید و سپس داده‌های باقی‌مانده را بررسی کنید.",
    appsRefresh: "به‌روزرسانی فهرست", appsSearch: "جست‌وجوی برنامه‌ها…", appsLoading: "در حال پیدا کردن برنامه‌های نصب‌شده…",
    appsEmpty: "برنامهٔ پشتیبانی‌شده‌ای پیدا نشد.", appsSearchEmpty: "برنامه‌ای با این جست‌وجو پیدا نشد.",
    appsBy: "سازنده: {publisher}", appsSource: "روش نصب: {source}", appsUninstall: "حذف برنامه", appsAlreadyUninstalled: "حذف‌کننده اجرا شد",
    appsCannotUninstall: "حذف‌کننده‌ای برای این برنامه ثبت نشده است", appsConfirmUninstall: "حذف‌کنندهٔ سیستم برای «{name}» اجرا شود؟ پیام‌های آن را پیش از تأیید حذف بررسی کنید.",
    appsUninstalled: "حذف‌کنندهٔ سیستم بسته شد. بررسی کنید برنامه حذف شده باشد، سپس داده‌های باقی‌مانده را مرور کنید.",
    appsUninstallFailed: "حذف‌کننده اجرا نشد یا با خطا پایان یافت: {error}", appsScanLeftovers: "پیدا کردن باقی‌مانده‌ها",
    appsLeftoversTitle: "باقی‌مانده‌های احتمالیِ {name}", appsLeftoversIntro: "مسیرها را بررسی کنید. موارد انتخاب‌شده به سطل بازیافت منتقل می‌شوند.",
    appsLeftoversEmpty: "دادهٔ هم‌نامی در مسیرهای بررسی‌شده پیدا نشد.", appsRemoveSelected: "انتقال انتخاب‌شده‌ها به سطل بازیافت",
    appsConfirmLeftovers: "{count} مورد انتخاب‌شده ({size}) به سطل بازیافت منتقل شود؟",
    appsRemovedLeftovers: "{count} مورد ({size}) به سطل بازیافت منتقل شد.",
    appsLeftoversFailed: "انتقال {count} مورد ممکن نشد. دوباره اسکن کنید و مسیرهای باقی‌مانده را بررسی کنید.",
    appsSelectLeftovers: "حداقل یک مسیر باقی‌مانده را انتخاب کنید.",
    appsScanDone: "{count} مسیر احتمالی پیدا شد. پیش از پاک‌سازی آن‌ها را بررسی کنید.", cancel: "لغو",
    appsLinuxHint: "در لینوکس فعلاً برنامه‌های Flatpak فهرست می‌شوند. برای قالب‌های دیگر از نرم‌افزار مدیریت برنامهٔ توزیع خود استفاده کنید.",
    appsBack: "بازگشت به برنامه‌ها", appsCount: "{count} برنامه", appsSelectedCount: "{count} مورد انتخاب‌شده",
    appsRescan: "اسکن دوبارهٔ باقی‌مانده‌ها",
    appsCleanupDone: "{files} فایل ({size}) به سطل بازیافت منتقل شد؛ از {registry} کلید رجیستری نسخهٔ پشتیبان گرفته و سپس حذف شد. ناموفق: {failed}.",
  },
  ar: {
    apps: "التطبيقات", appsTitle: "التطبيقات المثبتة", appsIntro: "شغّل أداة إزالة التطبيق الأصلية، ثم راجع البيانات المتبقية.",
    appsRefresh: "تحديث القائمة", appsSearch: "ابحث عن التطبيقات…", appsLoading: "جارٍ البحث عن التطبيقات المثبتة…",
    appsEmpty: "لم يتم العثور على تطبيقات مدعومة.", appsSearchEmpty: "لا توجد تطبيقات تطابق البحث.",
    appsBy: "الناشر: {publisher}", appsSource: "طريقة التثبيت: {source}", appsUninstall: "إزالة التطبيق", appsAlreadyUninstalled: "اكتملت أداة الإزالة",
    appsCannotUninstall: "لا توجد أداة إزالة مسجلة لهذا التطبيق", appsConfirmUninstall: "هل تريد تشغيل أداة النظام لإزالة {name}؟ راجع رسائلها قبل تأكيد الإزالة.",
    appsUninstalled: "أُغلقت أداة النظام. تحقق من إزالة التطبيق، ثم راجع البيانات المتبقية.",
    appsUninstallFailed: "تعذر إكمال أداة الإزالة: {error}", appsScanLeftovers: "البحث عن الملفات المتبقية",
    appsLeftoversTitle: "ملفات متبقية محتملة لـ {name}", appsLeftoversIntro: "راجع كل مسار. ستُنقل العناصر المحددة إلى سلة المحذوفات.",
    appsLeftoversEmpty: "لم يتم العثور على بيانات مطابقة في المواقع التي تم فحصها.", appsRemoveSelected: "نقل المحدد إلى سلة المحذوفات",
    appsConfirmLeftovers: "هل تريد نقل {count} عنصرًا محددًا ({size}) إلى سلة المحذوفات؟",
    appsRemovedLeftovers: "تم نقل {count} عنصرًا ({size}) إلى سلة المحذوفات.",
    appsLeftoversFailed: "تعذر نقل {count} عنصرًا. أعد الفحص وراجع المسارات المتبقية.",
    appsSelectLeftovers: "حدد مسارًا متبقيًا واحدًا على الأقل.",
    appsScanDone: "تم العثور على {count} مسارًا محتملًا. راجعها قبل التنظيف.", cancel: "إلغاء",
    appsLinuxHint: "يعرض دعم Linux حاليًا تطبيقات Flatpak. استخدم مدير التطبيقات في توزيعتك للتنسيقات الأخرى.",
    appsBack: "العودة إلى التطبيقات", appsCount: "{count} تطبيقات", appsSelectedCount: "{count} محدد",
    appsRescan: "إعادة فحص الملفات المتبقية",
    appsCleanupDone: "تم نقل {files} ملفًا ({size}) إلى سلة المحذوفات؛ نُسخت احتياطيًا ثم أُزيلت {registry} مفاتيح تسجيل خاصة بالتطبيق. الإخفاقات: {failed}.",
  },
};

export function appText(key: Key, vars: Record<string, string | number> = {}): string {
  return Object.entries(vars).reduce((value, [name, replacement]) => value.replaceAll(`{${name}}`, String(replacement)), text[currentLanguage()][key]);
}
