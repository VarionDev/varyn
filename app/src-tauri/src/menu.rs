//! The menu bar. On macOS it sits at the top of the screen, and on Windows
//! and Linux at the top of the window. Clicking an item sends its id to the
//! web page as a `menu` event, and the page decides what to do.

use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Wry};
use std::sync::Mutex;
use tauri_plugin_opener::OpenerExt;

const REPO: &str = "https://github.com/VarionDev";

/// The items that only make sense some of the time, kept so we can grey
/// them out. Tauri can't look items up inside submenus, so we hold on to
/// them ourselves.
pub struct MenuState {
    /// Need a finished scan.
    scanned: Mutex<Vec<MenuItem<Wry>>>,
    /// Need something picked in the list or the treemap.
    picked: Mutex<Vec<MenuItem<Wry>>>,
}

impl MenuState {
    pub fn update(&self, scanned: bool, picked: bool) {
        for item in self.scanned.lock().unwrap().iter() {
            item.set_enabled(scanned).ok();
        }
        for item in self.picked.lock().unwrap().iter() {
            item.set_enabled(picked).ok();
        }
    }
    pub fn replace(&self, other: MenuState) {
        *self.scanned.lock().unwrap() = other.scanned.into_inner().unwrap();
        *self.picked.lock().unwrap() = other.picked.into_inner().unwrap();
    }
}

fn tr(language: &str, en: &'static str, fa: &'static str, ar: &'static str) -> &'static str {
    match language { "fa" => fa, "ar" => ar, _ => en }
}

/// What the file manager is called here, for "Show in Finder".
fn file_manager() -> &'static str {
    if cfg!(target_os = "macos") {
        "Finder"
    } else if cfg!(windows) {
        "Explorer"
    } else {
        "Files"
    }
}

