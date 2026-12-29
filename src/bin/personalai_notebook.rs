#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
//! PersonalAI · Personal AI Memory notebook
//! An on-demand native Windows window. No WebView, no Electron, no network, no tray:
//! only Win32 + the same Rust Vault core as the MCP server.
//!
//! Closing the window destroys it, drops the Vault (zeroizing its master key) and exits,
//! which clears the plaintext in-memory index. The owner asks an AI to call the
//! `open_notebook` MCP tool, or launches this executable directly, to bring it up.
//! Owner approvals happen only here or in the owner CLI; never through MCP.

#[cfg(windows)]
mod win {
    #![allow(unsafe_op_in_unsafe_fn)]
    use personalai::core::{MemoryRecord, ProposalStored, Vault};
    use personalai::crypto::{self, MasterKey};
    use personalai::dpapi;
    use std::ffi::c_void;
    use std::fs::{self, OpenOptions};
    use std::io::Write;
    use std::mem::{size_of, zeroed};
    use std::path::{Path, PathBuf};
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicPtr, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    use windows_sys::Win32::Foundation::{
        GetLastError, COLORREF, ERROR_ALREADY_EXISTS, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM,
    };
    use windows_sys::Win32::Graphics::Gdi::{
        BeginPaint, BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, CreateFontW, CreatePen,
        CreateRoundRectRgn, CreateSolidBrush, DeleteDC, DeleteObject, DrawTextW, Ellipse, EndPaint,
        InvalidateRect, LineTo, MoveToEx, RestoreDC, RoundRect, SaveDC, ScreenToClient, SelectObject,
        SetBkColor, SetBkMode, SetTextColor, SetWindowRgn, UpdateWindow, CLEARTYPE_QUALITY, DEFAULT_CHARSET,
        DT_CALCRECT, DT_CENTER, DT_EDITCONTROL, DT_END_ELLIPSIS, DT_LEFT, DT_NOPREFIX, DT_RIGHT,
        DT_SINGLELINE, DT_VCENTER, DT_WORDBREAK, FW_BOLD, FW_NORMAL, FW_SEMIBOLD, HDC, HFONT,
        HGDIOBJ, PAINTSTRUCT, PS_SOLID, SRCCOPY, TRANSPARENT,
    };
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::System::SystemInformation::GetTickCount64;
    use windows_sys::Win32::System::Threading::CreateMutexW;
    use windows_sys::Win32::UI::HiDpi::{
        GetDpiForSystem, GetDpiForWindow, SetProcessDpiAwarenessContext,
        DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2,
    };
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyIcon, DestroyWindow, DispatchMessageW, DrawIconEx,
        FindWindowW, GetClientRect, GetMessageW, GetSystemMetrics, HICON, LoadCursorW, LoadIconW,
        LoadImageW, MessageBoxW, PostQuitMessage, RegisterClassExW, SendMessageW,
        SetForegroundWindow, SetTimer, ShowWindow, SystemParametersInfoW, TranslateMessage,
        CS_DROPSHADOW, CS_HREDRAW, CS_VREDRAW, DI_NORMAL, HTCAPTION, HTCLIENT, IDC_ARROW,
        IDI_APPLICATION, IMAGE_ICON, LR_LOADFROMFILE, MB_DEFBUTTON2, MB_ICONERROR,
        MB_ICONWARNING, MB_OK, MB_SETFOREGROUND, MB_TOPMOST, MB_YESNO, IDYES, SM_CXSMICON,
        SM_CYSMICON, SPI_GETWORKAREA, SW_HIDE, SW_RESTORE, SW_SHOW, SW_SHOWNORMAL, WM_CLOSE, WM_DESTROY,
        WM_ERASEBKGND, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_PAINT, WM_SETICON, WM_TIMER, WNDCLASSEXW,
        WS_CHILD, WS_POPUP, ES_AUTOHSCROLL, ES_LEFT,
    };

    const APP_TITLE: &str = "PersonalAI 小本本 · 本地加密记忆";
    const WINDOW_CLASS: &str = "PersonalAINotebookWindow";
    const TIMER_POLL: usize = 1;
    const MUTEX_NAME: &str = "Local\\PersonalAI.Notebook.M1b";
    const SEARCH_EDIT_ID: usize = 0x4A01;
    const WM_COMMAND_MSG: u32 = 0x0111;
    const WM_CTLCOLOREDIT_MSG: u32 = 0x0133;
    const EN_CHANGE_NOTIFY: usize = 0x0300;
    const EM_SETCUEBANNER_MSG: u32 = 0x1501;
    const EDIT_GETTEXT_MSG: u32 = 0x000D;
    const EDIT_GETTEXTLENGTH_MSG: u32 = 0x000E;
    const EDIT_SETTEXT_MSG: u32 = 0x000C;
    const EDIT_SETFONT_MSG: u32 = 0x0030;

    static APP: AtomicPtr<AppState> = AtomicPtr::new(null_mut());

    fn log_line(msg: &str) {
        if let Ok(path) = std::env::var("PAI_NOTEBOOK_LOG") {
            if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(path) {
                let _ = writeln!(f, "{} {}", now_secs(), msg);
            }
        }
    }

    fn now_secs() -> u64 {
        SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
    }
    fn now_ms() -> u64 {
        unsafe { GetTickCount64() }
    }

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }
    fn rgb(hex: u32) -> COLORREF {
        let r = (hex >> 16) & 0xff;
        let g = (hex >> 8) & 0xff;
        let b = hex & 0xff;
        r | (g << 8) | (b << 16)
    }
    fn c(hex: u32) -> u32 {
        rgb(hex)
    }

    // ───────────────────────── data model ─────────────────────────

    #[derive(Clone, Copy, Debug, PartialEq, Eq)]
    enum Tab {
        Review,
        About,
        Work,
        Projects,
        Recent,
        Other,
    }

    impl Tab {
        fn is_notebook(self) -> bool {
            self != Tab::Review
        }

        fn category(self) -> &'static str {
            match self {
                Tab::About => "about_owner",
                Tab::Work => "work_experience",
                Tab::Projects => "project_decision",
                Tab::Recent => "recent_happenings",
                Tab::Other => "uncategorized",
                Tab::Review => "",
            }
        }

        fn from_category(cat: &str) -> Self {
            match cat {
                "about_owner" => Tab::About,
                "work_experience" => Tab::Work,
                "project_decision" => Tab::Projects,
                "recent_happenings" => Tab::Recent,
                _ => Tab::Other,
            }
        }

        fn label(self) -> &'static str {
            match self {
                Tab::Review => "待你确认",
                Tab::About => "关于主人",
                Tab::Work => "工作经验",
                Tab::Projects => "项目与决策",
                Tab::Recent => "最近发生",
                Tab::Other => "未分类",
            }
        }

        fn accent(self) -> u32 {
            match self {
                Tab::Review => 0x2563EB,
                Tab::About => 0x0D9488,
                Tab::Work => 0xD97706,
                Tab::Projects => 0x7C3AED,
                Tab::Recent => 0xDB2777,
                Tab::Other => 0x475569,
            }
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq)]
    enum HitKey {
        Approve(String),
        Reject(String),
        Tab(Tab),
        Record(String),
        ClearSearch,
        Close,
        Export,
        OpenFolder,
    }

    #[derive(Clone, Debug, PartialEq, Eq)]
    enum HoverKey {
        Approve(usize),
        Reject(usize),
        Tab(Tab),
        Record(String),
        Close,
        Export,
        OpenFolder,
    }

    struct Button {
        rect: RECT,
        key: HitKey,
    }

    struct CardView {
        id: String,
        p: ProposalStored,
        old: Option<MemoryRecord>,
    }

    struct Notice {
        text: String,
        error: bool,
        until: u64,
    }

    struct AppState {
        hwnd: HWND,
        vault: Vault,
        dir: PathBuf,
        scale: f32,
        icon_big: HICON,
        icon_normal: HICON,
        icon_big_px: i32,
        cards: Vec<CardView>,
        records: Vec<MemoryRecord>,
        integrity_ok: bool,
        epoch: String,
        active_tab: Tab,
        selected_id: Option<String>,
        scroll: i32,
        max_scroll: i32,
        list_scroll: i32,
        list_max_scroll: i32,
        detail_scroll: i32,
        detail_max_scroll: i32,
        list_rect: RECT,
        detail_rect: RECT,
        viewport_top: i32,
        viewport_bottom: i32,
        search_edit: HWND,
        search_font: HFONT,
        search_bg: windows_sys::Win32::Graphics::Gdi::HBRUSH,
        search_text: String,
        search_rect: RECT,
        buttons: Vec<Button>,
        hover: Option<HoverKey>,
        notice: Option<Notice>,
        close_rect: RECT,
        track_leave: bool,
    }

    fn search_terms(query: &str) -> Vec<String> {
        query.split_whitespace().map(|term| term.to_lowercase()).filter(|term| !term.is_empty()).collect()
    }

    fn matches_search(haystack: &str, terms: &[String]) -> bool {
        if terms.is_empty() {
            return true;
        }
        let lower = haystack.to_lowercase();
        terms.iter().all(|term| lower.contains(term))
    }

    fn record_matches_search(rec: &MemoryRecord, terms: &[String]) -> bool {
        if terms.is_empty() {
            return true;
        }
        let mut hay = String::new();
        hay.push_str(&rec.title);
        hay.push('\n');
        hay.push_str(&rec.body);
        hay.push('\n');
        hay.push_str(&rec.project);
        for tag in &rec.tags {
            hay.push('\n');
            hay.push('#');
            hay.push_str(tag);
        }
        matches_search(&hay, terms)
    }

    fn set_search_edit_text(edit: HWND, text: &str) {
        if edit.is_null() {
            return;
        }
        let buf = wide(text);
        unsafe {
            SendMessageW(edit, EDIT_SETTEXT_MSG, 0, buf.as_ptr() as LPARAM);
        }
    }

    fn read_search_edit_text(edit: HWND) -> String {
        if edit.is_null() {
            return String::new();
        }
        unsafe {
            let len = SendMessageW(edit, EDIT_GETTEXTLENGTH_MSG, 0, 0);
            if len <= 0 {
                return String::new();
            }
            let mut buf = vec![0u16; len as usize + 1];
            SendMessageW(edit, EDIT_GETTEXT_MSG, buf.len(), buf.as_mut_ptr() as LPARAM);
            let end = buf.iter().position(|&ch| ch == 0).unwrap_or(buf.len());
            String::from_utf16_lossy(&buf[..end])
        }
    }

    impl AppState {
        fn px(&self, v: f32) -> i32 {
            (v * self.scale).round() as i32
        }

        fn owner_agent() -> personalai::core::Agent {
            personalai::core::Agent {
                id: "owner-ui".into(),
                allowed: vec!["work".into(), "personal".into(), "private".into(), "restricted".into()],
            }
        }

        fn visible_indices(&self) -> Vec<usize> {
            if !self.active_tab.is_notebook() {
                return Vec::new();
            }
            let terms = search_terms(&self.search_text);
            self.records
                .iter()
                .enumerate()
                .filter(|(_, r)| Tab::from_category(&r.category) == self.active_tab && record_matches_search(r, &terms))
                .map(|(i, _)| i)
                .collect()
        }

        fn available_tabs(&self) -> Vec<Tab> {
            let mut tabs = vec![Tab::Review, Tab::About, Tab::Work, Tab::Projects, Tab::Recent];
            if self.records.iter().any(|r| Tab::from_category(&r.category) == Tab::Other) {
                tabs.push(Tab::Other);
            }
            tabs
        }

        fn tab_count(&self, tab: Tab) -> usize {
            if tab == Tab::Review {
                self.cards.len()
            } else {
                self.records
                    .iter()
                    .filter(|r| Tab::from_category(&r.category) == tab)
                    .count()
            }
        }

        fn sync_search_visibility(&self) {
            if self.search_edit.is_null() {
                return;
            }
            let show = self.active_tab.is_notebook() && self.tab_count(self.active_tab) > 0;
            unsafe {
                ShowWindow(self.search_edit, if show { SW_SHOW } else { SW_HIDE });
            }
        }

        fn on_search_changed(&mut self, text: String) {
            if self.search_text == text {
                return;
            }
            self.search_text = text;
            self.hover = None;
            self.list_scroll = 0;
            self.detail_scroll = 0;
            let visible = self.visible_indices();
            let still_visible = self
                .selected_id
                .as_deref()
                .is_some_and(|id| visible.iter().any(|&idx| self.records[idx].id == id));
            if !still_visible {
                self.selected_id = visible.first().map(|&idx| self.records[idx].id.clone());
            }
            unsafe {
                InvalidateRect(self.hwnd, null(), 0);
            }
        }

        fn switch_tab(&mut self, tab: Tab) {
            if self.active_tab == tab {
                return;
            }
            self.active_tab = tab;
            self.search_text.clear();
            set_search_edit_text(self.search_edit, "");
            self.hover = None;
            self.scroll = 0;
            self.list_scroll = 0;
            self.detail_scroll = 0;
            self.selected_id = None;
            if tab.is_notebook() {
                self.selected_id = self.visible_indices().first().map(|&i| self.records[i].id.clone());
            }
            self.sync_search_visibility();
            unsafe {
                InvalidateRect(self.hwnd, null(), 0);
            }
        }

        fn select_record(&mut self, id: String) {
            if self.selected_id.as_deref() == Some(id.as_str()) {
                return;
            }
            self.selected_id = Some(id);
            self.detail_scroll = 0;
            self.hover = None;
            unsafe {
                InvalidateRect(self.hwnd, null(), 0);
            }
        }

        /// Reload the four notebooks and pending cards only when the vault epoch advances.
        /// The core refreshes its in-memory index on external commits; ui_overview() is
        /// reserved for changes, not polled every 700ms.
        fn refresh_data(&mut self) -> Result<bool, String> {
            let epoch = self.vault.state_epoch()?;
            if epoch == self.epoch {
                return Ok(false);
            }
            let overview = self.vault.ui_overview()?;
            let records_value = overview
                .get("records")
                .cloned()
                .unwrap_or_else(|| serde_json::Value::Array(Vec::new()));
            let records: Vec<MemoryRecord> = serde_json::from_value(records_value)
                .map_err(|e| format!("records parse: {e}"))?;
            let integrity_ok = overview
                .get("integrity")
                .and_then(|v| v.get("ok"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let values = self.vault.pending_proposals(None)?;
            let mut cards = Vec::new();
            for v in values {
                if v.get("status").and_then(|s| s.as_str()) != Some("pending") {
                    continue;
                }
                let Some(id) = v.get("id").and_then(|s| s.as_str()) else { continue };
                let Some(payload) = v.get("payload") else { continue };
                let p: ProposalStored = serde_json::from_value(payload.clone())
                    .map_err(|e| format!("proposal payload parse: {e}"))?;
                let old = if matches!(p.kind.as_str(), "update" | "forget") {
                    p.target_id.as_ref().and_then(|tid| self.vault.get_memory(&Self::owner_agent(), tid).ok())
                } else {
                    None
                };
                cards.push(CardView { id: id.to_string(), p, old });
            }
            self.epoch = epoch;
            self.cards = cards;
            self.records = records;
            self.integrity_ok = integrity_ok;
            if self.active_tab == Tab::Other && !self.available_tabs().contains(&Tab::Other) {
                self.active_tab = Tab::Review;
                self.selected_id = None;
                self.list_scroll = 0;
                self.detail_scroll = 0;
            }
            let selected_still_visible = self
                .selected_id
                .as_deref()
                .and_then(|id| self.records.iter().find(|r| r.id == id))
                .is_some_and(|r| Tab::from_category(&r.category) == self.active_tab);
            if self.active_tab.is_notebook() && !selected_still_visible {
                self.selected_id = self.visible_indices().first().map(|&i| self.records[i].id.clone());
                self.detail_scroll = 0;
            }
            self.buttons.clear();
            self.hover = None;
            self.scroll = self.scroll.max(0);
            self.list_scroll = self.list_scroll.max(0);
            self.detail_scroll = self.detail_scroll.max(0);
            self.sync_search_visibility();
            Ok(true)
        }

        fn set_notice(&mut self, text: impl Into<String>, error: bool) {
            self.notice = Some(Notice { text: text.into(), error, until: now_ms() + 4800 });
        }

        fn tick(&mut self) {
            let mut changed = match self.refresh_data() {
                Ok(v) => v,
                Err(e) => {
                    log_line(&format!("poll failed: {e}"));
                    false
                }
            };
            if let Some(n) = &self.notice {
                if now_ms() >= n.until {
                    self.notice = None;
                    changed = true;
                }
            }
            if changed {
                unsafe {
                    InvalidateRect(self.hwnd, null(), 0);
                }
            }
        }

        fn hit_test(&self, x: i32, y: i32) -> Option<HitKey> {
            for b in self.buttons.iter().rev() {
                if x >= b.rect.left && x < b.rect.right && y >= b.rect.top && y < b.rect.bottom {
                    // Card buttons are only recorded when fully inside the viewport.
                    return Some(b.key.clone());
                }
            }
            None
        }

        fn hover_for(&self, x: i32, y: i32) -> Option<HoverKey> {
            for b in self.buttons.iter().rev() {
                if x >= b.rect.left && x < b.rect.right && y >= b.rect.top && y < b.rect.bottom {
                    return match &b.key {
                        HitKey::Approve(id) => self.cards.iter().position(|c| &c.id == id).map(HoverKey::Approve),
                        HitKey::Reject(id) => self.cards.iter().position(|c| &c.id == id).map(HoverKey::Reject),
                        HitKey::Tab(tab) => Some(HoverKey::Tab(*tab)),
                        HitKey::Record(id) => Some(HoverKey::Record(id.clone())),
                        HitKey::Close => Some(HoverKey::Close),
                        HitKey::Export => Some(HoverKey::Export),
                        HitKey::OpenFolder => Some(HoverKey::OpenFolder),
                        HitKey::ClearSearch => None,
                    };
                }
            }
            None
        }

        fn on_mouse_move(&mut self, x: i32, y: i32) {
            let h = self.hover_for(x, y);
            if h != self.hover {
                self.hover = h;
                unsafe {
                    InvalidateRect(self.hwnd, null(), 0);
                }
            }
            if !self.track_leave {
                self.track_leave = true;
                #[repr(C)]
                struct TrackMouseEventRaw {
                    cb_size: u32,
                    flags: u32,
                    hwnd: HWND,
                    hover_ms: u32,
                }
                #[link(name = "user32")]
                unsafe extern "system" {
                    fn TrackMouseEvent(lp_event_track: *mut TrackMouseEventRaw) -> i32;
                }
                let mut t = TrackMouseEventRaw { cb_size: size_of::<TrackMouseEventRaw>() as u32, flags: 0x2, hwnd: self.hwnd, hover_ms: 0 };
                unsafe {
                    TrackMouseEvent(&mut t);
                }
            }
        }

        fn on_mouse_leave(&mut self) {
            self.track_leave = false;
            if self.hover.is_some() {
                self.hover = None;
                unsafe {
                    InvalidateRect(self.hwnd, null(), 0);
                }
            }
        }

        fn on_wheel(&mut self, screen_x: i32, screen_y: i32, wparam: WPARAM) {
            let delta = (((wparam >> 16) & 0xffff) as i16) as i32;
            let step = self.px(64.0);
            let mut pt = POINT { x: screen_x, y: screen_y };
            unsafe {
                ScreenToClient(self.hwnd, &mut pt);
            }
            let mut changed = false;
            if self.active_tab.is_notebook() {
                let in_list = pt.x >= self.list_rect.left && pt.x < self.list_rect.right && pt.y >= self.list_rect.top && pt.y < self.list_rect.bottom;
                let in_detail = pt.x >= self.detail_rect.left && pt.x < self.detail_rect.right && pt.y >= self.detail_rect.top && pt.y < self.detail_rect.bottom;
                if in_list {
                    let sc = (self.list_scroll - (delta / 120) * step).clamp(0, self.list_max_scroll.max(0));
                    changed = sc != self.list_scroll;
                    self.list_scroll = sc;
                } else if in_detail {
                    let sc = (self.detail_scroll - (delta / 120) * step).clamp(0, self.detail_max_scroll.max(0));
                    changed = sc != self.detail_scroll;
                    self.detail_scroll = sc;
                }
            } else {
                let sc = (self.scroll - (delta / 120) * step).clamp(0, self.max_scroll.max(0));
                changed = sc != self.scroll;
                self.scroll = sc;
            }
            if changed {
                unsafe {
                    InvalidateRect(self.hwnd, null(), 0);
                }
            }
        }

        fn on_click(&mut self, x: i32, y: i32) {
            let Some(key) = self.hit_test(x, y) else { return };
            let label = match &key {
                HitKey::Approve(id) => format!("approve {}", &id[..id.len().min(14)]),
                HitKey::Reject(id) => format!("reject {}", &id[..id.len().min(14)]),
                HitKey::Tab(tab) => format!("tab {}", tab.label()),
                HitKey::Record(id) => format!("record {}", &id[..id.len().min(14)]),
                HitKey::Close => "close".into(),
                HitKey::Export => "export".into(),
                HitKey::OpenFolder => "open-folder".into(),
                HitKey::ClearSearch => "clear-search".into(),
            };
            log_line(&format!("click {label}"));
            match key {
                HitKey::Close => unsafe {
                    DestroyWindow(self.hwnd);
                    return;
                },
                HitKey::Tab(tab) => self.switch_tab(tab),
                HitKey::Record(id) => self.select_record(id),
                HitKey::OpenFolder => self.open_folder(),
                HitKey::Export => self.export_plaintext(),
                HitKey::Approve(id) => self.decide(&id, true),
                HitKey::Reject(id) => self.decide(&id, false),
                HitKey::ClearSearch => {
                    set_search_edit_text(self.search_edit, "");
                    self.on_search_changed(String::new());
                }
            }
            unsafe {
                InvalidateRect(self.hwnd, null(), 0);
            }
        }

        fn open_folder(&mut self) {
            let verb = wide("open");
            let target = wide(&self.dir.to_string_lossy());
            let r = unsafe {
                ShellExecuteW(self.hwnd, verb.as_ptr(), target.as_ptr(), null(), null(), SW_SHOWNORMAL)
            };
            if (r as isize) <= 32 {
                self.set_notice("没能打开数据目录，请检查路径是否存在", true);
            } else {
                self.set_notice("已在资源管理器中打开数据目录", false);
            }
        }

        fn export_plaintext(&mut self) {
            let prompt = wide(
                "导出的是明文 Markdown。\n\n请只放到你信任的、受加密或访问控制的目录。旧导出不会跟随「遗忘」自动删除，也不会随退出而清除。\n\n继续导出到用户「文档」下的 PersonalAI-export 目录吗？",
            );
            let title = wide("PersonalAI · 导出明文副本");
            let answer = unsafe {
                MessageBoxW(
                    self.hwnd,
                    prompt.as_ptr(),
                    title.as_ptr(),
                    MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2 | MB_SETFOREGROUND,
                )
            };
            if answer != IDYES {
                return;
            }
            let root = match std::env::var("PAI_NOTEBOOK_EXPORT_ROOT") {
                Ok(p) => PathBuf::from(p),
                Err(_) => {
                    let home = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".into());
                    PathBuf::from(home).join("Documents").join("PersonalAI-export")
                }
            };
            let stamp = now_secs();
            let mut out = root.join(format!("export-{stamp}"));
            let mut n = 1;
            while out.exists() {
                out = root.join(format!("export-{stamp}-{n}"));
                n += 1;
            }
            match self.vault.export(&out) {
                Ok(count) => {
                    let short = out.to_string_lossy();
                    let shown: String = short.chars().rev().take(26).collect::<Vec<_>>().into_iter().rev().collect();
                    self.set_notice(format!("已导出 {count} 条明文（{shown}）"), false);
                    log_line(&format!("exported {count} plaintext records"));
                }
                Err(e) => {
                    self.set_notice(format!("导出没有完成：{e}"), true);
                }
            }
        }

        fn decide(&mut self, id: &str, approve: bool) {
            let (kind, title) = match self.cards.iter().find(|c| c.id == id) {
                Some(card) => (card.p.kind.clone(), card.p.title.clone()),
                None => return,
            };
            match self.vault.decide(id, approve) {
                Ok(_) => {
                    let short: String = {
                        let t = title.trim();
                        if t.is_empty() { "（无标题）".to_string() } else if t.chars().count() > 16 { t.chars().take(16).collect::<String>() + "…" } else { t.to_string() }
                    };
                    let msg = if !approve {
                        "已拒绝：这条提案没有写入记忆库，原文仍加密留在待审归档里".to_string()
                    } else {
                        match kind.as_str() {
                            "new" => format!("已记住：《{short}》，现在它是已确认记忆了"),
                            "update" => format!("已更新：《{short}》，旧版本仍留在版本历史里"),
                            "forget" => format!("已遗忘：《{short}》，库里的记录与历史版本已清除"),
                            _ => "已完成".into(),
                        }
                    };
                    self.set_notice(msg, false);
                    log_line(&format!("decided {} {}", if approve { "approve" } else { "reject" }, &id[..id.len().min(14)]));
                }
                Err(e) => {
                    self.set_notice(format!("操作没有完成：{e}"), true);
                    log_line(&format!("decide failed: {e}"));
                }
            }
            if let Err(e) = self.refresh_data() {
                log_line(&format!("refresh after decide failed: {e}"));
            }
        }
    }

    impl Drop for AppState {
        fn drop(&mut self) {
            unsafe {
                if !self.icon_big.is_null() {
                    DestroyIcon(self.icon_big);
                }
                if !self.icon_normal.is_null() {
                    DestroyIcon(self.icon_normal);
                }
                if !self.search_font.is_null() {
                    DeleteObject(self.search_font as HGDIOBJ);
                }
                if !self.search_bg.is_null() {
                    DeleteObject(self.search_bg as HGDIOBJ);
                }
            }
        }
    }

    // ───────────────────────── GDI helpers ─────────────────────────

    struct FontSet {
        brand: HFONT,
        sub: HFONT,
        status: HFONT,
        h2: HFONT,
        numeric: HFONT,
        meta: HFONT,
        meta_bold: HFONT,
        card_title: HFONT,
        body: HFONT,
        body_small: HFONT,
        button: HFONT,
        footer: HFONT,
        empty_title: HFONT,
    }

    impl FontSet {
        unsafe fn new(scale: f32) -> Self {
            let px = |v: f32| -> i32 { (v * scale).round() as i32 };
            let face = wide("Microsoft YaHei UI");
            let mk = |size: f32, weight: u32| -> HFONT {
                CreateFontW(
                    -px(size),
                    0,
                    0,
                    0,
                    weight as i32,
                    0,
                    0,
                    0,
                    DEFAULT_CHARSET as u32,
                    0,
                    0,
                    CLEARTYPE_QUALITY as u32,
                    0,
                    face.as_ptr(),
                )
            };
            Self {
                brand: mk(28.0, FW_BOLD),
                sub: mk(11.5, FW_NORMAL),
                status: mk(11.0, FW_NORMAL),
                h2: mk(18.5, FW_SEMIBOLD),
                numeric: mk(11.5, FW_BOLD),
                meta: mk(10.8, FW_NORMAL),
                meta_bold: mk(10.8, FW_SEMIBOLD),
                card_title: mk(16.5, FW_SEMIBOLD),
                body: mk(13.0, FW_NORMAL),
                body_small: mk(11.6, FW_NORMAL),
                button: mk(12.5, FW_SEMIBOLD),
                footer: mk(10.8, FW_NORMAL),
                empty_title: mk(20.0, FW_SEMIBOLD),
            }
        }
    }
    impl Drop for FontSet {
        fn drop(&mut self) {
            for f in [
                self.brand, self.sub, self.status, self.h2, self.numeric, self.meta, self.meta_bold,
                self.card_title, self.body, self.body_small, self.button, self.footer, self.empty_title,
            ] {
                unsafe {
                    DeleteObject(f as HGDIOBJ);
                }
            }
        }
    }

    unsafe fn boxed(hdc: HDC, l: i32, t: i32, r: i32, b: i32, rad: i32, fill: u32, border: Option<(u32, i32)>) {
        let br = CreateSolidBrush(c(fill));
        let (pen, pw) = match border {
            Some((col, w)) => (CreatePen(PS_SOLID, w.max(1), c(col)), w.max(1)),
            None => (CreatePen(PS_SOLID, 1, c(fill)), 1),
        };
        let ob = SelectObject(hdc, br as HGDIOBJ);
        let op = SelectObject(hdc, pen as HGDIOBJ);
        RoundRect(hdc, l, t, r, b, rad * 2, rad * 2);
        SelectObject(hdc, op);
        SelectObject(hdc, ob);
        DeleteObject(pen as HGDIOBJ);
        DeleteObject(br as HGDIOBJ);
        let _ = pw;
    }

    unsafe fn circle(hdc: HDC, cx: i32, cy: i32, r: i32, fill: u32) {
        let br = CreateSolidBrush(c(fill));
        let pen = CreatePen(PS_SOLID, 1, c(fill));
        let ob = SelectObject(hdc, br as HGDIOBJ);
        let op = SelectObject(hdc, pen as HGDIOBJ);
        Ellipse(hdc, cx - r, cy - r, cx + r, cy + r);
        SelectObject(hdc, op);
        SelectObject(hdc, ob);
        DeleteObject(pen as HGDIOBJ);
        DeleteObject(br as HGDIOBJ);
    }

    unsafe fn rect_fill(hdc: HDC, r: RECT, color: u32) {
        let br = CreateSolidBrush(c(color));
        windows_sys::Win32::Graphics::Gdi::FillRect(hdc, &r, br);
        DeleteObject(br as HGDIOBJ);
    }

    #[derive(Clone, Copy)]
    enum Align {
        Left,
        Center,
        Right,
    }

    unsafe fn text(hdc: HDC, s: &str, mut rc: RECT, font: HFONT, color: u32, flags: u32) {
        if s.is_empty() {
            return;
        }
        let old = SelectObject(hdc, font as HGDIOBJ);
        let oldc = SetTextColor(hdc, c(color));
        SetBkMode(hdc, TRANSPARENT as i32);
        let u: Vec<u16> = s.encode_utf16().collect();
        DrawTextW(hdc, u.as_ptr(), u.len() as i32, &mut rc, flags | DT_NOPREFIX);
        SetTextColor(hdc, oldc);
        SelectObject(hdc, old);
    }

    unsafe fn text_aligned(hdc: HDC, s: &str, rc: RECT, font: HFONT, color: u32, align: Align) {
        let f = DT_SINGLELINE | DT_VCENTER | match align {
            Align::Left => DT_LEFT,
            Align::Right => DT_RIGHT,
            Align::Center => DT_CENTER,
        };
        text(hdc, s, rc, font, color, f);
    }

    unsafe fn text_size(hdc: HDC, s: &str, font: HFONT, max_w: i32, flags: u32) -> (i32, i32) {
        let mut rc = RECT { left: 0, top: 0, right: max_w, bottom: 0 };
        let old = SelectObject(hdc, font as HGDIOBJ);
        let u: Vec<u16> = s.encode_utf16().collect();
        DrawTextW(hdc, u.as_ptr(), u.len() as i32, &mut rc, flags | DT_CALCRECT | DT_NOPREFIX);
        SelectObject(hdc, old);
        (rc.right - rc.left, rc.bottom - rc.top)
    }

    unsafe fn wrap_height(hdc: HDC, s: &str, font: HFONT, width: i32) -> i32 {
        let old = SelectObject(hdc, font as HGDIOBJ);
        let mut rc = RECT { left: 0, top: 0, right: width, bottom: 0 };
        let u: Vec<u16> = s.encode_utf16().collect();
        DrawTextW(hdc, u.as_ptr(), u.len() as i32, &mut rc, DT_WORDBREAK | DT_EDITCONTROL | DT_CALCRECT | DT_NOPREFIX);
        SelectObject(hdc, old);
        rc.bottom.max(1)
    }

    /// Fit wrapped text into max_lines (using actual wrapped height). Adds an ellipsis when clipped.
    unsafe fn fit_text(hdc: HDC, raw: &str, font: HFONT, width: i32, max_lines: i32, line_h: i32) -> (String, i32) {
        let s = raw.trim();
        if s.is_empty() {
            return (String::new(), 0);
        }
        let full_h = wrap_height(hdc, s, font, width);
        let max_h = line_h * max_lines.max(1);
        if full_h <= max_h {
            return (s.to_string(), full_h);
        }
        let chars: Vec<char> = s.chars().collect();
        let mut lo = 0usize;
        let mut hi = chars.len();
        let mut best_h = line_h;
        while lo < hi {
            let mid = (lo + hi + 1) / 2;
            let mut cand: String = chars[..mid].iter().collect();
            cand.push('…');
            let h = wrap_height(hdc, &cand, font, width);
            if h <= max_h {
                lo = mid;
                best_h = h;
            } else {
                hi = mid - 1;
            }
        }
        let clipped: String = if lo == 0 { "…".into() } else { chars[..lo].iter().collect::<String>() + "…" };
        let _ = best_h;
        let h = wrap_height(hdc, &clipped, font, width);
        (clipped, h)
    }

    unsafe fn paint_window(hwnd: HWND, state: &mut AppState) {
        let mut ps: PAINTSTRUCT = zeroed();
        let hdc = BeginPaint(hwnd, &mut ps);
        let mut crc: RECT = zeroed();
        GetClientRect(hwnd, &mut crc);
        let w = crc.right - crc.left;
        let h = crc.bottom - crc.top;
        if w <= 0 || h <= 0 {
            EndPaint(hwnd, &ps);
            return;
        }
        let mem = CreateCompatibleDC(hdc);
        let bmp = CreateCompatibleBitmap(hdc, w, h);
        let old_bmp = SelectObject(mem, bmp as HGDIOBJ);

        state.buttons.clear();
        let fonts = FontSet::new(state.scale);
        paint_scene(mem, state, &fonts, w, h);

        BitBlt(hdc, 0, 0, w, h, mem, 0, 0, SRCCOPY);
        SelectObject(mem, old_bmp);
        DeleteObject(bmp as HGDIOBJ);
        DeleteDC(mem);
        EndPaint(hwnd, &ps);
    }

    #[derive(Clone, Copy, PartialEq, Eq)]
    enum BlockKind {
        Reason,
        OldTitle,
        OldQuote,
        Warning,
        NewLabel,
        NewBody,
        ForgetBox,
    }
    struct Block {
        kind: BlockKind,
        text: String,
        height: i32,
    }
    struct CardLayout {
        blocks: Vec<Block>,
        total_h: i32,
    }

    const C_BG: u32 = 0xF1F5FA;
    const C_NAVY: u32 = 0x0B2147;
    const C_BLUE: u32 = 0x2563EB;
    const C_BLUE_HOVER: u32 = 0x1D4ED8;
    const C_INK: u32 = 0x132940;
    const C_BORDER: u32 = 0xDEE7F1;

    fn kind_meta(kind: &str) -> (&'static str, u32, u32, u32) {
        // label, badge bg, badge ink, accent/danger
        match kind {
            "update" => ("更新", 0xDCEBFF, 0x1D4ED8, 0x3B82F6),
            "forget" => ("遗忘", 0xFFE1E7, 0xB4233C, 0xE11D48),
            _ => ("新记忆", 0xD8F4EF, 0x0D7F76, 0x14B8A6),
        }
    }

    fn sens_label(s: &str) -> (&'static str, u32, u32) {
        match s {
            "work" => ("工作", 0xEAF2FF, 0x315A9C),
            "personal" => ("私人", 0xF3EAFE, 0x6B45B8),
            "private" => ("私密", 0xFEEFE2, 0x9A541B),
            "restricted" => ("受限", 0xF3F4F6, 0x4B5563),
            _ => ("未标记", 0xF1F5F9, 0x4B627A),
        }
    }

    unsafe fn prepare_card(hdc: HDC, card: &CardView, card_w: i32, f: &FontSet, s: f32) -> CardLayout {
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let pad_x = m(20.0);
        let pad_r = m(18.0);
        let text_w = (card_w - pad_x - pad_r).max(m(120.0));
        let mut blocks = Vec::new();
        let p = &card.p;

        if !p.reason.trim().is_empty() {
            let raw = format!("理由 · {}", p.reason.trim());
            let (t, h) = fit_text(hdc, &raw, f.meta, text_w, 2, m(17.0));
            if !t.is_empty() {
                blocks.push(Block { kind: BlockKind::Reason, text: t, height: h });
            }
        }

        match p.kind.as_str() {
            "new" => {
                let raw = if p.body.trim().is_empty() { "（没有正文）".into() } else { p.body.clone() };
                let (t, h) = fit_text(hdc, &raw, f.body, text_w, 4, m(21.0));
                blocks.push(Block { kind: BlockKind::NewBody, text: t, height: h });
            }
            "update" => {
                if let Some(old) = &card.old {
                    if !old.title.trim().is_empty() && old.title.trim() != p.title.trim() {
                        blocks.push(Block {
                            kind: BlockKind::OldTitle,
                            text: format!("原标题 · {}", old.title.trim()),
                            height: m(22.0),
                        });
                    }
                    if !old.body.trim().is_empty() {
                        let (t, h) = fit_text(hdc, &old.body, f.body_small, text_w - m(20.0), 2, m(18.0));
                        if !t.is_empty() {
                            blocks.push(Block { kind: BlockKind::OldQuote, text: t, height: h + m(14.0) });
                        }
                    }
                    blocks.push(Block { kind: BlockKind::NewLabel, text: "提议更新为".into(), height: m(24.0) });
                    let raw = if p.body.trim().is_empty() { "（没有正文）".into() } else { p.body.clone() };
                    let (t, h) = fit_text(hdc, &raw, f.body, text_w, 3, m(21.0));
                    blocks.push(Block { kind: BlockKind::NewBody, text: t, height: h });
                } else {
                    let raw = "原记录已不存在，或已被其他操作改过；批准时可能提示版本冲突。";
                    let (t, h) = fit_text(hdc, raw, f.body_small, text_w, 2, m(18.0));
                    blocks.push(Block { kind: BlockKind::Warning, text: t, height: h });
                    let raw = if p.body.trim().is_empty() { "（没有正文）".into() } else { p.body.clone() };
                    let (t, h) = fit_text(hdc, &raw, f.body, text_w, 2, m(21.0));
                    blocks.push(Block { kind: BlockKind::NewBody, text: t, height: h });
                }
            }
            "forget" => {
                let name = card
                    .old
                    .as_ref()
                    .map(|o| o.title.trim().to_string())
                    .filter(|t| !t.is_empty())
                    .unwrap_or_else(|| if p.title.trim().is_empty() { "（这条记录）".into() } else { p.title.trim().to_string() });
                let raw = format!("将永久删除「{name}」\n连同它的全部历史版本，无法从库中恢复。");
                let (t, h) = fit_text(hdc, &raw, f.body_small, text_w - m(24.0), 3, m(18.0));
                blocks.push(Block { kind: BlockKind::ForgetBox, text: t, height: h + m(22.0) });
            }
            other => {
                let raw = format!("未知提案类型：{other}");
                let (t, h) = fit_text(hdc, &raw, f.body_small, text_w, 2, m(18.0));
                blocks.push(Block { kind: BlockKind::Warning, text: t, height: h });
            }
        }

        let mut cursor = m(16.0) + m(22.0) + m(10.0) + m(26.0) + m(4.0);
        for (i, b) in blocks.iter().enumerate() {
            cursor += b.height;
            if i + 1 < blocks.len() {
                cursor += m(5.0);
            }
        }
        cursor += m(12.0) + m(36.0) + m(15.0);
        CardLayout { blocks, total_h: cursor }
    }

    unsafe fn draw_card(
        hdc: HDC,
        state: &mut AppState,
        f: &FontSet,
        card_idx: usize,
        layout: &CardLayout,
        left: i32,
        top: i32,
        card_w: i32,
        view_top: i32,
        view_bottom: i32,
    ) {
        let s = state.scale;
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let card = &state.cards[card_idx];
        let p = &card.p;
        let (kind_label, kind_bg, kind_ink, accent) = kind_meta(&p.kind);
        let right = left + card_w;
        let bottom = top + layout.total_h;
        let pad_x = m(20.0);
        let pad_r = m(18.0);

        // soft shadow and card surface
        boxed(hdc, left, top + m(3.0), right, bottom + m(3.0), m(17.0), 0xDDE7F2, None);
        boxed(hdc, left, top, right, bottom, m(17.0), 0xFFFFFF, Some((C_BORDER, 1)));
        // colored accent sliver on the left edge
        boxed(hdc, left + m(7.0), top + m(17.0), left + m(11.0), bottom - m(17.0), m(2.0), accent, None);

        // ── top badge row ──
        let mut x = left + pad_x;
        let cy = top + m(16.0) + m(11.0);
        let (kw, _) = text_size(hdc, kind_label, f.meta_bold, m(100.0), DT_SINGLELINE);
        let kw_box = kw + m(18.0);
        boxed(hdc, x, cy - m(11.0), x + kw_box, cy + m(11.0), m(11.0), kind_bg, None);
        let rr = RECT { left: x + m(9.0), top: cy - m(11.0), right: x + kw_box, bottom: cy + m(11.0) };
        text_aligned(hdc, kind_label, rr, f.meta_bold, kind_ink, Align::Left);
        x += kw_box + m(7.0);
        let (slabel, sbg, sink) = sens_label(p.sensitivity.as_deref().unwrap_or("personal"));
        let (sw, _) = text_size(hdc, slabel, f.meta, m(80.0), DT_SINGLELINE);
        let sw_box = sw + m(16.0);
        boxed(hdc, x, cy - m(11.0), x + sw_box, cy + m(11.0), m(11.0), sbg, None);
        let sr = RECT { left: x + m(8.0), top: cy - m(11.0), right: x + sw_box, bottom: cy + m(11.0) };
        text_aligned(hdc, slabel, sr, f.meta, sink, Align::Left);
        x += sw_box + m(9.0);
        // project name (quiet) when there is room
        let agent = format!("来自 {}", if p.agent_id.is_empty() { "AI" } else { &p.agent_id });
        let (aw, _) = text_size(hdc, &agent, f.meta, m(150.0), DT_SINGLELINE);
        let agent_x = right - pad_r - aw - m(2.0);
        if agent_x > x + m(10.0) {
            if !p.project.trim().is_empty() && agent_x - x > m(52.0) {
                let pr = RECT { left: x, top: cy - m(11.0), right: agent_x - m(8.0), bottom: cy + m(11.0) };
                text(hdc, &p.project, pr, f.meta, 0x70869D, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS);
            }
            let ar = RECT { left: agent_x, top: cy - m(11.0), right: right - pad_r, bottom: cy + m(11.0) };
            text_aligned(hdc, &agent, ar, f.meta, 0x7B8FA5, Align::Left);
        }

        // ── title ──
        let title_top = top + m(16.0) + m(22.0) + m(10.0);
        let title_text = if p.title.trim().is_empty() {
            match p.kind.as_str() {
                "forget" => card.old.as_ref().map(|o| format!("遗忘 · {}", o.title)).unwrap_or_else(|| "遗忘一条记录".into()),
                "update" => card.old.as_ref().map(|o| format!("更新 · {}", o.title)).unwrap_or_else(|| "更新一条记录".into()),
                _ => "（无标题）".to_string(),
            }
        } else {
            p.title.trim().to_string()
        };
        let tr = RECT { left: left + pad_x, top: title_top, right: right - pad_r, bottom: title_top + m(26.0) };
        text(hdc, &title_text, tr, f.card_title, C_INK, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS);

        // ── blocks ──
        let mut y = title_top + m(26.0) + m(4.0);
        for b in &layout.blocks {
            match b.kind {
                BlockKind::Reason => {
                    let rr = RECT { left: left + pad_x, top: y, right: right - pad_r, bottom: y + b.height };
                    text(hdc, &b.text, rr, f.meta, 0x5C7892, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                }
                BlockKind::OldTitle => {
                    let rr = RECT { left: left + pad_x, top: y, right: right - pad_r, bottom: y + b.height };
                    text_aligned(hdc, &b.text, rr, f.meta, 0x7C8FA3, Align::Left);
                }
                BlockKind::OldQuote => {
                    boxed(hdc, left + pad_x, y, right - pad_r, y + b.height, m(9.0), 0xF5F8FB, Some((0xE8EEF5, 1)));
                    let rr = RECT { left: left + pad_x + m(10.0), top: y + m(7.0), right: right - pad_r - m(10.0), bottom: y + b.height - m(7.0) };
                    text(hdc, &b.text, rr, f.body_small, 0x6F8397, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                }
                BlockKind::Warning => {
                    let rr = RECT { left: left + pad_x, top: y, right: right - pad_r, bottom: y + b.height };
                    text(hdc, &b.text, rr, f.body_small, 0xB45309, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                }
                BlockKind::NewLabel => {
                    let rr = RECT { left: left + pad_x + m(2.0), top: y, right: right - pad_r, bottom: y + b.height - m(4.0) };
                    text_aligned(hdc, &b.text, rr, f.meta_bold, if p.kind == "update" { 0x1D4ED8 } else { 0x0D7F76 }, Align::Left);
                }
                BlockKind::NewBody => {
                    let rr = RECT { left: left + pad_x, top: y, right: right - pad_r, bottom: y + b.height };
                    text(hdc, &b.text, rr, f.body, 0x283E55, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                }
                BlockKind::ForgetBox => {
                    boxed(hdc, left + pad_x, y, right - pad_r, y + b.height, m(11.0), 0xFFF1F3, Some((0xFFD1DA, 1)));
                    let rr = RECT { left: left + pad_x + m(12.0), top: y + m(11.0), right: right - pad_r - m(12.0), bottom: y + b.height - m(11.0) };
                    text(hdc, &b.text, rr, f.body_small, 0x9F1239, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                }
            }
            y += b.height + m(5.0);
        }

        // ── buttons ──
        let btn_h = m(36.0);
        let btn_y = bottom - m(15.0) - btn_h;
        let approve_w = m(112.0);
        let reject_w = m(74.0);
        let approve = RECT { left: right - pad_r - approve_w, top: btn_y, right: right - pad_r, bottom: btn_y + btn_h };
        let reject = RECT { left: approve.left - m(10.0) - reject_w, top: btn_y, right: approve.left - m(10.0), bottom: btn_y + btn_h };
        let (approve_label, approve_fill) = match p.kind.as_str() {
            "forget" => ("同意遗忘", 0xE11D48),
            "update" => ("同意更新", C_BLUE),
            _ => ("同意记住", C_BLUE),
        };
        let hover_a = state.hover == Some(HoverKey::Approve(card_idx));
        let fill_a = if hover_a {
            match p.kind.as_str() { "forget" => 0xBE123C, _ => C_BLUE_HOVER }
        } else {
            approve_fill
        };
        boxed(hdc, approve.left, approve.top, approve.right, approve.bottom, m(9.0), fill_a, None);
        text_aligned(hdc, approve_label, approve, f.button, 0xFFFFFF, Align::Center);

        let hover_r = state.hover == Some(HoverKey::Reject(card_idx));
        boxed(hdc, reject.left, reject.top, reject.right, reject.bottom, m(9.0), if hover_r { 0xFEF2F2 } else { 0xFFFFFF }, Some((if hover_r { 0xFCA5A5 } else { 0xD5DFEA }, 1)));
        text_aligned(hdc, "拒绝", reject, f.button, if hover_r { 0xB91C1C } else { 0x425A72 }, Align::Center);

        // Only fully visible buttons are clickable. Partial cards scroll naturally.
        if approve.top >= view_top && approve.bottom <= view_bottom {
            state.buttons.push(Button { rect: approve, key: HitKey::Approve(card.id.clone()) });
        }
        if reject.top >= view_top && reject.bottom <= view_bottom {
            state.buttons.push(Button { rect: reject, key: HitKey::Reject(card.id.clone()) });
        }
    }

    fn short_date(s: &str) -> String {
        // Core timestamps are Unix seconds stored as text. Show the local (UTC+8) calendar date.
        // Core writes "<seconds>.<millis>"; the fractional part is not part of the date.
        if let Some(ts) = s.trim().split('.').next().and_then(|v| v.parse::<i64>().ok()) {
            let local = ts + 8 * 3600;
            let days = local.div_euclid(86400);
            let z = days + 719468;
            let era = if z >= 0 { z } else { z - 146096 } / 146097;
            let doe = z - era * 146097;
            let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
            let mut y = yoe + era * 400;
            let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
            let mp = (5 * doy + 2) / 153;
            let d = doy - (153 * mp + 2) / 5 + 1;
            let m = mp + if mp < 10 { 3 } else { -9 };
            if m <= 2 { y += 1; }
            return format!("{y:04}-{m:02}-{d:02}");
        }
        s.get(..10).unwrap_or(s).to_string()
    }

    fn trust_meta(t: &str) -> (&'static str, u32, u32) {
        match t {
            "user_confirmed" => ("已确认", 0xDCFCE7, 0x166534),
            "unverified" => ("未核验", 0xFEF3C7, 0x92400E),
            _ => ("已记录", 0xE8F1FB, 0x335A82),
        }
    }

    /// Draws a lightly rounded scroll thumb for a scrollable panel.
    unsafe fn draw_scroll_thumb(
        hdc: HDC,
        x: i32,
        top: i32,
        view_h: i32,
        total_h: i32,
        scroll: i32,
        max_scroll: i32,
        color: u32,
        scale: f32,
    ) {
        if max_scroll <= 0 || total_h <= 0 || view_h <= 0 {
            return;
        }
        let w = ((4.0 * scale).round() as i32).max(3);
        let min_h = (38.0 * scale).round() as i64;
        let thumb_h = (((view_h as i64 * view_h as i64) / total_h.max(1) as i64).max(min_h) as i32).min(view_h);
        let avail = view_h - thumb_h;
        let thumb_y = top + if max_scroll > 0 { (avail as i64 * scroll as i64 / max_scroll as i64) as i32 } else { 0 };
        boxed(hdc, x, thumb_y, x + w, thumb_y + thumb_h, ((2.0 * scale).round() as i32).max(1), color, None);
    }

    unsafe fn draw_badge(hdc: HDC, label: &str, x: i32, y: i32, font: HFONT, bg: u32, fg: u32, scale: f32) -> i32 {
        let m = |v: f32| -> i32 { (v * scale).round() as i32 };
        let (tw, _) = text_size(hdc, label, font, m(240.0), DT_SINGLELINE);
        let w = tw + m(22.0);
        let h = m(25.0);
        boxed(hdc, x, y, x + w, y + h, m(12.0), bg, None);
        let rc = RECT { left: x, top: y, right: x + w, bottom: y + h };
        text_aligned(hdc, label, rc, font, fg, Align::Center);
        x + w + m(8.0)
    }

    unsafe fn draw_tabs(hdc: HDC, state: &mut AppState, f: &FontSet, w: i32, header_h: i32) {
        let _ = w;
        let s = state.scale;
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let tabs = state.available_tabs();
        let y = header_h + m(14.0);
        let th = m(40.0);
        let gap = m(8.0);
        let n = tabs.len() as i32;
        let avail = (w - m(52.0) - gap * (n - 1).max(0)).max(m(40.0));
        let tw = (avail / n.max(1)).min(m(142.0)).max(m(84.0));
        let mut x = m(26.0);
        for tab in tabs {
            let rect = RECT { left: x, top: y, right: x + tw, bottom: y + th };
            let active = state.active_tab == tab;
            let hovered = matches!(&state.hover, Some(HoverKey::Tab(t)) if *t == tab);
            if active {
                boxed(hdc, rect.left, rect.top, rect.right, rect.bottom, m(19.0), tab.accent(), None);
            } else {
                boxed(
                    hdc,
                    rect.left,
                    rect.top,
                    rect.right,
                    rect.bottom,
                    m(19.0),
                    if hovered { 0xE8F1FB } else { 0xFFFFFF },
                    Some((if hovered { 0xB8D4F5 } else { 0xDCE6F0 }, 1)),
                );
            }
            let label = format!("{}  {}", tab.label(), state.tab_count(tab));
            let color = if active { 0xFFFFFF } else if hovered { 0x1D4ED8 } else { 0x334E68 };
            text_aligned(hdc, &label, rect, f.button, color, Align::Center);
            state.buttons.push(Button { rect, key: HitKey::Tab(tab) });
            x += tw + gap;
        }
    }

    fn search_box_from_list(list: RECT, s: f32) -> RECT {
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        RECT {
            left: list.left + m(12.0),
            top: list.top + m(44.0),
            right: list.right - m(12.0),
            bottom: list.top + m(44.0) + m(36.0),
        }
    }

    fn search_box_for_window(w: i32, h: i32, s: f32) -> RECT {
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let view_top = m(148.0) + m(68.0);
        let view_bottom = h - m(50.0) - m(8.0);
        let margin = m(26.0);
        let gap = m(14.0);
        let available_w = w - margin * 2 - gap;
        let list_w = ((available_w as f32) * 0.34).round() as i32;
        let list = RECT { left: margin, top: view_top, right: margin + list_w, bottom: view_bottom };
        search_box_from_list(list, s)
    }

    unsafe fn paint_search_box(hdc: HDC, state: &mut AppState, tab: Tab, bounds: RECT) {
        let s = state.scale;
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let has_query = !state.search_text.trim().is_empty();
        boxed(
            hdc,
            bounds.left,
            bounds.top,
            bounds.right,
            bounds.bottom,
            m(10.0),
            0xFFFFFF,
            Some((if has_query { tab.accent() } else { 0xD4DFEB }, 1)),
        );
        if !has_query {
            return;
        }
        // Native EDIT covers everything except this right-hand strip; draw and register its clear button.
        let cx = bounds.right - m(19.0);
        let cy = (bounds.top + bounds.bottom) / 2;
        let d = m(4.3);
        let pen = CreatePen(PS_SOLID, m(1.5).max(1), c(0x647D95));
        let oldp = SelectObject(hdc, pen as HGDIOBJ);
        MoveToEx(hdc, cx - d, cy - d, null_mut());
        LineTo(hdc, cx + d, cy + d);
        MoveToEx(hdc, cx + d, cy - d, null_mut());
        LineTo(hdc, cx - d, cy + d);
        SelectObject(hdc, oldp);
        DeleteObject(pen as HGDIOBJ);
        state.buttons.push(Button {
            rect: RECT { left: bounds.right - m(34.0), top: bounds.top, right: bounds.right, bottom: bounds.bottom },
            key: HitKey::ClearSearch,
        });
    }

    /// Draws the four confirmed notebooks as a list + full reading pane.
    /// Everything is read from the decrypted in-memory Vault; no plaintext touches disk.
    unsafe fn paint_notebook(
        hdc: HDC,
        state: &mut AppState,
        f: &FontSet,
        w: i32,
        view_top: i32,
        view_bottom: i32,
    ) {
        let s = state.scale;
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let margin = m(26.0);
        let visible = state.visible_indices();
        let tab = state.active_tab;
        let total_in_tab = state.tab_count(tab);
        let searching = !search_terms(&state.search_text).is_empty();

        if total_in_tab == 0 {
            state.list_rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            state.detail_rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            state.list_max_scroll = 0;
            state.list_scroll = 0;
            state.detail_max_scroll = 0;
            state.detail_scroll = 0;
            let cxm = w / 2;
            let cy = view_top + ((view_bottom - view_top) as f32 * 0.30) as i32;
            if !state.icon_big.is_null() {
                let sz = state.icon_big_px.max(m(64.0));
                DrawIconEx(hdc, cxm - sz / 2, cy - m(84.0), state.icon_big, sz, sz, 0, null_mut(), DI_NORMAL);
            }
            let title = format!("「{}」这一本还空着", tab.label());
            let tr = RECT { left: margin, top: cy + m(8.0), right: w - margin, bottom: cy + m(46.0) };
            text_aligned(hdc, &title, tr, f.empty_title, 0x132B47, Align::Center);
            let sub = "AI 提交的记忆经你确认后会出现在这里。\n在 DSH 本机小本本里记下的内容，也会同步出现在这一本。";
            let sr = RECT { left: margin + m(20.0), top: cy + m(52.0), right: w - margin - m(20.0), bottom: cy + m(106.0) };
            text_aligned_multi(hdc, sub, sr, f.body_small, 0x627C95);
            return;
        }

        let gap = m(14.0);
        let available_w = w - margin * 2 - gap;
        let list_w = ((available_w as f32) * 0.34).round() as i32;
        let list = RECT { left: margin, top: view_top, right: margin + list_w, bottom: view_bottom };
        let detail = RECT { left: list.right + gap, top: view_top, right: w - margin, bottom: view_bottom };
        state.list_rect = list;
        state.detail_rect = detail;

        boxed(hdc, list.left, list.top, list.right, list.bottom, m(16.0), 0xFFFFFF, Some((0xE1EAF3, 1)));
        boxed(hdc, detail.left, detail.top, detail.right, detail.bottom, m(16.0), 0xFFFFFF, Some((0xE1EAF3, 1)));

        // ── left: confirmed records of the active notebook ──
        let search_box = search_box_from_list(list, s);
        state.search_rect = search_box;
        paint_search_box(hdc, state, tab, search_box);
        let list_head = RECT { left: list.left + m(18.0), top: list.top + m(9.0), right: list.right - m(16.0), bottom: list.top + m(36.0) };
        let count_label = if searching {
            format!("找到 {} / {} 条", visible.len(), total_in_tab)
        } else {
            format!("已确认 · {} 条", total_in_tab)
        };
        text_aligned(hdc, &count_label, list_head, f.meta_bold, tab.accent(), Align::Left);
        if !searching {
            let hint_rc = RECT { left: list.left + m(60.0), top: list.top + m(9.0), right: list.right - m(16.0), bottom: list.top + m(36.0) };
            text_aligned(hdc, "点一下查看全文", hint_rc, f.meta, 0x8397AB, Align::Right);
        }

        let list_area_top = search_box.bottom + m(10.0);
        let list_area_bottom = list.bottom - m(8.0);
        let list_view_h = (list_area_bottom - list_area_top).max(0);
        let item_gap = m(8.0);
        let item_h = m(94.0);
        let total_list = (visible.len() as i32) * item_h + (visible.len() as i32 - 1).max(0) * item_gap;
        let list_max = (total_list - list_view_h).max(0);
        state.list_max_scroll = list_max;
        state.list_scroll = state.list_scroll.clamp(0, list_max);
        let lscroll = state.list_scroll;
        let item_left = list.left + m(10.0);
        let item_right = list.right - m(14.0);
        let content_w = item_right - item_left - m(32.0);

        let saved = SaveDC(hdc);
        let clip = RECT { left: 0, top: list_area_top, right: list.right - m(1.0), bottom: list_area_bottom };
        windows_sys::Win32::Graphics::Gdi::IntersectClipRect(hdc, clip.left, clip.top, clip.right, clip.bottom);
        let mut y = list_area_top - lscroll;
        for &idx in &visible {
            if y + item_h >= list_area_top && y <= list_area_bottom {
                let rec = &state.records[idx];
                let selected = state.selected_id.as_deref() == Some(rec.id.as_str());
                let hovered = matches!(&state.hover, Some(HoverKey::Record(id)) if id == &rec.id);
                let fill = if selected { 0xEEF5FF } else if hovered { 0xF5F9FD } else { 0xFFFFFF };
                boxed(
                    hdc,
                    item_left,
                    y,
                    item_right,
                    y + item_h,
                    m(12.0),
                    fill,
                    Some((if selected { tab.accent() } else { 0xE6EDF4 }, if selected { m(1.5).max(1) } else { 1 })),
                );
                if selected {
                    boxed(hdc, item_left + m(7.0), y + m(14.0), item_left + m(11.0), y + item_h - m(14.0), m(2.0), tab.accent(), None);
                }
                let text_left = item_left + m(20.0);
                let text_right = item_right - m(12.0);
                let title_raw = if rec.title.trim().is_empty() { "（无标题）" } else { rec.title.trim() };
                let (title, _) = fit_text(hdc, title_raw, f.card_title, text_right - text_left, 1, m(23.0));
                let trc = RECT { left: text_left, top: y + m(9.0), right: text_right, bottom: y + m(33.0) };
                text_aligned(hdc, &title, trc, f.card_title, 0x10243F, Align::Left);
                let raw_body = rec.body.trim();
                let snippet = if raw_body.is_empty() { "（没有正文）" } else { raw_body };
                let (snip, _) = fit_text(hdc, snippet, f.body_small, text_right - text_left, 2, m(17.0));
                let src = RECT { left: text_left, top: y + m(36.0), right: text_right, bottom: y + m(71.0) };
                text(hdc, &snip, src, f.body_small, 0x526B84, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
                let (sl, _, _) = sens_label(&rec.sensitivity);
                let (tl, _, _) = trust_meta(&rec.trust);
                let meta = format!("{} · {} · {}", sl, tl, short_date(&rec.updated_at));
                let mrc = RECT { left: text_left, top: y + m(72.0), right: text_right, bottom: y + item_h - m(4.0) };
                text_aligned(hdc, &meta, mrc, f.meta, 0x647D95, Align::Left);
                state.buttons.push(Button { rect: RECT { left: item_left, top: y, right: item_right, bottom: y + item_h }, key: HitKey::Record(rec.id.clone()) });
            }
            y += item_h + item_gap;
        }
        RestoreDC(hdc, saved);
        if visible.is_empty() {
            let empty_title_rc = RECT { left: list.left + m(12.0), top: list_area_top + m(34.0), right: list.right - m(12.0), bottom: list_area_top + m(68.0) };
            text_aligned(hdc, "没有找到匹配的记录", empty_title_rc, f.card_title, 0x526B84, Align::Center);
            let empty_sub_rc = RECT { left: list.left + m(12.0), top: list_area_top + m(72.0), right: list.right - m(12.0), bottom: list_area_top + m(98.0) };
            text_aligned(hdc, "换个词，或者清空搜索", empty_sub_rc, f.meta, 0x8397AB, Align::Center);
        }
        draw_scroll_thumb(hdc, list.right - m(11.0), list_area_top, list_view_h, total_list, lscroll, list_max, 0xB7C8DA, s);
        let _ = content_w;

        // ── right: full text of the selected record ──
        if visible.is_empty() {
            state.selected_id = None;
            state.detail_max_scroll = 0;
            state.detail_scroll = 0;
            let center_y = detail.top + ((detail.bottom - detail.top) as f32 * 0.32) as i32;
            let empty_title_rc = RECT { left: detail.left + m(28.0), top: center_y, right: detail.right - m(28.0), bottom: center_y + m(44.0) };
            text_aligned(hdc, "没有找到匹配的记录", empty_title_rc, f.empty_title, 0x132B47, Align::Center);
            let empty_sub_rc = RECT { left: detail.left + m(30.0), top: center_y + m(50.0), right: detail.right - m(30.0), bottom: center_y + m(112.0) };
            text_aligned_multi(hdc, "换个关键词，或者点搜索框右边的「×」清空搜索再试试。", empty_sub_rc, f.body_small, 0x627C95);
            return;
        }
        let selected_idx = state
            .selected_id
            .as_deref()
            .and_then(|id| visible.iter().copied().find(|&i| state.records[i].id == id))
            .unwrap_or(visible[0]);
        if state.selected_id.as_deref() != Some(state.records[selected_idx].id.as_str()) {
            state.selected_id = Some(state.records[selected_idx].id.clone());
            state.detail_scroll = 0;
        }
        let rec = state.records[selected_idx].clone();
        let inner_left = detail.left + m(28.0);
        let inner_right = detail.right - m(26.0);
        let content_width = (inner_right - inner_left).max(m(160.0));
        let detail_top = detail.top + m(22.0);
        let detail_bottom = detail.bottom - m(12.0);
        let detail_view_h = (detail_bottom - detail.top).max(0);

        let title_raw = if rec.title.trim().is_empty() { "（无标题）" } else { rec.title.trim() };
        let (title_text, title_h) = fit_text(hdc, title_raw, f.empty_title, content_width, 3, m(29.0));
        let (sl, sbg, sfg) = sens_label(&rec.sensitivity);
        let (tl, tbg, tfg) = trust_meta(&rec.trust);
        let body_raw = if rec.body.trim().is_empty() { "（没有正文）" } else { rec.body.trim() };
        let body_h = wrap_height(hdc, body_raw, f.body, content_width).max(m(22.0));
        let tags_text = if rec.tags.is_empty() {
            String::new()
        } else {
            format!("标签   {}", rec.tags.iter().map(|t| format!("#{t}")).collect::<Vec<_>>().join("   "))
        };
        let tags_h = if tags_text.is_empty() { 0 } else { wrap_height(hdc, &tags_text, f.body_small, content_width) };

        let top_pad = m(24.0);
        let badge_h = m(25.0);
        let gap_badge = m(17.0);
        let gap_title = m(10.0);
        let meta_h = m(20.0);
        let gap_meta = m(17.0);
        let divider_h = m(1.0).max(1);
        let gap_divider = m(19.0);
        let gap_tags = if tags_h > 0 { m(19.0) } else { 0 };
        let bottom_pad = m(28.0);
        let total_detail_h = top_pad
            + badge_h
            + gap_badge
            + title_h
            + gap_title
            + meta_h
            + gap_meta
            + divider_h
            + gap_divider
            + body_h
            + gap_tags
            + tags_h
            + bottom_pad;
        let detail_max = (total_detail_h - detail_view_h).max(0);
        state.detail_max_scroll = detail_max;
        state.detail_scroll = state.detail_scroll.clamp(0, detail_max);
        let dscroll = state.detail_scroll;

        let saved = SaveDC(hdc);
        let clip = RECT { left: detail.left + m(1.0), top: detail.top + m(1.0), right: detail.right - m(1.0), bottom: detail.bottom - m(1.0) };
        windows_sys::Win32::Graphics::Gdi::IntersectClipRect(hdc, clip.left, clip.top, clip.right, clip.bottom);
        let mut y = detail_top - dscroll;

        let mut bx = inner_left;
        bx = draw_badge(hdc, tab.label(), bx, y, f.meta_bold, tab.accent(), 0xFFFFFF, s);
        bx = draw_badge(hdc, sl, bx, y, f.meta_bold, sbg, sfg, s);
        bx = draw_badge(hdc, tl, bx, y, f.meta_bold, tbg, tfg, s);
        let _ = bx;
        y += badge_h + gap_badge;

        let title_rc = RECT { left: inner_left, top: y, right: inner_right, bottom: y + title_h + m(4.0) };
        text(hdc, &title_text, title_rc, f.empty_title, 0x10243F, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
        y += title_h + gap_title;

        let mut meta_parts: Vec<String> = Vec::new();
        if !rec.project.trim().is_empty() {
            meta_parts.push(format!("项目 · {}", rec.project.trim()));
        }
        meta_parts.push(format!("更新 · {}", short_date(&rec.updated_at)));
        meta_parts.push(format!("v{}", rec.version));
        let meta_line = meta_parts.join("    ·    ");
        let mrc = RECT { left: inner_left, top: y, right: inner_right, bottom: y + meta_h };
        text_aligned(hdc, &meta_line, mrc, f.meta, 0x647D95, Align::Left);
        y += meta_h + gap_meta;

        let divider = RECT { left: inner_left, top: y, right: inner_right, bottom: y + divider_h };
        rect_fill(hdc, divider, 0xE5EDF5);
        y += divider_h + gap_divider;

        let body_rc = RECT { left: inner_left, top: y, right: inner_right, bottom: y + body_h + m(2.0) };
        let body_color = if rec.body.trim().is_empty() { 0x8397AB } else { 0x1B3046 };
        text(hdc, body_raw, body_rc, f.body, body_color, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
        y += body_h + gap_tags;

        if tags_h > 0 {
            let tags_rc = RECT { left: inner_left, top: y, right: inner_right, bottom: y + tags_h + m(2.0) };
            text(hdc, &tags_text, tags_rc, f.body_small, 0x4B627A, DT_WORDBREAK | DT_EDITCONTROL | DT_LEFT);
        }
        RestoreDC(hdc, saved);
        draw_scroll_thumb(hdc, detail.right - m(11.0), detail.top + m(1.0), detail_view_h, total_detail_h, dscroll, detail_max, 0xB7C8DA, s);
    }

    unsafe fn paint_scene(hdc: HDC, state: &mut AppState, f: &FontSet, w: i32, h: i32) {
        let s = state.scale;
        let m = |v: f32| -> i32 { (v * s).round() as i32 };
        let bg = RECT { left: 0, top: 0, right: w, bottom: h };
        rect_fill(hdc, bg, C_BG);

        let header_h = m(148.0);
        let footer_h = m(50.0);
        let footer_top = h - footer_h;

        // ── header ──
        let hr = RECT { left: 0, top: 0, right: w, bottom: header_h };
        rect_fill(hdc, hr, C_NAVY);
        circle(hdc, w - m(44.0), m(22.0), m(158.0), 0x0F2C58);
        circle(hdc, w - m(44.0), m(22.0), m(123.0), 0x11376B);
        circle(hdc, w - m(48.0), m(24.0), m(90.0), 0x14447E);

        let icon_px = state.icon_big_px;
        let icon_x = m(30.0);
        let icon_y = m(28.0);
        if !state.icon_big.is_null() {
            DrawIconEx(hdc, icon_x, icon_y, state.icon_big, icon_px, icon_px, 0, null_mut(), DI_NORMAL);
        } else {
            circle(hdc, icon_x + icon_px / 2, icon_y + icon_px / 2, icon_px / 2, 0x1D6FCC);
        }
        let tx = icon_x + m(79.0);
        let title_rc = RECT { left: tx, top: m(19.0), right: w - m(88.0), bottom: m(58.0) };
        text_aligned(hdc, "PersonalAI", title_rc, f.brand, 0xFFFFFF, Align::Left);
        let sub_rc = RECT { left: tx, top: m(61.0), right: w - m(72.0), bottom: m(82.0) };
        text_aligned(hdc, "Personal AI Memory · 本地加密小本本", sub_rc, f.sub, 0xAFC9E8, Align::Left);
        let dot_x = tx + m(4.0);
        let dot_y = m(97.0);
        circle(hdc, dot_x, dot_y, m(4.0), if state.integrity_ok { 0x67E8B5 } else { 0xF87171 });
        let stat = if !state.integrity_ok {
            "完整性校验异常 · 请先保留备份再排查".to_string()
        } else if state.records.is_empty() {
            "已解锁 · 小本本还是空的".to_string()
        } else {
            format!("已解锁 · {} 条已确认记忆 · 本地加密", state.records.len())
        };
        let stat_rc = RECT { left: tx + m(13.0), top: m(86.0), right: w - m(72.0), bottom: m(108.0) };
        text_aligned(hdc, &stat, stat_rc, f.status, 0xB9D9F5, Align::Left);

        // close button
        let close = RECT { left: w - m(56.0), top: m(24.0), right: w - m(24.0), bottom: m(56.0) };
        state.close_rect = close;
        let hover_c = state.hover.as_ref() == Some(&HoverKey::Close);
        boxed(hdc, close.left, close.top, close.right, close.bottom, m(16.0), if hover_c { 0xE14B60 } else { 0x184273 }, None);
        {
            let cx = (close.left + close.right) / 2;
            let cy = (close.top + close.bottom) / 2;
            let d = m(6.0);
            let pen = CreatePen(PS_SOLID, m(1.8).max(1), c(0xE9F3FF));
            let oldp = SelectObject(hdc, pen as HGDIOBJ);
            MoveToEx(hdc, cx - d, cy - d, null_mut());
            LineTo(hdc, cx + d, cy + d);
            MoveToEx(hdc, cx + d, cy - d, null_mut());
            LineTo(hdc, cx - d, cy + d);
            SelectObject(hdc, oldp);
            DeleteObject(pen as HGDIOBJ);
        }
        state.buttons.push(Button { rect: close, key: HitKey::Close });

        // ── navigation tabs: pending review + four notebooks ──
        draw_tabs(hdc, state, f, w, header_h);

        if state.active_tab == Tab::Review {
            // body heading
            let heading_y = header_h + m(68.0);
            let head_text = "待你确认";
            let (hw, _) = text_size(hdc, head_text, f.h2, m(200.0), DT_SINGLELINE);
            let head_rc = RECT { left: m(28.0), top: heading_y, right: m(28.0) + hw + m(4.0), bottom: heading_y + m(30.0) };
            text_aligned(hdc, head_text, head_rc, f.h2, 0x10243F, Align::Left);
            let pending_n = state.cards.len();
            if pending_n > 0 {
                let chip_w = m(31.0);
                let chip = RECT { left: m(28.0) + hw + m(12.0), top: heading_y + m(4.0), right: m(28.0) + hw + m(12.0) + chip_w, bottom: heading_y + m(28.0) };
                boxed(hdc, chip.left, chip.top, chip.right, chip.bottom, m(12.0), 0x2563EB, None);
                text_aligned(hdc, &pending_n.to_string(), chip, f.numeric, 0xFFFFFF, Align::Center);
            }
            let rec_rc = RECT { left: w - m(260.0), top: heading_y + m(3.0), right: w - m(28.0), bottom: heading_y + m(29.0) };
            text_aligned(hdc, &format!("已确认 {} 条 · 本地加密", state.records.len()), rec_rc, f.meta, 0x5B728A, Align::Right);

            // list viewport
            let view_top = heading_y + m(42.0);
            let view_bottom = footer_top - m(8.0);
            let view_h = (view_bottom - view_top).max(0);
            state.viewport_top = view_top;
            state.viewport_bottom = view_bottom;
            let margin = m(28.0);
            let card_w = w - margin * 2;
            let gap = m(12.0);

            if state.cards.is_empty() {
                state.max_scroll = 0;
                state.scroll = 0;
                let cxm = w / 2;
                let cy = view_top + (view_h as f32 * 0.33) as i32;
                if !state.icon_big.is_null() {
                    let sz = icon_px.max(m(64.0));
                    DrawIconEx(hdc, cxm - sz / 2, cy - m(82.0), state.icon_big, sz, sz, 0, null_mut(), DI_NORMAL);
                }
                let et = if state.records.is_empty() { "小本本还空着" } else { "都处理完啦" };
                let etr = RECT { left: margin, top: cy + m(8.0), right: w - margin, bottom: cy + m(44.0) };
                text_aligned(hdc, et, etr, f.empty_title, 0x132B47, Align::Center);
                let sub = if state.records.is_empty() {
                    "让 AI 提一条记忆，它会先出现在这里。\n只有你点头，才会写进已确认层。"
                } else {
                    "待审提案都收好了。\nAI 想记住什么时，会先放到这里等你点头。"
                };
                let esr = RECT { left: margin + m(20.0), top: cy + m(48.0), right: w - margin - m(20.0), bottom: cy + m(98.0) };
                text_aligned_multi(hdc, sub, esr, f.body_small, 0x627C95);
            } else {
                let mut layouts = Vec::with_capacity(state.cards.len());
                let mut total_h = 0i32;
                for card in &state.cards {
                    let l = prepare_card(hdc, card, card_w, f, s);
                    total_h += l.total_h + gap;
                    layouts.push(l);
                }
                total_h -= gap;
                let max_scroll = (total_h - view_h).max(0);
                state.max_scroll = max_scroll;
                state.scroll = state.scroll.clamp(0, max_scroll);
                let scroll = state.scroll;

                let saved = SaveDC(hdc);
                let clip = RECT { left: 0, top: view_top, right: w, bottom: view_bottom };
                windows_sys::Win32::Graphics::Gdi::IntersectClipRect(hdc, clip.left, clip.top, clip.right, clip.bottom);
                let mut y = view_top + m(2.0) - scroll;
                for (i, l) in layouts.iter().enumerate() {
                    if y + l.total_h + m(5.0) >= view_top && y <= view_bottom {
                        draw_card(hdc, state, f, i, l, margin, y, card_w, view_top, view_bottom);
                    }
                    y += l.total_h + gap;
                }
                RestoreDC(hdc, saved);

                if max_scroll > 0 {
                    let track_x = w - m(15.0);
                    let thumb_h = ((view_h as i64 * view_h as i64) / total_h as i64).max(m(38.0) as i64) as i32;
                    let thumb_h = thumb_h.min(view_h);
                    let avail = view_h - thumb_h;
                    let thumb_y = view_top + if max_scroll > 0 { (avail as i64 * scroll as i64 / max_scroll as i64) as i32 } else { 0 };
                    boxed(hdc, track_x, thumb_y, track_x + m(4.0), thumb_y + thumb_h, m(2.0), 0xB8C9DB, None);
                }
            }
        } else {
            paint_notebook(hdc, state, f, w, header_h + m(68.0), footer_top - m(8.0));
        }

        // ── footer ──
        let fbg = RECT { left: 0, top: footer_top, right: w, bottom: h };
        rect_fill(hdc, fbg, 0xFFFFFF);
        let line = RECT { left: 0, top: footer_top, right: w, bottom: footer_top + 1 };
        rect_fill(hdc, line, 0xE1E9F1);

        let notice_live = state.notice.as_ref().filter(|n| now_ms() < n.until);
        let (hint, hint_color, hint_bold) = if let Some(n) = notice_live {
            (n.text.clone(), if n.error { 0xB91C1C } else { 0x0F766E }, true)
        } else {
            ("按需打开 · 关窗即退出并清除内存里的明文索引".to_string(), 0x647D95, false)
        };

        let link_y = footer_top + m(11.0);
        let link_h = footer_h - m(14.0);
        let open_label = "打开数据目录";
        let (ow, _) = text_size(hdc, open_label, f.meta_bold, m(150.0), DT_SINGLELINE);
        let open_rect = RECT { left: w - m(20.0) - ow - m(20.0), top: link_y, right: w - m(20.0) + m(4.0), bottom: link_y + link_h };
        let export_label = "导出明文";
        let (ew, _) = text_size(hdc, export_label, f.meta_bold, m(120.0), DT_SINGLELINE);
        let export_rect = RECT { left: open_rect.left - m(8.0) - ew - m(20.0), top: link_y, right: open_rect.left - m(8.0) - m(2.0), bottom: link_y + link_h };

        let open_hover = state.hover.as_ref() == Some(&HoverKey::OpenFolder);
        let export_hover = state.hover.as_ref() == Some(&HoverKey::Export);
        if open_hover {
            boxed(hdc, open_rect.left - m(8.0), open_rect.top, open_rect.right, open_rect.bottom, m(8.0), 0xE8F1FB, None);
        }
        if export_hover {
            boxed(hdc, export_rect.left - m(8.0), export_rect.top, export_rect.right, export_rect.bottom, m(8.0), 0xE8F1FB, None);
        }
        text_aligned(hdc, open_label, open_rect, f.meta_bold, 0x2563EB, Align::Center);
        text_aligned(hdc, export_label, export_rect, f.meta_bold, 0x2563EB, Align::Center);
        state.buttons.push(Button { rect: RECT { left: open_rect.left - m(8.0), top: link_y, right: open_rect.right, bottom: link_y + link_h }, key: HitKey::OpenFolder });
        state.buttons.push(Button { rect: RECT { left: export_rect.left - m(8.0), top: link_y, right: export_rect.right, bottom: link_y + link_h }, key: HitKey::Export });

        let hint_right = export_rect.left - m(22.0);
        let hint_rc = RECT { left: m(26.0), top: footer_top + m(3.0), right: hint_right.max(m(26.0) + m(40.0)), bottom: h - m(3.0) };
        let hf = if hint_bold { f.button } else { f.footer };
        text(hdc, &hint, hint_rc, hf, hint_color, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS);
    }

    /// Draws a centered two-line block. DrawTextW handles embedded newlines in multiline mode.
    unsafe fn text_aligned_multi(hdc: HDC, s: &str, mut rc: RECT, font: HFONT, color: u32) {
        let old = SelectObject(hdc, font as HGDIOBJ);
        let oldc = SetTextColor(hdc, c(color));
        SetBkMode(hdc, TRANSPARENT as i32);
        let u: Vec<u16> = s.encode_utf16().collect();
        DrawTextW(hdc, u.as_ptr(), u.len() as i32, &mut rc, DT_CENTER | DT_WORDBREAK | DT_EDITCONTROL | DT_NOPREFIX);
        SetTextColor(hdc, oldc);
        SelectObject(hdc, old);
    }

    // ───────────────────────── window plumbing ─────────────────────────

    unsafe fn show_main(hwnd: HWND) {
        ShowWindow(hwnd, SW_SHOW);
        SetForegroundWindow(hwnd);
    }

    unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        let ptr = APP.load(Ordering::SeqCst);
        match msg {
            WM_ERASEBKGND => return 1,
            WM_CTLCOLOREDIT_MSG => {
                if !ptr.is_null() && lparam as HWND == (*ptr).search_edit {
                    let hdc = wparam as HDC;
                    SetBkColor(hdc, c(0xFFFFFF));
                    SetTextColor(hdc, c(0x132940));
                    return (*ptr).search_bg as LRESULT;
                }
            }
            WM_COMMAND_MSG => {
                let control_id = wparam & 0xffff;
                let notify_code = (wparam >> 16) & 0xffff;
                if !ptr.is_null() && control_id == SEARCH_EDIT_ID && notify_code == EN_CHANGE_NOTIFY {
                    let state = &mut *ptr;
                    let text = read_search_edit_text(state.search_edit);
                    state.on_search_changed(text);
                    return 0;
                }
            }
            WM_PAINT => {
                if !ptr.is_null() {
                    let state = &mut *ptr;
                    paint_window(hwnd, state);
                    return 0;
                }
            }
            WM_TIMER => {
                if !ptr.is_null() {
                    (&mut *ptr).tick();
                }
                return 0;
            }
            WM_LBUTTONDOWN => {
                if !ptr.is_null() {
                    let x = (lparam & 0xffff) as i16 as i32;
                    let y = ((lparam >> 16) & 0xffff) as i16 as i32;
                    (&mut *ptr).on_click(x, y);
                }
                return 0;
            }
            WM_LBUTTONUP => return 0,
            0x0200 => {
                // WM_MOUSEMOVE
                if !ptr.is_null() {
                    let x = (lparam & 0xffff) as i16 as i32;
                    let y = ((lparam >> 16) & 0xffff) as i16 as i32;
                    (&mut *ptr).on_mouse_move(x, y);
                }
                return 0;
            }
            0x02A3 => {
                // WM_MOUSELEAVE
                if !ptr.is_null() {
                    (&mut *ptr).on_mouse_leave();
                }
                return 0;
            }
            0x020A => {
                // WM_MOUSEWHEEL
                if !ptr.is_null() {
                    let x = (lparam & 0xffff) as i16 as i32;
                    let y = ((lparam >> 16) & 0xffff) as i16 as i32;
                    (&mut *ptr).on_wheel(x, y, wparam);
                }
                return 0;
            }
            0x0084 => {
                // WM_NCHITTEST — drag by the header, but leave the close button clickable.
                if !ptr.is_null() {
                    let state = &*ptr;
                    let sx = (lparam & 0xffff) as i16 as i32;
                    let sy = ((lparam >> 16) & 0xffff) as i16 as i32;
                    let mut pt = POINT { x: sx, y: sy };
                    ScreenToClient(hwnd, &mut pt);
                    let in_close = pt.x >= state.close_rect.left && pt.x < state.close_rect.right && pt.y >= state.close_rect.top && pt.y < state.close_rect.bottom;
                    if pt.y < (148.0 * state.scale) as i32 && !in_close {
                        return HTCAPTION as LRESULT;
                    }
                    return HTCLIENT as LRESULT;
                }
            }
            WM_CLOSE => {
                // Real close: destroy the window, then exit and zeroize the vault.
                DestroyWindow(hwnd);
                return 0;
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                return 0;
            }
            _ => {}
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }

    // ───────────────────────── startup ─────────────────────────

    fn resolve_vault_dir() -> PathBuf {
        let args: Vec<String> = std::env::args().skip(1).collect();
        let mut i = 0;
        while i < args.len() {
            if args[i] == "--vault" || args[i] == "-v" {
                if let Some(p) = args.get(i + 1) {
                    return PathBuf::from(p);
                }
            }
            if !args[i].starts_with('-') {
                return PathBuf::from(&args[i]);
            }
            i += 1;
        }
        if let Ok(p) = std::env::var("PAI_VAULT") {
            if !p.is_empty() {
                return PathBuf::from(p);
            }
        }
        let local = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".into());
        PathBuf::from(local).join("PersonalAI").join("vault")
    }

    fn unlock(dir: &Path) -> Result<MasterKey, String> {
        if let Ok(h) = std::env::var("PAI_MASTER_KEY") {
            return MasterKey::from_hex(&h);
        }
        if let Ok(r) = std::env::var("PAI_RECOVERY_KEY") {
            return crypto::decode_recovery_key(&r);
        }
        let kf = dir.join("key.dpapi");
        if kf.exists() {
            let blob = fs::read(&kf).map_err(|x| format!("读取 key.dpapi 失败：{x}"))?;
            let raw = dpapi::unprotect(&blob)?;
            return MasterKey::from_hex(&hex::encode(raw));
        }
        Err("这个记忆库没有可用的 key.dpapi，也没有提供 PAI_RECOVERY_KEY。".into())
    }

    fn asset_path(name: &str) -> Option<PathBuf> {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let p = dir.join(name);
                if p.exists() {
                    return Some(p);
                }
                // allow running from target/release during development
                if let Some(up) = dir.parent().and_then(|d| d.parent()).and_then(|d| d.parent()) {
                    let p = up.join("assets").join(name);
                    if p.exists() {
                        return Some(p);
                    }
                }
            }
        }
        let p = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("assets").join(name);
        if p.exists() { Some(p) } else { None }
    }

    unsafe fn load_icon(name: &str, cx: i32, cy: i32) -> HICON {
        let hinst = GetModuleHandleW(null());
        if let Some(p) = asset_path(name) {
            let wp = wide(&p.to_string_lossy());
            let h = LoadImageW(hinst, wp.as_ptr(), IMAGE_ICON, cx, cy, LR_LOADFROMFILE);
            if !h.is_null() {
                return h as HICON;
            }
            log_line(&format!("LoadImageW failed for {name}: {}", GetLastError()));
        }
        LoadIconW(null_mut(), IDI_APPLICATION)
    }

    fn message_box_error(text: &str, title: &str, hwnd: HWND) {
        let t = wide(text);
        let c = wide(title);
        unsafe {
            MessageBoxW(hwnd, t.as_ptr(), c.as_ptr(), MB_OK | MB_ICONERROR | MB_SETFOREGROUND | MB_TOPMOST);
        }
    }

    pub fn run() {
        unsafe {
            let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        }
        let dir = resolve_vault_dir();
        if !dir.join("vault.db").exists() {
            message_box_error(
                &format!("找不到记忆库：{}\n\n请这样启动：\npersonalai-notebook.exe --vault <记忆库目录>\n例如：personalai-notebook.exe --vault \"C:\\Users\\<you>\\AppData\\Local\\PersonalAI\\vault\"", dir.display()),
                "PersonalAI · 还没有记忆库",
                null_mut(),
            );
            return;
        }
        let key = match unlock(&dir) {
            Ok(k) => k,
            Err(e) => {
                message_box_error(&format!("没法解锁这个记忆库：\n{e}\n\n库仍保持上锁，没有加载任何明文。"), "PersonalAI · 解锁失败", null_mut());
                return;
            }
        };
        let vault = match Vault::open(&dir, &key) {
            Ok(v) => v,
            Err(e) => {
                message_box_error(&format!("打开记忆库失败：\n{e}\n\n没有改动库里的任何数据。"), "PersonalAI · 打开失败", null_mut());
                return;
            }
        };

        unsafe {
            // one notebook window per desktop session
            let mname = wide(MUTEX_NAME);
            let _mutex = CreateMutexW(null_mut(), 0, mname.as_ptr());
            if GetLastError() == ERROR_ALREADY_EXISTS {
                // Already open: restore and foreground the existing notebook, then leave.
                let cls = wide(WINDOW_CLASS);
                let ttl = wide(APP_TITLE);
                let existing = FindWindowW(cls.as_ptr(), ttl.as_ptr());
                if !existing.is_null() {
                    ShowWindow(existing, SW_RESTORE);
                    SetForegroundWindow(existing);
                }
                return;
            }

            let hinst = GetModuleHandleW(null());
            let cursor = LoadCursorW(null_mut(), IDC_ARROW);
            let sys_dpi = GetDpiForSystem() as f32 / 96.0;
            let small_px = GetSystemMetrics(SM_CXSMICON).max(16);
            let small_py = GetSystemMetrics(SM_CYSMICON).max(16);
            let big_px = (66.0 * sys_dpi).round() as i32;
            let icon_big = load_icon("personalai.ico", big_px.max(64), big_px.max(64));
            let icon_normal = load_icon("personalai.ico", small_px, small_py);

            let class_name = wide(WINDOW_CLASS);
            let wc = WNDCLASSEXW {
                cbSize: size_of::<WNDCLASSEXW>() as u32,
                style: CS_HREDRAW | CS_VREDRAW | CS_DROPSHADOW,
                lpfnWndProc: Some(wndproc),
                cbClsExtra: 0,
                cbWndExtra: 0,
                hInstance: hinst,
                hIcon: icon_normal as _,
                hCursor: cursor,
                hbrBackground: null_mut(),
                lpszMenuName: null(),
                lpszClassName: class_name.as_ptr(),
                hIconSm: icon_normal as _,
            };
            if RegisterClassExW(&wc) == 0 {
                let err = GetLastError();
                message_box_error(&format!("注册窗口类失败（Win32 错误 {err}）。"), "PersonalAI · 启动失败", null_mut());
                return;
            }

            let mut work: RECT = zeroed();
            SystemParametersInfoW(SPI_GETWORKAREA, 0, &mut work as *mut RECT as *mut c_void, 0);
            let work_w = (work.right - work.left).max(640);
            let work_h = (work.bottom - work.top).max(480);
            let mut ww = (760.0 * sys_dpi).round() as i32;
            let mut wh = (660.0 * sys_dpi).round() as i32;
            let max_w = work_w - (44.0 * sys_dpi).round() as i32;
            let max_h = work_h - (36.0 * sys_dpi).round() as i32;
            if ww > max_w { ww = max_w.max(560); }
            if wh > max_h { wh = max_h.max(440); }
            let wx = work.left + (work.right - work.left - ww) / 2;
            let wy = work.top + ((work.bottom - work.top - wh) / 2).max(0);

            let title = wide(APP_TITLE);
            let hwnd = CreateWindowExW(0, class_name.as_ptr(), title.as_ptr(), WS_POPUP, wx, wy, ww, wh, null_mut(), null_mut(), hinst, null());
            if hwnd.is_null() {
                let err = GetLastError();
                message_box_error(&format!("创建窗口失败（Win32 错误 {err}）。"), "PersonalAI · 启动失败", null_mut());
                return;
            }
            let scale = GetDpiForWindow(hwnd) as f32 / 96.0;
            let actual_big = (66.0 * scale).round() as i32;
            // reload the header icon at the window's real DPI if it differs
            let mut icon_big_final = icon_big;
            if actual_big.max(64) != big_px.max(64) {
                icon_big_final = load_icon("personalai.ico", actual_big.max(64), actual_big.max(64));
                DestroyIcon(icon_big);
            }
            let radius = (22.0 * scale).round() as i32;
            let region = CreateRoundRectRgn(0, 0, ww + 1, wh + 1, radius * 2, radius * 2);
            SetWindowRgn(hwnd, region, 0 as windows_sys::Win32::Foundation::BOOL);

            // The search box is a real EDIT child so typing, selection, IME and Ctrl+A all work natively.
            // It is created hidden and only shown on a non-empty notebook tab.
            let search_face = wide("Microsoft YaHei UI");
            let search_font = CreateFontW(
                -(12.5 * scale).round() as i32,
                0,
                0,
                0,
                FW_NORMAL as i32,
                0,
                0,
                0,
                DEFAULT_CHARSET as u32,
                0,
                0,
                CLEARTYPE_QUALITY as u32,
                0,
                search_face.as_ptr(),
            );
            let search_bg = CreateSolidBrush(c(0xFFFFFF));
            let edit_box = search_box_for_window(ww, wh, scale);
            let em = |v: f32| -> i32 { (v * scale).round() as i32 };
            let edit_class = wide("EDIT");
            let edit_text = wide("");
            let search_edit = CreateWindowExW(
                0,
                edit_class.as_ptr(),
                edit_text.as_ptr(),
                WS_CHILD | ES_LEFT as u32 | ES_AUTOHSCROLL as u32,
                edit_box.left + em(10.0),
                edit_box.top + em(6.0),
                (edit_box.right - edit_box.left) - em(44.0),
                (edit_box.bottom - edit_box.top) - em(12.0),
                hwnd,
                SEARCH_EDIT_ID as _,
                hinst,
                null(),
            );
            if search_edit.is_null() {
                let err = GetLastError();
                DeleteObject(search_font as HGDIOBJ);
                DeleteObject(search_bg as HGDIOBJ);
                message_box_error(&format!("创建搜索框失败（Win32 错误 {err}）。"), "PersonalAI · 启动失败", null_mut());
                return;
            }
            SendMessageW(search_edit, EDIT_SETFONT_MSG, search_font as WPARAM, 1);
            let cue = wide("搜索标题、正文、项目或标签…");
            SendMessageW(search_edit, EM_SETCUEBANNER_MSG, 1, cue.as_ptr() as LPARAM);

            let mut boxed_state = Box::new(AppState {
                hwnd,
                vault,
                dir,
                scale,
                icon_big: icon_big_final,
                icon_normal,
                icon_big_px: actual_big.max(64),
                search_edit,
                search_font,
                search_bg,
                search_text: String::new(),
                search_rect: RECT { left: 0, top: 0, right: 0, bottom: 0 },
                cards: Vec::new(),
                records: Vec::new(),
                integrity_ok: true,
                epoch: String::new(),
                active_tab: Tab::Review,
                selected_id: None,
                scroll: 0,
                max_scroll: 0,
                list_scroll: 0,
                list_max_scroll: 0,
                detail_scroll: 0,
                detail_max_scroll: 0,
                viewport_top: 0,
                viewport_bottom: 0,
                list_rect: RECT { left: 0, top: 0, right: 0, bottom: 0 },
                detail_rect: RECT { left: 0, top: 0, right: 0, bottom: 0 },
                buttons: Vec::new(),
                hover: None,
                notice: None,
                close_rect: RECT { left: 0, top: 0, right: 0, bottom: 0 },
                track_leave: false,
            });
            if let Err(e) = boxed_state.refresh_data() {
                message_box_error(&format!("读取待审提案失败：\n{e}"), "PersonalAI · 启动失败", null_mut());
                return;
            }
            let state_ptr = Box::into_raw(boxed_state);
            APP.store(state_ptr, Ordering::SeqCst);
            let state = &mut *state_ptr;

            SetTimer(hwnd, TIMER_POLL, 700, None);
            SendMessageW(hwnd, WM_SETICON, 1, state.icon_big as LPARAM);
            SendMessageW(hwnd, WM_SETICON, 0, state.icon_normal as LPARAM);
            ShowWindow(hwnd, SW_SHOW);
            UpdateWindow(hwnd);
            SetForegroundWindow(hwnd);
            log_line(&format!("started pid={} pending={} records={} dpi={:.2}", std::process::id(), state.cards.len(), state.records.len(), scale));

            let mut msg = zeroed();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            let ptr = APP.swap(null_mut(), Ordering::SeqCst);
            if !ptr.is_null() {
                drop(Box::from_raw(ptr));
            }
            log_line("exited and locked");
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        fn sample_record() -> MemoryRecord {
            MemoryRecord {
                id: "rec_test".into(),
                version: 1,
                sensitivity: "work".into(),
                status: "active".into(),
                trust: "owner_confirmed".into(),
                proposed_by: "dsh".into(),
                recorded_at: "2026-12-29T00:00:00Z".into(),
                updated_at: "2026-12-29T00:00:00Z".into(),
                title: "Blue 蓝鲸的笔记本".into(),
                body: "这是一条关于本地加密与检索的记忆。".into(),
                project: "personal-ai-memory".into(),
                tags: vec!["rust".into(), "搜索".into()],
                category: "work_experience".into(),
                deleted_at: None,
            }
        }

        #[test]
        fn search_terms_are_trimmed_and_case_insensitive() {
            assert_eq!(search_terms("  Blue\t蓝鲸　加密 "), vec!["blue", "蓝鲸", "加密"]);
            assert!(search_terms("   \t ").is_empty());
        }

        #[test]
        fn record_search_covers_title_body_project_and_tags() {
            let rec = sample_record();
            assert!(record_matches_search(&rec, &search_terms("蓝鲸")));
            assert!(record_matches_search(&rec, &search_terms("加密")));
            assert!(record_matches_search(&rec, &search_terms("BLUE")));
            assert!(record_matches_search(&rec, &search_terms("personal-ai")));
            assert!(record_matches_search(&rec, &search_terms("#rust 搜索")));
            assert!(record_matches_search(&rec, &search_terms("blue personal-ai-memory 笔记")));
            assert!(!record_matches_search(&rec, &search_terms("blue 不存在")));
            assert!(record_matches_search(&rec, &search_terms("   ")));
        }
    }
}

#[cfg(windows)]
fn main() {
    win::run();
}

#[cfg(not(windows))]
fn main() {
    eprintln!("personalai-notebook is a Windows-only native notebook.");
}