pub fn build(app: &AppHandle, language: &str) -> tauri::Result<(Menu<Wry>, MenuState)> {
    // A small helper, so each item is one line below. `None` means no
    // keyboard shortcut. "CmdOrCtrl" is ⌘ on a Mac and Ctrl elsewhere.
    let item = |id: &str, text: &str, enabled: bool, keys: Option<&str>| {
        MenuItem::with_id(app, id, text, enabled, keys)
    };
    let mac = cfg!(target_os = "macos");

    let about = PredefinedMenuItem::about(
        app,
        Some(tr(language, "About Varyn", "دربارهٔ Varyn", "حول Varyn")),
        Some(AboutMetadata {
            name: Some("Varyn".into()),
            version: Some(app.package_info().version.to_string()),
            authors: None,
            comments: Some("See what's filling your disk.".into()),
            copyright: Some("Copyright 2026 Varion".into()),
            license: Some("Apache-2.0".into()),
            website: Some(REPO.into()),
            website_label: Some("github.com/VarionDev".into()),
            ..Default::default()
        }),
    )?;
    let updates = item("check-updates", tr(language, "Check for Updates…", "بررسی به‌روزرسانی…", "التحقق من التحديثات…"), true, None)?;
    let settings = item("settings", tr(language, "Settings…", "تنظیمات…", "الإعدادات…"), true, Some("CmdOrCtrl+,"))?;

    let rescan = item("rescan", tr(language, "Scan Again", "اسکن دوباره", "إعادة الفحص"), false, Some("CmdOrCtrl+R"))?;
    let mut file = SubmenuBuilder::new(app, tr(language, "File", "پرونده", "ملف"))
        .item(&item(
            "scan-folder",
            tr(language, "Scan Folder…", "اسکن پوشه…", "فحص مجلد…"),
            true,
            Some("CmdOrCtrl+O"),
        )?)
        .item(&item(
            "scan-home",
            tr(language, "Scan Home Folder", "اسکن پوشهٔ خانه", "فحص المجلد الرئيسي"),
            true,
            Some("CmdOrCtrl+Shift+H"),
        )?)
        .item(&rescan)
        .separator()
        .item(&item(
            "start",
            tr(language, "Start Screen", "صفحهٔ آغاز", "الشاشة الرئيسية"),
            true,
            Some("CmdOrCtrl+Shift+N"),
        )?)
        .separator()
        .close_window_with_text(tr(language, "Close Window", "بستن پنجره", "إغلاق النافذة"));
    if !mac {
        file = file
            .separator()
            .item(&settings)
            .separator()
            .quit_with_text(tr(language, "Exit", "خروج", "خروج"));
    }

    let view_disk = item("view-disk", tr(language,"Disk","دیسک","القرص"), false, Some("CmdOrCtrl+1"))?;
    let view_junk = item("view-junk", tr(language,"Developer Junk","فایل‌های اضافی توسعه‌دهندگان","ملفات المطور غير الضرورية"), false, Some("CmdOrCtrl+2"))?;
    let view_dupes = item("view-dupes", tr(language,"Duplicates","فایل‌های تکراری","الملفات المكررة"), false, Some("CmdOrCtrl+3"))?;
    let go_up = item("go-up", tr(language,"Enclosing Folder","پوشهٔ بالاتر","المجلد الأعلى"), false, Some("CmdOrCtrl+Up"))?;
    let go_top = item("go-top", tr(language,"Top Folder","پوشهٔ اصلی","المجلد الرئيسي"), false, Some("CmdOrCtrl+Shift+Up"))?;
    let view = SubmenuBuilder::new(app, tr(language, "View", "نمایش", "عرض"))
        .item(&view_disk)
        .item(&view_junk)
        .item(&view_dupes)
        .separator()
        .item(&go_up)
        .item(&go_top)
        .build()?;

    let open = item("open", tr(language,"Open","باز کردن","فتح"), false, Some("CmdOrCtrl+Down"))?;
    let reveal = item(
        "reveal",
        &format!("{} {}", tr(language,"Show in","نمایش در","إظهار في"), file_manager()),
        false,
        Some("CmdOrCtrl+Alt+R"),
    )?;
    let copy_path = item("copy-path", tr(language,"Copy Path","کپی مسیر","نسخ المسار"), false, Some("CmdOrCtrl+Alt+C"))?;
    let trash = item(
        "trash",
        if cfg!(windows) {
            tr(language,"Move to Recycle Bin","انتقال به سطل بازیافت","نقل إلى سلة المحذوفات")
        } else {
            tr(language,"Move to Trash","انتقال به زباله‌دان","نقل إلى المهملات")
        },
        false,
        Some("CmdOrCtrl+Backspace"),
    )?;
    let item_menu = SubmenuBuilder::new(app, tr(language, "Item", "مورد", "عنصر"))
        .item(&open)
        .item(&reveal)
        .item(&copy_path)
        .separator()
        .item(&trash)
        .build()?;

    let mut help = SubmenuBuilder::new(app, tr(language, "Help", "راهنما", "مساعدة"))
        .item(&item("help-repo", tr(language,"Varyn on GitHub","Varyn در گیت‌هاب","Varyn على GitHub"), true, None)?)
        .item(&item("help-tutorial", tr(language,"Read the Tutorial","خواندن راهنما","قراءة الدليل"), true, None)?)
        .item(&item("help-issue", tr(language,"Report a Problem…","گزارش مشکل…","الإبلاغ عن مشكلة…"), true, None)?);
    if !mac {
        help = help.separator().item(&updates).item(&about);
    }

    let mut menus: Vec<Submenu<Wry>> = Vec::new();
    if mac {
        // On a Mac the first menu is always named after the app.
        menus.push(
            SubmenuBuilder::new(app, "Varyn")
                .item(&about)
                .item(&updates)
                .separator()
                .item(&settings)
                .separator()
                .services_with_text(tr(language, "Services", "سرویس‌ها", "الخدمات"))
                .separator()
                .hide_with_text(tr(language, "Hide Varyn", "پنهان کردن Varyn", "إخفاء Varyn"))
                .hide_others_with_text(tr(language, "Hide Others", "پنهان کردن بقیه", "إخفاء الآخرين"))
                .show_all_with_text(tr(language, "Show All", "نمایش همه", "إظهار الكل"))
                .separator()
                .quit_with_text(tr(language, "Quit Varyn", "خروج از Varyn", "إنهاء Varyn"))
                .build()?,
        );
    }
    menus.extend([file.build()?, view, item_menu]);
    if mac {
        menus.push(
            SubmenuBuilder::new(app, tr(language, "Window", "پنجره", "نافذة"))
                .minimize_with_text(tr(language, "Minimize", "کوچک‌سازی", "تصغير"))
                .maximize_with_text(tr(language, "Maximize", "بزرگ‌نمایی", "تكبير"))
                .build()?,
        );
    }
    menus.push(help.build()?);

    let menu = Menu::new(app)?;
    for submenu in &menus {
        menu.append(submenu)?;
    }
    let state = MenuState {
        scanned: Mutex::new(vec![rescan, view_disk, view_junk, view_dupes, go_up, go_top]),
        picked: Mutex::new(vec![open, reveal, copy_path, trash]),
    };
    Ok((menu, state))
}

/// Runs when any menu item is clicked. Links open in the browser here;
/// everything else is the web page's job.
pub fn clicked(app: &AppHandle, id: &str) {
    let link = match id {
        "help-repo" => Some(REPO.to_string()),
        "help-tutorial" => Some(format!("{REPO}#the-chapters")),
        "help-issue" => Some(format!("{REPO}/issues/new")),
        _ => None,
    };
    match link {
        Some(url) => {
            app.opener().open_url(url, None::<&str>).ok();
        }
        None => {
            app.emit("menu", id).ok();
        }
    }
}
