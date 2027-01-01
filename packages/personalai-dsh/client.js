window.__ModuleLoader__.load({
  id: 'personalai-dsh',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback, useMemo } = React;

    const API = '/personalai-dsh';
    const GUIDE_DISMISSED_KEY = 'personalai-dsh:first-run-guide-dismissed:v1';
    function readGuideDismissed() {
      try { return window.localStorage.getItem(GUIDE_DISMISSED_KEY) === '1'; } catch { return false; }
    }
    function storeGuideDismissed(dismissed) {
      try {
        if (dismissed) window.localStorage.setItem(GUIDE_DISMISSED_KEY, '1');
        else window.localStorage.removeItem(GUIDE_DISMISSED_KEY);
      } catch { /* the current render still follows the click */ }
    }
    const CSS = `
.pai-root {
  --pai-layer: var(--dsw-alias-bg-layer-1, #ffffff);
  --pai-layer2: var(--dsw-alias-bg-layer-2, #f4f6fa);
  --pai-border: var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  --pai-border2: var(--dsw-alias-border-l2, rgba(128, 128, 128, .34));
  --pai-text: var(--dsw-alias-label-primary, #182235);
  --pai-text2: var(--dsw-alias-label-secondary, #556278);
  --pai-text3: var(--dsw-alias-label-tertiary, #7f8a9e);
  --pai-blue: var(--dsw-alias-brand-primary, #2563eb);
  --pai-green: var(--dsw-alias-state-success-primary, #0d9f6e);
  --pai-amber: var(--dsw-alias-state-warn-primary, #b45309);
  --pai-rose: var(--dsw-alias-state-error-primary, #d43c58);
  color: var(--pai-text);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.6;
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
  padding: 4px 0 36px;
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
  text-align: left;
}
.pai-root *, .pai-root *::before, .pai-root *::after { box-sizing: border-box; }
.pai-root button, .pai-root input, .pai-root textarea, .pai-root select { font-family: inherit; }
.pai-root button:focus-visible, .pai-root input:focus-visible, .pai-root textarea:focus-visible, .pai-root select:focus-visible {
  outline: 2px solid var(--pai-blue); outline-offset: 2px;
}
.pai-hero {
  position: relative; overflow: hidden; display: flex; align-items: center; justify-content: space-between; gap: 20px;
  padding: 25px 27px 24px; border-radius: 22px; border: 1px solid var(--pai-border); background: var(--pai-layer);
  box-shadow: 0 14px 34px -28px rgba(24, 82, 160, .45);
}
.pai-hero::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(560px 220px at -4% -30%, rgba(48, 150, 242, .22), transparent 66%),
    radial-gradient(480px 200px at 108% 130%, rgba(50, 199, 238, .15), transparent 68%);
}
.pai-hero::after {
  content: ""; position: absolute; right: -38px; bottom: -78px; width: 210px; height: 210px; border-radius: 50%;
  border: 28px solid rgba(51, 156, 240, .06); pointer-events: none;
}
.pai-hero-main { position: relative; z-index: 1; display: flex; align-items: center; gap: 16px; min-width: 0; }
.pai-logo { width: 56px; height: 56px; flex: 0 0 56px; border-radius: 17px; overflow: hidden; box-shadow: 0 9px 20px -10px rgba(16, 88, 180, .65); }
.pai-logo svg { display: block; width: 100%; height: 100%; }
.pai-eyebrow { font-size: 10.5px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; color: var(--pai-blue); opacity: .9; margin-bottom: 4px; }
.pai-title { margin: 0; font-size: 25px; font-weight: 750; letter-spacing: .02em; line-height: 1.25; color: var(--pai-text); }
.pai-subtitle { margin: 5px 0 0; font-size: 13.2px; line-height: 1.55; color: var(--pai-text2); }
.pai-hero-side { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: flex-end; gap: 9px; flex: 0 0 auto; }
.pai-status-row { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.pai-pill {
  display: inline-flex; align-items: center; gap: 5px; height: 27px; padding: 0 10px; border-radius: 999px;
  font-size: 11.8px; font-weight: 650; white-space: nowrap; border: 1px solid transparent; line-height: 1;
}
.pai-pill svg { flex: 0 0 auto; }
.pai-pill-ok { color: var(--pai-green); background: rgba(16, 185, 129, .11); border-color: rgba(16, 185, 129, .22); }
.pai-pill-blue { color: var(--pai-blue); background: rgba(37, 99, 235, .10); border-color: rgba(37, 99, 235, .20); }
.pai-pill-demo { color: var(--pai-amber); background: rgba(245, 158, 11, .12); border-color: rgba(245, 158, 11, .25); }
.pai-hero-meta { display: flex; align-items: center; gap: 6px; color: var(--pai-text3); font-size: 11.8px; }
.pai-dot { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .7; }
.pai-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 11px; margin-top: 12px; }
.pai-stat {
  display: flex; align-items: center; gap: 11px; min-width: 0; padding: 13px 14px; border-radius: 15px;
  border: 1px solid var(--pai-border); background: var(--pai-layer); transition: transform .18s ease, box-shadow .18s ease;
}
.pai-stat:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -20px rgba(24, 82, 160, .55); }
.pai-stat-warm { background: linear-gradient(135deg, rgba(245, 158, 11, .075), var(--pai-layer) 62%); border-color: rgba(245, 158, 11, .24); }
.pai-stat-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 11px; flex: 0 0 36px; }
.pai-bg-blue { background: rgba(37, 99, 235, .11); color: var(--pai-blue); }
.pai-bg-green { background: rgba(16, 185, 129, .12); color: var(--pai-green); }
.pai-bg-amber { background: rgba(245, 158, 11, .15); color: var(--pai-amber); }
.pai-bg-violet { background: rgba(139, 92, 246, .12); color: #8b5cf6; }
.pai-bg-rose { background: rgba(244, 63, 94, .11); color: var(--pai-rose); }
.pai-bg-sky { background: rgba(14, 165, 233, .12); color: #0ea5e9; }
.pai-bg-slate { background: rgba(100, 116, 139, .13); color: #64748b; }
.pai-stat-num { font-size: 21px; line-height: 1.15; font-weight: 750; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--pai-text); }
.pai-stat-label { margin-top: 2px; font-size: 11.8px; line-height: 1.3; color: var(--pai-text2); white-space: nowrap; }
.pai-notice { display: flex; align-items: flex-start; gap: 9px; margin-top: 13px; padding: 11px 13px; border-radius: 12px; font-size: 13px; line-height: 1.55; border: 1px solid transparent; }
.pai-notice svg { flex: 0 0 auto; margin-top: 2px; }
.pai-notice-success { color: var(--pai-green); background: rgba(16, 185, 129, .10); border-color: rgba(16, 185, 129, .22); }
.pai-notice-error { color: var(--pai-rose); background: rgba(244, 63, 94, .095); border-color: rgba(244, 63, 94, .22); }
.pai-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 17px; border-bottom: 1px solid var(--pai-border); }
.pai-tabs { display: flex; align-items: center; gap: 3px; min-width: 0; }
.pai-tab {
  display: inline-flex; align-items: center; gap: 7px; padding: 11px 13px 10px; margin-bottom: -1px; border: 0; border-bottom: 2px solid transparent;
  border-radius: 9px 9px 0 0; background: transparent; color: var(--pai-text2); font-size: 13.5px; font-weight: 650; cursor: pointer;
  transition: color .16s ease, background .16s ease; white-space: nowrap;
}
.pai-tab:hover { color: var(--pai-text); background: rgba(128, 128, 128, .06); }
.pai-tab-active { color: var(--pai-blue); border-bottom-color: var(--pai-blue); }
.pai-tab-count { display: inline-grid; place-items: center; min-width: 20px; height: 19px; padding: 0 6px; border-radius: 999px; background: rgba(128, 128, 128, .12); font-size: 10.8px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.pai-tab-active .pai-tab-count { background: rgba(37, 99, 235, .12); }
.pai-tab-amber { color: var(--pai-amber); background: rgba(245, 158, 11, .14); }
.pai-refresh {
  display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; height: 31px; padding: 0 9px; margin-bottom: 6px;
  border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--pai-text2); font-size: 12.2px; cursor: pointer;
  transition: background .16s ease, border-color .16s ease, color .16s ease;
}
.pai-refresh:hover:not(:disabled) { color: var(--pai-text); background: rgba(128, 128, 128, .07); border-color: var(--pai-border); }
.pai-refresh:disabled { opacity: .6; cursor: default; }
.pai-spin { animation: pai-spin 1s linear infinite; }
@keyframes pai-spin { to { transform: rotate(360deg); } }
.pai-pane { padding-top: 14px; }
.pai-card {
  position: relative; overflow: hidden; padding: 17px 19px 16px; margin-bottom: 12px; border-radius: 17px;
  border: 1px solid var(--pai-border); background: var(--pai-layer);
  box-shadow: 0 8px 24px -23px rgba(24, 82, 160, .55);
  animation: pai-rise .24s ease both;
}
.pai-card::before { content: ""; position: absolute; left: 0; top: 15px; bottom: 15px; width: 3px; border-radius: 0 4px 4px 0; opacity: .8; }
.pai-card-blue::before { background: #3b82f6; }
.pai-card-amber::before { background: #f59e0b; }
.pai-card-rose::before { background: #f43f5e; }
@keyframes pai-rise { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
.pai-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.pai-badges { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.pai-badge { display: inline-flex; align-items: center; gap: 4px; height: 23px; padding: 0 8px; border-radius: 7px; font-size: 11.2px; font-weight: 700; letter-spacing: .02em; white-space: nowrap; line-height: 1; }
.pai-badge-blue { background: rgba(37, 99, 235, .11); color: var(--pai-blue); }
.pai-badge-green { background: rgba(16, 185, 129, .12); color: var(--pai-green); }
.pai-badge-amber { background: rgba(245, 158, 11, .14); color: var(--pai-amber); }
.pai-badge-rose { background: rgba(244, 63, 94, .11); color: var(--pai-rose); }
.pai-badge-violet { background: rgba(139, 92, 246, .12); color: #8b5cf6; }
.pai-badge-sky { background: rgba(14, 165, 233, .12); color: #0ea5e9; }
.pai-badge-slate { background: rgba(100, 116, 139, .13); color: var(--pai-text2); }
.pai-badge-quiet { background: transparent; color: var(--pai-text3); border: 1px solid var(--pai-border); font-weight: 600; }
.pai-origin { display: inline-flex; align-items: center; gap: 5px; color: var(--pai-text3); font-size: 11.8px; white-space: nowrap; }
.pai-origin strong { color: var(--pai-text2); font-weight: 600; }
.pai-card-title { margin: 11px 0 0; font-size: 16.5px; line-height: 1.45; font-weight: 700; letter-spacing: -.005em; color: var(--pai-text); overflow-wrap: anywhere; }
.pai-reason { display: flex; align-items: flex-start; gap: 9px; margin-top: 10px; padding: 9px 11px; border-radius: 10px; background: var(--pai-layer2); color: var(--pai-text2); font-size: 12.8px; line-height: 1.6; }
.pai-reason-label { flex: 0 0 auto; font-size: 11px; font-weight: 700; letter-spacing: .05em; color: var(--pai-text3); padding-top: 1px; white-space: nowrap; }
.pai-content { margin-top: 11px; color: var(--pai-text); font-size: 14px; line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere; }
.pai-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
.pai-chip { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border-radius: 6px; font-size: 11.3px; color: var(--pai-text2); background: rgba(128, 128, 128, .08); white-space: nowrap; }
.pai-chip-project { color: var(--pai-blue); background: rgba(37, 99, 235, .075); font-weight: 600; }
.pai-diff, .pai-forget-box { margin-top: 11px; }
.pai-diff { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 9px; }
.pai-diff-pane { min-width: 0; padding: 10px 12px 11px; border-radius: 12px; border: 1px solid transparent; }
.pai-diff-old { background: var(--pai-layer2); border-color: var(--pai-border); color: var(--pai-text2); }
.pai-diff-new { background: rgba(16, 185, 129, .065); border-color: rgba(16, 185, 129, .22); }
.pai-diff-label { display: flex; align-items: center; gap: 5px; margin-bottom: 5px; font-size: 10.8px; font-weight: 700; letter-spacing: .06em; color: var(--pai-text3); }
.pai-diff-new .pai-diff-label { color: var(--pai-green); }
.pai-diff-title { font-size: 13.3px; line-height: 1.55; font-weight: 700; overflow-wrap: anywhere; }
.pai-diff-old .pai-diff-title { color: var(--pai-text2); }
.pai-diff-body { margin-top: 4px; font-size: 12.8px; line-height: 1.68; white-space: pre-wrap; overflow-wrap: anywhere; }
.pai-diff-old .pai-diff-body { opacity: .86; }
.pai-forget-box { padding: 12px 13px 12px; border-radius: 13px; background: rgba(244, 63, 94, .055); border: 1px solid rgba(244, 63, 94, .20); }
.pai-forget-head { display: flex; align-items: flex-start; gap: 7px; color: var(--pai-rose); font-size: 12.8px; line-height: 1.55; font-weight: 600; }
.pai-forget-head svg { flex: 0 0 auto; margin-top: 2px; }
.pai-forget-record { margin-top: 9px; padding: 9px 11px; border-radius: 10px; background: var(--pai-layer); border: 1px solid var(--pai-border); color: var(--pai-text); }
.pai-forget-record .pai-diff-title { font-weight: 650; }
.pai-forget-record .pai-diff-body { color: var(--pai-text2); }
.pai-forget-warn { margin-top: 8px; color: var(--pai-text3); font-size: 11.8px; line-height: 1.55; }
.pai-inline-warn { display: flex; align-items: flex-start; gap: 7px; margin-top: 10px; padding: 8px 10px; border-radius: 9px; background: rgba(245, 158, 11, .10); color: var(--pai-amber); font-size: 12.3px; line-height: 1.55; }
.pai-inline-warn svg { flex: 0 0 auto; margin-top: 2px; }
.pai-card-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 15px; padding-top: 13px; border-top: 1px dashed var(--pai-border); }
.pai-action-hint { color: var(--pai-text3); font-size: 11.8px; line-height: 1.45; }
.pai-action-buttons { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.pai-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 35px; padding: 0 15px; border-radius: 10px;
  border: 1px solid transparent; font-size: 13px; font-weight: 650; line-height: 1; cursor: pointer; white-space: nowrap;
  transition: transform .14s ease, background .16s ease, border-color .16s ease, box-shadow .16s ease, opacity .16s ease;
}
.pai-btn svg { flex: 0 0 auto; }
.pai-btn:active:not(:disabled) { transform: translateY(1px); }
.pai-btn:disabled { opacity: .58; cursor: default; }
.pai-btn-primary { color: #fff; background: var(--pai-blue); box-shadow: 0 8px 16px -10px rgba(37, 99, 235, .60); }
.pai-btn-primary:hover:not(:disabled) { filter: brightness(1.06); box-shadow: 0 9px 18px -9px rgba(37, 99, 235, .62); }
.pai-btn-danger { color: #fff; background: #e5485f; box-shadow: 0 8px 16px -10px rgba(229, 72, 95, .55); }
.pai-btn-danger:hover:not(:disabled) { filter: brightness(1.05); }
.pai-btn-ghost { color: var(--pai-text2); background: var(--pai-layer); border-color: var(--pai-border2); }
.pai-btn-ghost:hover:not(:disabled) { color: var(--pai-text); background: var(--pai-layer2); border-color: var(--pai-border2); }
.pai-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 42px 20px 43px; border-radius: 17px; border: 1px dashed var(--pai-border2); background: linear-gradient(180deg, rgba(128, 128, 128, .025), transparent); }
.pai-empty-icon { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 17px; margin-bottom: 12px; background: rgba(37, 99, 235, .09); color: var(--pai-blue); }
.pai-empty-title { margin: 0; font-size: 15px; font-weight: 700; color: var(--pai-text); }
.pai-empty-desc { margin: 5px 0 0; max-width: 420px; font-size: 12.8px; line-height: 1.65; color: var(--pai-text2); }
.pai-guide { padding: 21px 22px 18px; border-radius: 17px; border: 1px solid var(--pai-border); background: var(--pai-layer); }
.pai-guide-head { display: flex; align-items: flex-start; gap: 11px; }
.pai-guide-icon { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; color: var(--pai-blue); background: rgba(37, 99, 235, .09); }
.pai-guide-title { margin: 0; font-size: 15px; font-weight: 700; color: var(--pai-text); }
.pai-guide-intro { margin: 4px 0 0; font-size: 12.8px; line-height: 1.65; color: var(--pai-text2); }
.pai-guide-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 15px 0 0; padding: 0; list-style: none; }
.pai-guide-step { min-width: 0; padding: 12px 13px; border-radius: 12px; background: var(--pai-layer2); }
.pai-guide-step-title { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; font-size: 12.8px; font-weight: 700; color: var(--pai-text); }
.pai-guide-num { display: grid; place-items: center; flex: none; width: 18px; height: 18px; border-radius: 50%; font-size: 11px; color: var(--pai-blue); background: rgba(37, 99, 235, .10); }
.pai-guide-step-text { margin: 0; font-size: 12.2px; line-height: 1.65; color: var(--pai-text2); }
.pai-guide-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.pai-guide-dismiss { margin-left: auto; }
.pai-extract-status { margin-top: 14px; }
.pai-extract-status strong { color: var(--pai-text); font-weight: 650; }
.pai-extract-last { margin-top: 5px; color: var(--pai-text); overflow-wrap: anywhere; }
@media (max-width: 720px) { .pai-guide-steps { grid-template-columns: 1fr; } .pai-guide-dismiss { margin-left: 0; } }
.pai-list-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 11px; }
.pai-list-summary { color: var(--pai-text2); font-size: 12.6px; }
.pai-list-summary strong { color: var(--pai-text); font-weight: 700; }
.pai-search { display: flex; align-items: center; gap: 7px; width: min(290px, 100%); height: 35px; padding: 0 11px; border-radius: 10px; border: 1px solid var(--pai-border); background: var(--pai-layer); color: var(--pai-text3); transition: border-color .16s ease, box-shadow .16s ease; }
.pai-search:focus-within { border-color: var(--pai-blue); box-shadow: 0 0 0 3px rgba(37, 99, 235, .10); }
.pai-search input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: none; background: transparent; color: var(--pai-text); font-size: 12.8px; }
.pai-search input::placeholder { color: var(--pai-text3); }
.pai-record { padding: 15px 17px 13px; margin-bottom: 10px; border-radius: 15px; border: 1px solid var(--pai-border); background: var(--pai-layer); transition: border-color .16s ease, box-shadow .16s ease; }
.pai-record:hover { border-color: var(--pai-border2); box-shadow: 0 8px 22px -22px rgba(24, 82, 160, .5); }
.pai-record-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.pai-record-title-wrap { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; min-width: 0; flex: 1; }
.pai-record-title { margin: 0; font-size: 14.8px; line-height: 1.5; font-weight: 700; color: var(--pai-text); overflow-wrap: anywhere; }
.pai-trust { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; color: var(--pai-green); font-size: 11.4px; font-weight: 600; padding-top: 2px; white-space: nowrap; }
.pai-record-body { margin: 8px 0 0; color: var(--pai-text); font-size: 13.6px; line-height: 1.78; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.pai-record-body.pai-open { display: block; -webkit-line-clamp: unset; overflow: visible; }
.pai-record-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
.pai-record-foot .pai-chips { margin-top: 4px; }
.pai-record-right { display: flex; align-items: center; gap: 8px; margin-left: auto; color: var(--pai-text3); font-size: 11.5px; }
.pai-text-btn { display: inline-flex; align-items: center; gap: 2px; padding: 3px 5px; border: 0; border-radius: 6px; background: transparent; color: var(--pai-blue); font-size: 11.8px; font-weight: 600; cursor: pointer; }
.pai-text-btn:hover { background: rgba(37, 99, 235, .08); }
.pai-panel { padding: 19px 20px 19px; margin-bottom: 12px; border-radius: 17px; border: 1px solid var(--pai-border); background: var(--pai-layer); }
.pai-panel-head { display: flex; align-items: flex-start; gap: 11px; margin-bottom: 13px; }
.pai-panel-icon { display: grid; place-items: center; flex: 0 0 36px; width: 36px; height: 36px; border-radius: 11px; margin-top: 1px; }
.pai-panel-title { margin: 0; font-size: 15px; line-height: 1.45; font-weight: 700; color: var(--pai-text); }
.pai-panel-desc { margin: 3px 0 0; font-size: 12.6px; line-height: 1.6; color: var(--pai-text2); }
.pai-info-list { display: flex; flex-direction: column; }
.pai-info-row { display: flex; align-items: flex-start; gap: 12px; padding: 9px 0; border-top: 1px solid var(--pai-border); font-size: 12.8px; line-height: 1.65; }
.pai-info-row:first-child { border-top: 0; padding-top: 3px; }
.pai-info-label { flex: 0 0 68px; color: var(--pai-text3); font-size: 12px; padding-top: 1px; white-space: nowrap; }
.pai-info-value { flex: 1; min-width: 0; color: var(--pai-text2); overflow-wrap: anywhere; }
.pai-info-strong { color: var(--pai-text); font-weight: 600; }
.pai-inline-ok { display: inline-flex; align-items: flex-start; gap: 4px; color: var(--pai-green); font-weight: 600; }
.pai-inline-ok svg { flex: 0 0 auto; margin-top: 2px; }
.pai-code { display: inline-block; max-width: 100%; padding: 3px 7px; border-radius: 6px; background: var(--pai-layer2); border: 1px solid var(--pai-border); color: var(--pai-text); font-family: "Cascadia Code", Consolas, "SFMono-Regular", monospace; font-size: 11.8px; line-height: 1.6; overflow-wrap: anywhere; }
.pai-warn-box { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 11px; background: rgba(245, 158, 11, .095); border: 1px solid rgba(245, 158, 11, .21); color: var(--pai-amber); font-size: 12.5px; line-height: 1.65; }
.pai-warn-box svg { flex: 0 0 auto; margin-top: 2px; }
.pai-export-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 13px; }
.pai-export-note { color: var(--pai-text3); font-size: 11.8px; line-height: 1.55; }
.pai-confirm { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; width: 100%; padding: 11px 12px; border-radius: 11px; background: var(--pai-layer2); border: 1px solid var(--pai-border); }
.pai-confirm-text { color: var(--pai-text); font-size: 12.7px; line-height: 1.6; }
.pai-confirm-buttons { display: flex; gap: 8px; flex-wrap: wrap; margin-left: auto; }
.pai-export-result { display: flex; align-items: flex-start; gap: 9px; margin-top: 12px; padding: 11px 12px; border-radius: 11px; background: rgba(16, 185, 129, .085); border: 1px solid rgba(16, 185, 129, .22); color: var(--pai-green); font-size: 12.5px; line-height: 1.65; }
.pai-export-result svg { flex: 0 0 auto; margin-top: 2px; }
.pai-export-result .pai-code { display: block; margin-top: 5px; width: fit-content; color: var(--pai-text); }
.pai-loadcard { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 11px; min-height: 240px; padding: 28px; border-radius: 17px; border: 1px solid var(--pai-border); background: var(--pai-layer); text-align: center; }
.pai-loader { width: 30px; height: 30px; border-radius: 50%; border: 3px solid rgba(37, 99, 235, .16); border-top-color: var(--pai-blue); animation: pai-spin .9s linear infinite; }
.pai-loadcard-title { font-size: 14px; font-weight: 650; color: var(--pai-text); }
.pai-loadcard-desc { max-width: 520px; font-size: 12.5px; line-height: 1.65; color: var(--pai-text2); overflow-wrap: anywhere; }
.pai-loadcard .pai-btn { margin-top: 4px; }
.pai-footer { display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 18px; color: var(--pai-text3); font-size: 11.3px; letter-spacing: .01em; }
.pai-toolbar-actions { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
.pai-add-btn { height: 31px; padding: 0 11px; margin-bottom: 6px; }
.pai-filter-row { display: flex; align-items: center; justify-content: space-between; gap: 9px; flex-wrap: wrap; margin-bottom: 11px; }
.pai-filter-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pai-filter-chip { display: inline-flex; align-items: center; gap: 5px; height: 29px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--pai-border); background: transparent; color: var(--pai-text2); font-size: 12px; font-weight: 600; cursor: pointer; transition: all .15s ease; }
.pai-filter-chip:hover { color: var(--pai-text); background: var(--pai-layer2); }
.pai-filter-chip.pai-filter-on { color: var(--pai-blue); background: rgba(37, 99, 235, .10); border-color: rgba(37, 99, 235, .30); }
.pai-filter-count { opacity: .72; font-size: 11px; font-variant-numeric: tabular-nums; }
.pai-cat-about { background: rgba(37, 99, 235, .11); color: var(--pai-blue); }
.pai-cat-work { background: rgba(16, 185, 129, .12); color: var(--pai-green); }
.pai-cat-project { background: rgba(139, 92, 246, .12); color: #7c3aed; }
.pai-cat-recent { background: rgba(245, 158, 11, .14); color: var(--pai-amber); }
.pai-cat-none { background: rgba(100, 116, 139, .13); color: var(--pai-text2); }
.pai-record-actions { display: flex; align-items: center; gap: 2px; }
.pai-verify-btn { display: inline-flex; align-items: center; gap: 3px; height: 28px; padding: 0 8px; border: 0; border-radius: 8px; background: rgba(245, 158, 11, .14); color: var(--pai-amber); font-size: 11.8px; font-weight: 600; cursor: pointer; transition: all .15s ease; }
.pai-verify-btn:hover:not(:disabled) { background: rgba(245, 158, 11, .24); }
.pai-verify-btn:disabled { opacity: .55; cursor: default; }
.pai-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent; color: var(--pai-text3); cursor: pointer; transition: all .15s ease; }
.pai-icon-btn:hover { background: var(--pai-layer2); color: var(--pai-text); }
.pai-icon-btn.pai-icon-rose:hover { background: rgba(244, 63, 94, .09); color: var(--pai-rose); }
.pai-trash-card { padding: 13px 15px; margin-bottom: 9px; border-radius: 13px; border: 1px solid var(--pai-border); background: var(--pai-layer2); }
.pai-trash-title { font-size: 13.6px; font-weight: 650; color: var(--pai-text2); }
.pai-trash-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pai-btn-small { height: 29px; padding: 0 10px; font-size: 12px; border-radius: 8px; }
.pai-modal-backdrop { position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(10, 18, 35, .52); backdrop-filter: blur(3px); }
.pai-modal { width: min(720px, 100%); max-height: calc(100vh - 48px); overflow-y: auto; padding: 22px 24px 20px; border-radius: 20px; border: 1px solid var(--pai-border2); background: var(--pai-layer); box-shadow: 0 28px 70px -24px rgba(8, 20, 48, .55); color: var(--pai-text); animation: pai-rise .2s ease both; }
.pai-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.pai-modal-title { margin: 0; font-size: 19px; font-weight: 750; }
.pai-modal-desc { margin: 4px 0 0; font-size: 12.6px; line-height: 1.6; color: var(--pai-text2); }
.pai-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
.pai-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.pai-field-full { grid-column: 1 / -1; }
.pai-field-label { font-size: 12px; font-weight: 650; color: var(--pai-text2); }
.pai-field-hint { font-size: 11.3px; color: var(--pai-text3); line-height: 1.5; }
.pai-input, .pai-select, .pai-textarea { width: 100%; border: 1px solid var(--pai-border2); border-radius: 10px; background: var(--pai-layer2); color: var(--pai-text); font-size: 13.4px; line-height: 1.6; padding: 9px 11px; transition: border-color .15s ease, box-shadow .15s ease; }
.pai-input:focus, .pai-select:focus, .pai-textarea:focus { outline: none; border-color: var(--pai-blue); box-shadow: 0 0 0 3px rgba(37, 99, 235, .11); background: var(--pai-layer); }
.pai-textarea { min-height: 180px; resize: vertical; }
.pai-input::placeholder, .pai-textarea::placeholder { color: var(--pai-text3); }
.pai-form-error { margin-top: 12px; padding: 9px 11px; border-radius: 10px; background: rgba(244, 63, 94, .09); border: 1px solid rgba(244, 63, 94, .22); color: var(--pai-rose); font-size: 12.5px; line-height: 1.6; }
.pai-modal-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 17px; padding-top: 14px; border-top: 1px dashed var(--pai-border); }
.pai-banner-warn { display: flex; align-items: flex-start; gap: 8px; margin-top: 10px; padding: 9px 11px; border-radius: 10px; font-size: 12.3px; line-height: 1.6; color: var(--pai-amber); background: rgba(245, 158, 11, .085); border: 1px solid rgba(245, 158, 11, .20); }
.pai-banner-warn svg { margin-top: 2px; }
.pai-change-note { margin-top: 8px; padding: 8px 10px; border-radius: 9px; background: rgba(139, 92, 246, .07); color: var(--pai-text2); font-size: 12px; line-height: 1.55; }
@media (prefers-reduced-motion: reduce) { .pai-card, .pai-spin, .pai-loader { animation: none; } .pai-stat, .pai-btn { transition: none; } }
@media (max-width: 720px) {
  .pai-hero { align-items: flex-start; flex-direction: column; gap: 13px; padding: 21px 20px; }
  .pai-hero-side { align-items: flex-start; }
  .pai-status-row { justify-content: flex-start; }
  .pai-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .pai-diff { grid-template-columns: 1fr; }
  .pai-form-grid { grid-template-columns: 1fr; }
  .pai-toolbar { align-items: flex-start; flex-wrap: wrap; }
  .pai-modal-backdrop { padding: 12px; }
  .pai-modal { padding: 18px 16px 16px; }
  .pai-tab { padding-left: 9px; padding-right: 9px; font-size: 12.8px; }
  .pai-refresh span { display: none; }
  .pai-info-row { flex-direction: column; gap: 2px; }
  .pai-info-label { flex-basis: auto; }
  .pai-action-hint { width: 100%; }
}

/* Personal AI visual pass: quiet ocean palette, clearer hierarchy, calmer surfaces. */
.pai-root { --pai-blue:var(--dsw-alias-brand-primary,#2868a8); --pai-green:var(--dsw-alias-state-success-primary,#23866d); --pai-amber:var(--dsw-alias-state-warn-primary,#a96b20); --pai-rose:var(--dsw-alias-state-error-primary,#c64d61); max-width:940px; font-size:14.5px; line-height:1.68; padding-top:8px; }
.pai-hero { padding:21px 24px; border-radius:18px; box-shadow:0 10px 30px -27px rgba(18,73,117,.45); }
.pai-hero::before { background:radial-gradient(520px 190px at 0 0,rgba(75,159,205,.13),transparent 70%),radial-gradient(420px 180px at 100% 100%,rgba(115,184,190,.10),transparent 72%); }
.pai-hero::after { border-color:rgba(76,151,182,.055); }
.pai-logo { width:52px; height:52px; flex-basis:52px; border-radius:15px; box-shadow:0 7px 17px -12px rgba(12,65,111,.7); }
.pai-eyebrow { font-size:11px; letter-spacing:.11em; margin-bottom:3px; }
.pai-title { font-size:24px; letter-spacing:.01em; }
.pai-subtitle { font-size:13.5px; }
.pai-pill { height:26px; font-size:12px; font-weight:600; }
.pai-stats { gap:9px; margin-top:10px; }
.pai-stat { padding:11px 13px; gap:10px; border-radius:13px; box-shadow:none; }
.pai-stat:hover { transform:translateY(-1px); box-shadow:0 7px 18px -17px rgba(20,70,105,.5); }
.pai-stat-warm { background:color-mix(in srgb,var(--pai-amber) 7%,var(--pai-layer)); border-color:color-mix(in srgb,var(--pai-amber) 25%,var(--pai-border)); }
.pai-stat-icon { width:33px; height:33px; flex-basis:33px; border-radius:10px; }
.pai-stat-num { font-size:20px; }
.pai-stat-label { font-size:12.2px; }
.pai-toolbar { margin-top:15px; }
.pai-tab { font-size:13.7px; padding:10px 12px 9px; }
.pai-tab-active .pai-tab-count { background:color-mix(in srgb,var(--pai-blue) 13%,transparent); }
.pai-pane { padding-top:13px; }
.pai-card { padding:17px 19px 15px; border-radius:15px; box-shadow:0 5px 20px -20px rgba(18,66,104,.5); }
.pai-card::before { width:3px; opacity:.72; }
.pai-card-title { font-size:17px; line-height:1.5; }
.pai-origin,.pai-action-hint,.pai-hero-meta { font-size:12.2px; }
.pai-content { font-size:14.3px; line-height:1.78; }
.pai-reason { font-size:13.2px; }
.pai-diff-pane { padding:11px 13px; border-radius:10px; }
.pai-diff-label { font-size:11.5px; }
.pai-diff-title { font-size:13.7px; }
.pai-diff-body { font-size:13.2px; }
.pai-badge { height:24px; padding-inline:9px; font-size:11.7px; border-radius:7px; }
.pai-chip { height:23px; font-size:11.8px; }
.pai-btn { min-height:36px; height:36px; border-radius:9px; font-size:13.2px; }
.pai-btn-primary { background:var(--pai-blue); box-shadow:0 5px 13px -10px color-mix(in srgb,var(--pai-blue) 80%,transparent); }
.pai-btn-danger { background:#bd4358; box-shadow:0 5px 13px -10px rgba(189,67,88,.65); }
.pai-empty { padding:36px 20px 38px; border-radius:15px; }
.pai-empty-title { font-size:15.5px; }
.pai-empty-desc { font-size:13.2px; }
.pai-list-summary { font-size:13px; }
.pai-search { height:37px; }
.pai-search input { font-size:13.2px; }
.pai-record { padding:15px 17px 14px; border-radius:13px; }
.pai-record-title { font-size:15.2px; }
.pai-record-body { font-size:14px; line-height:1.75; }
.pai-record-right { font-size:12px; }
.pai-text-btn { font-size:12.3px; }
.pai-panel { padding:18px 19px; border-radius:15px; }
.pai-panel-title { font-size:15.5px; }
.pai-panel-desc { font-size:13px; }
.pai-info-row { font-size:13.2px; }
.pai-info-label { font-size:12.4px; }
.pai-code { font-size:12.2px; }
.pai-warn-box,.pai-notice,.pai-banner-warn { font-size:13px; }
.pai-modal { border-radius:17px; }
.pai-modal-title { font-size:19.5px; }
.pai-modal-desc { font-size:13px; }
.pai-field-label { font-size:12.8px; }
.pai-field-hint { font-size:11.8px; }
.pai-input,.pai-select,.pai-textarea { font-size:13.7px; }
.pai-footer { font-size:11.8px; margin-top:16px; }
.pai-cat-about { background:color-mix(in srgb,var(--pai-blue) 12%,transparent); color:var(--pai-blue); }
.pai-cat-work { background:color-mix(in srgb,var(--pai-green) 12%,transparent); color:var(--pai-green); }
.pai-cat-project { background:rgba(139,112,190,.13); color:#9875c5; }
.pai-cat-recent { background:color-mix(in srgb,var(--pai-amber) 13%,transparent); color:var(--pai-amber); }
.pai-cat-none { background:rgba(128,139,153,.13); color:var(--pai-text2); }
.pai-badge-violet,.pai-bg-violet { color:#9875c5; }
.pai-filter-chip.pai-filter-on { background:color-mix(in srgb,var(--pai-blue) 10%,var(--pai-layer)); border-color:color-mix(in srgb,var(--pai-blue) 34%,var(--pai-border)); }
.pai-icon-btn { width:31px; height:31px; }
@media (max-width:720px) { .pai-hero { padding:19px 18px; } .pai-stats { gap:8px; } }
@media (max-width:560px) {
 .pai-root { padding-top:2px; } .pai-hero { padding:17px 15px; border-radius:15px; }
 .pai-hero-main { gap:12px; } .pai-logo { width:46px; height:46px; flex-basis:46px; border-radius:13px; }
 .pai-title { font-size:22px; } .pai-subtitle { font-size:13px; }
 .pai-stats { gap:7px; } .pai-stat { padding:10px; gap:8px; }
 .pai-stat-icon { width:30px; height:30px; flex-basis:30px; }
 .pai-stat-num { font-size:19px; } .pai-stat-label { font-size:11.8px; }
 .pai-toolbar { gap:7px; } .pai-tabs { width:100%; overflow-x:auto; scrollbar-width:none; }
 .pai-tabs::-webkit-scrollbar { display:none; } .pai-tab { flex:0 0 auto; }
 .pai-toolbar-actions { width:100%; justify-content:flex-end; padding-bottom:7px; }
 .pai-add-btn,.pai-refresh { margin-bottom:0; } .pai-card { padding:15px 14px 13px; }
 .pai-card-actions { align-items:stretch; } .pai-action-buttons { width:100%; margin-left:0; }
 .pai-action-buttons .pai-btn { flex:1; padding-inline:9px; }
 .pai-record { padding:13px 13px 12px; } .pai-record-right { width:100%; justify-content:flex-end; }
 .pai-panel { padding:15px 14px; }
}


/* Memory Orbit identity: calm indigo, silver-white, and a restrained rose accent. */
.pai-root {
  --pai-blue: #756bd4;
  --pai-green: var(--dsw-alias-state-success-primary, #23866d);
  --pai-amber: var(--dsw-alias-state-warn-primary, #a96b20);
  --pai-rose: var(--dsw-alias-state-error-primary, #c64d61);
}
.pai-hero {
  border-color: color-mix(in srgb, #9188e8 25%, var(--pai-border));
  background:
    radial-gradient(ellipse at 8% 0%, color-mix(in srgb, #8c80e8 12%, transparent), transparent 58%),
    radial-gradient(ellipse at 100% 100%, color-mix(in srgb, #f0a9c8 10%, transparent), transparent 52%),
    var(--pai-layer);
}
.pai-hero::before {
  background:
    radial-gradient(300px 180px at 3% 0%, rgba(143,130,231,.13), transparent 72%),
    radial-gradient(280px 180px at 100% 100%, rgba(241,170,202,.10), transparent 72%);
}
.pai-hero::after {
  width: 190px; height: 190px; right: -68px; bottom: -108px;
  border: 1px solid rgba(177,166,245,.18);
  box-shadow: 0 0 0 13px rgba(177,166,245,.035), 0 0 0 28px rgba(177,166,245,.025);
}
.pai-logo {
  border: 1px solid rgba(220,216,255,.22);
  box-shadow: 0 8px 24px -12px rgba(75,64,147,.72), 0 0 0 4px rgba(133,121,220,.07);
}
.pai-eyebrow { color: #8177dc; }
.pai-stat-icon.pai-bg-blue,
.pai-stat-icon.pai-bg-violet,
.pai-stat-icon.pai-bg-sky { color: #8278dc; background: rgba(130,120,220,.12); }
.pai-stat-icon.pai-bg-green { color: var(--pai-green); }
.pai-stat-icon.pai-bg-amber { color: var(--pai-amber); }
.pai-stat-icon.pai-bg-rose { color: var(--pai-rose); }
.pai-tab-active { color: var(--pai-blue); border-bottom-color: #a59bec; }
.pai-tab-active .pai-tab-count { background: rgba(130,120,220,.14); }
.pai-btn-primary { background: linear-gradient(135deg, #766bd5, #655bbd); }
.pai-btn-primary:hover:not(:disabled) { filter: brightness(1.07); }
.pai-search:focus-within { border-color: #8e84df; box-shadow: 0 0 0 3px rgba(130,120,220,.12); }
.pai-empty-icon { color: #8278dc; background: rgba(130,120,220,.12); }
.pai-cat-about,.pai-cat-work,.pai-cat-project,.pai-cat-recent,.pai-cat-none {
  background: rgba(130,120,220,.09); color: var(--pai-text2);
}
.pai-badge-violet,.pai-bg-violet { color: #8278dc; }
.pai-filter-chip.pai-filter-on {
  background: rgba(130,120,220,.10);
  border-color: rgba(130,120,220,.34);
}
.pai-card-blue::before { background: #8b80df; }
.pai-card-amber::before { background: #d5a66e; }
.pai-card-rose::before { background: #c96a83; }
.pai-diff-new { background: rgba(72,151,124,.055); border-color: rgba(72,151,124,.18); }
.pai-hero-meta { letter-spacing: .01em; }
.pai-footer { color: var(--pai-text3); }
.pai-root.pai-inline-root { width: 100%; max-width: none; margin: 10px 0 0; padding: 0; }
.pai-inline-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0 0 7px 2px; color: var(--pai-text2); font-size: 12px; font-weight: 650; line-height: 1.5; }
.pai-inline-head > svg { color: #756bc4; flex: 0 0 auto; }
.pai-inline-sub { color: var(--pai-text3); font-weight: 400; }
.pai-inline-root .pai-notice { margin-top: 0; }
@media (prefers-reduced-motion: reduce) {
  .pai-stat:hover { transform: none; }
}

/* ── Celestial Atelier · settings page ─────────────────────────────
   The notebook is a quiet place at night: deep indigo paper, moonlit
   type, tiny rose stars. Inline confirmation cards keep their compact
   DSH-native look; this layer is only for the full settings page. */
.pai-root:not(.pai-inline-root) {
  --pai-blue: #6658d9;
  --pai-violet: #8371e9;
  --pai-layer: #fcfbff;
  --pai-layer2: #f4f2fb;
  --pai-border: rgba(92, 78, 178, .14);
  --pai-border2: rgba(92, 78, 178, .24);
  --pai-text: #171a38;
  --pai-text2: #555b7d;
  --pai-text3: #888aa7;
  max-width: 986px;
  padding: 6px 2px 34px;
}
.pai-root:not(.pai-inline-root) .pai-hero {
  padding: 28px 30px 53px;
  border-radius: 26px;
  border: 1px solid rgba(190, 176, 255, .23);
  color: #fff;
  background:
    radial-gradient(420px 230px at 92% -6%, rgba(255, 139, 194, .24), transparent 72%),
    radial-gradient(430px 240px at 2% 118%, rgba(74, 174, 255, .19), transparent 72%),
    linear-gradient(118deg, #0d1231 0%, #171640 38%, #2b2168 73%, #3a2875 100%);
  box-shadow:
    0 34px 64px -40px rgba(20, 14, 76, .9),
    0 5px 18px -12px rgba(30, 24, 97, .42),
    inset 0 1px 0 rgba(255, 255, 255, .16);
}
.pai-root:not(.pai-inline-root) .pai-hero::before {
  background:
    radial-gradient(circle at 47% 23%, rgba(255, 255, 255, .85) 0 1.1px, transparent 1.9px),
    radial-gradient(circle at 56% 39%, rgba(191, 204, 255, .7) 0 1px, transparent 1.7px),
    radial-gradient(circle at 64% 17%, rgba(255, 255, 255, .55) 0 1px, transparent 1.7px),
    radial-gradient(circle at 73% 29%, rgba(255, 207, 232, .75) 0 1.2px, transparent 2px),
    radial-gradient(circle at 82% 11%, rgba(255, 255, 255, .65) 0 1.5px, transparent 2.3px),
    radial-gradient(circle at 89% 65%, rgba(186, 206, 255, .55) 0 1px, transparent 1.8px),
    radial-gradient(circle at 43% 77%, rgba(255, 255, 255, .42) 0 1px, transparent 1.8px),
    radial-gradient(420px 220px at 5% 0%, rgba(110, 91, 237, .23), transparent 72%),
    radial-gradient(460px 230px at 100% 100%, rgba(255, 136, 190, .14), transparent 74%);
}
.pai-root:not(.pai-inline-root) .pai-hero::after {
  width: 470px; height: 174px; right: -105px; top: 38px; bottom: auto; border-radius: 50%;
  border: 1px solid rgba(220, 210, 255, .22);
  box-shadow:
    0 0 0 26px rgba(186, 169, 255, .055),
    0 0 0 60px rgba(186, 169, 255, .028),
    inset 0 0 44px rgba(191, 174, 255, .06);
  transform: rotate(-22deg);
}
.pai-root:not(.pai-inline-root) .pai-hero-main { gap: 18px; align-items: flex-start; }
.pai-root:not(.pai-inline-root) .pai-logo {
  width: 66px; height: 66px; flex-basis: 66px; border-radius: 21px;
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, .24),
    0 20px 34px -16px rgba(2, 4, 27, .85),
    0 0 34px rgba(149, 131, 255, .28);
}
.pai-root:not(.pai-inline-root) .pai-hero-copy { padding-top: 1px; }
.pai-root:not(.pai-inline-root) .pai-eyebrow {
  margin-bottom: 6px; color: #c9c0ff; opacity: 1; font-size: 10.8px; letter-spacing: .17em;
}
.pai-root:not(.pai-inline-root) .pai-title {
  color: #fff; font-size: 29px; font-weight: 780; line-height: 1.18; letter-spacing: -.022em;
  text-shadow: 0 2px 20px rgba(14, 10, 55, .3);
}
.pai-root:not(.pai-inline-root) .pai-subtitle {
  max-width: 545px; margin-top: 8px; color: rgba(230, 229, 255, .78); font-size: 13.6px; line-height: 1.68;
}
.pai-root:not(.pai-inline-root) .pai-hero-side { gap: 10px; padding-top: 2px; }
.pai-root:not(.pai-inline-root) .pai-pill {
  height: 29px; padding: 0 12px; font-size: 11.6px; letter-spacing: .01em;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .15), 0 7px 16px -12px rgba(0, 0, 30, .8);
}
.pai-root:not(.pai-inline-root) .pai-pill-blue { color: #d6d0ff; background: rgba(150, 133, 255, .16); border-color: rgba(181, 166, 255, .26); }
.pai-root:not(.pai-inline-root) .pai-pill-ok { color: #9ce9d4; background: rgba(54, 208, 174, .12); border-color: rgba(96, 225, 194, .21); }
.pai-root:not(.pai-inline-root) .pai-pill-demo { color: #ffe1a4; background: rgba(255, 195, 99, .13); border-color: rgba(255, 210, 127, .22); }
.pai-root:not(.pai-inline-root) .pai-hero-meta { color: rgba(209, 208, 240, .58); font-size: 11.4px; }
.pai-root:not(.pai-inline-root) .pai-stats {
  position: relative; z-index: 2; margin: -25px 22px 0; gap: 11px;
}
.pai-root:not(.pai-inline-root) .pai-stat {
  min-height: 76px; padding: 14px 15px; gap: 11px; border-radius: 18px;
  border: 1px solid rgba(108, 94, 191, .13);
  background: color-mix(in srgb, var(--pai-layer) 96%, transparent);
  box-shadow:
    0 20px 36px -25px rgba(25, 19, 85, .5),
    0 2px 5px -1px rgba(29, 23, 82, .05),
    inset 0 1px 0 rgba(255, 255, 255, .9);
}
.pai-root:not(.pai-inline-root) .pai-stat:hover {
  transform: translateY(-2px);
  box-shadow: 0 24px 38px -24px rgba(25, 19, 85, .55), 0 3px 7px -1px rgba(29, 23, 82, .06);
}
.pai-root:not(.pai-inline-root) .pai-stat-warm {
  border-color: rgba(218, 153, 72, .25);
  background: linear-gradient(133deg, #fff8ed 0%, #fffdfb 57%, #f9f6ff 100%);
}
.pai-root:not(.pai-inline-root) .pai-stat-icon {
  width: 41px; height: 41px; flex-basis: 41px; border-radius: 13px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .72);
}
.pai-root:not(.pai-inline-root) .pai-stat-icon.pai-bg-amber { color: #b5711e; background: linear-gradient(140deg, #ffefd7, #ffe4be); }
.pai-root:not(.pai-inline-root) .pai-stat-icon.pai-bg-green { color: #138a72; background: linear-gradient(140deg, #e1f8ef, #cff1e5); }
.pai-root:not(.pai-inline-root) .pai-stat-icon.pai-bg-rose { color: #b34a67; background: linear-gradient(140deg, #ffe8ee, #ffdae4); }
.pai-root:not(.pai-inline-root) .pai-stat-icon.pai-bg-violet { color: #6953d3; background: linear-gradient(140deg, #eeeaff, #e2dcff); }
.pai-root:not(.pai-inline-root) .pai-stat-num { font-size: 24px; font-weight: 780; letter-spacing: -.035em; color: #141c3a; }
.pai-root:not(.pai-inline-root) .pai-stat-label { margin-top: 2px; color: #6e7495; font-size: 12px; letter-spacing: .01em; }
.pai-root:not(.pai-inline-root) .pai-toolbar {
  margin-top: 19px; padding: 6px 7px; gap: 14px; border: 1px solid rgba(102, 88, 191, .12); border-radius: 16px;
  background: color-mix(in srgb, var(--pai-layer) 90%, #efecff);
  box-shadow: 0 14px 32px -29px rgba(24, 18, 80, .46), inset 0 1px 0 rgba(255, 255, 255, .75);
}
.pai-root:not(.pai-inline-root) .pai-tabs { gap: 3px; padding: 0; }
.pai-root:not(.pai-inline-root) .pai-tab {
  height: 37px; padding: 0 13px; margin: 0; border: 0; border-radius: 11px;
  color: #666b8c; font-size: 13.3px; font-weight: 680; transition: color .16s ease, background .16s ease, box-shadow .16s ease;
}
.pai-root:not(.pai-inline-root) .pai-tab:hover { color: #262c54; background: rgba(109, 94, 205, .07); }
.pai-root:not(.pai-inline-root) .pai-tab-active,
.pai-root:not(.pai-inline-root) .pai-tab-active:hover {
  color: #fff; background: linear-gradient(135deg, #7b6ce8, #5d50c9);
  box-shadow: 0 10px 19px -12px rgba(73, 55, 183, .86), inset 0 1px 0 rgba(255, 255, 255, .22);
}
.pai-root:not(.pai-inline-root) .pai-tab-count {
  min-width: 21px; height: 20px; border-radius: 7px; color: #6d6c97; background: rgba(103, 90, 194, .09);
  font-size: 10.8px; font-weight: 740;
}
.pai-root:not(.pai-inline-root) .pai-tab-amber { color: #a16b2e; background: rgba(236, 170, 82, .12); }
.pai-root:not(.pai-inline-root) .pai-tab-active .pai-tab-count { color: #fff; background: rgba(255, 255, 255, .2); }
.pai-root:not(.pai-inline-root) .pai-tab-amber .pai-tab-count { color: #a36521; background: rgba(232, 156, 54, .18); }
.pai-root:not(.pai-inline-root) .pai-tab-amber.pai-tab-active .pai-tab-count { color: #fff; background: rgba(255, 255, 255, .22); }
.pai-root:not(.pai-inline-root) .pai-toolbar-actions { gap: 6px; }
.pai-root:not(.pai-inline-root) .pai-btn {
  height: 37px; padding: 0 15px; border-radius: 11px; font-size: 12.8px; font-weight: 690; letter-spacing: .005em;
}
.pai-root:not(.pai-inline-root) .pai-btn-primary {
  color: #fff; border-color: rgba(94, 76, 223, .24);
  background: linear-gradient(135deg, #7768e7, #5c4fc9);
  box-shadow: 0 11px 20px -12px rgba(75, 57, 192, .82), inset 0 1px 0 rgba(255, 255, 255, .24);
}
.pai-root:not(.pai-inline-root) .pai-btn-primary:hover:not(:disabled) { filter: brightness(1.05); box-shadow: 0 13px 23px -12px rgba(75, 57, 192, .88), inset 0 1px 0 rgba(255, 255, 255, .25); }
.pai-root:not(.pai-inline-root) .pai-refresh { height: 35px; padding: 0 10px; margin: 0; border-radius: 10px; color: #73789a; font-size: 12px; }
.pai-root:not(.pai-inline-root) .pai-refresh:hover:not(:disabled) { color: #333961; background: color-mix(in srgb, var(--pai-layer) 80%, #ebe8ff); }
.pai-root:not(.pai-inline-root) .pai-pane { padding-top: 19px; }
.pai-root:not(.pai-inline-root) .pai-pane-intro {
  display: flex; align-items: center; gap: 12px; margin: 0 2px 16px; padding: 1px 1px;
}
.pai-root:not(.pai-inline-root) .pai-pane-intro-mark {
  display: grid; place-items: center; flex: 0 0 41px; width: 41px; height: 41px; border-radius: 13px;
  color: #6556d1; background: linear-gradient(140deg, #eeeaff, #e3ddff);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .8), 0 9px 18px -15px rgba(63, 44, 168, .65);
}
.pai-root:not(.pai-inline-root) .pai-pane-intro-title { color: #1a1e42; font-size: 18px; font-weight: 760; line-height: 1.35; letter-spacing: -.018em; }
.pai-root:not(.pai-inline-root) .pai-pane-intro-desc { margin-top: 3px; color: #777b9b; font-size: 12.7px; line-height: 1.55; }
.pai-root:not(.pai-inline-root) .pai-pending-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; align-items: start;
}
.pai-root:not(.pai-inline-root) .pai-pending-column { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.pai-root:not(.pai-inline-root) .pai-pending-grid .pai-card { width: 100%; min-width: 0; margin-bottom: 0; }
.pai-root:not(.pai-inline-root) .pai-card {
  padding: 19px 19px 17px; border-radius: 20px;
  border: 1px solid rgba(96, 82, 183, .14);
  background: linear-gradient(148deg, var(--pai-layer) 0%, color-mix(in srgb, var(--pai-layer) 94%, #ece9ff) 100%);
  box-shadow:
    0 18px 36px -30px rgba(26, 19, 89, .58),
    0 2px 6px -4px rgba(28, 22, 82, .08),
    inset 0 1px 0 rgba(255, 255, 255, .82);
}
.pai-root:not(.pai-inline-root) .pai-card::before { left: 0; top: 20px; bottom: 20px; width: 3px; border-radius: 0 5px 5px 0; opacity: 1; }
.pai-root:not(.pai-inline-root) .pai-card-blue::before { background: linear-gradient(180deg, #9a8af4, #5e51d5); }
.pai-root:not(.pai-inline-root) .pai-card-amber::before { background: linear-gradient(180deg, #f7c786, #e4a055); }
.pai-root:not(.pai-inline-root) .pai-card-rose::before { background: linear-gradient(180deg, #f3a3b7, #da708b); }
.pai-root:not(.pai-inline-root) .pai-card-top { gap: 8px; }
.pai-root:not(.pai-inline-root) .pai-badges { gap: 5px; }
.pai-root:not(.pai-inline-root) .pai-badge {
  height: 26px; padding: 0 9px; gap: 5px; border-radius: 8px; font-size: 11.5px; font-weight: 690; letter-spacing: .012em;
}
.pai-root:not(.pai-inline-root) .pai-badge-blue { color: #554ac4; background: #eeebff; }
.pai-root:not(.pai-inline-root) .pai-badge-green { color: #0e7a69; background: #e1f6ef; }
.pai-root:not(.pai-inline-root) .pai-badge-amber { color: #9e641e; background: #fff1dc; }
.pai-root:not(.pai-inline-root) .pai-badge-rose { color: #b04a66; background: #ffe8ee; }
.pai-root:not(.pai-inline-root) .pai-badge-violet { color: #6e50c3; background: #f0eaff; }
.pai-root:not(.pai-inline-root) .pai-badge-sky { color: #166f9d; background: #e4f4fb; }
.pai-root:not(.pai-inline-root) .pai-badge-slate { color: #68718e; background: #eef0f7; }
.pai-root:not(.pai-inline-root) .pai-badge-quiet { color: #7c819e; background: transparent; border: 1px solid rgba(95, 84, 172, .17); }
.pai-root:not(.pai-inline-root) .pai-card .pai-badge.pai-cat-about { color: #b04868; background: #ffe8ef; }
.pai-root:not(.pai-inline-root) .pai-card .pai-badge.pai-cat-work { color: #0e7a69; background: #e1f6ef; }
  .pai-root:not(.pai-inline-root) .pai-card .pai-badge.pai-cat-project { color: #5d4fc6; background: #eeebff; }
  .pai-root:not(.pai-inline-root) .pai-card .pai-badge.pai-cat-recent { color: #98631f; background: #fff0db; }
  .pai-root:not(.pai-inline-root) .pai-card .pai-badge.pai-cat-none { color: #68718e; background: #eef0f7; }
.pai-root:not(.pai-inline-root) .pai-origin { color: #8589a4; font-size: 11.6px; }
.pai-root:not(.pai-inline-root) .pai-origin strong { color: #646b8e; }
.pai-root:not(.pai-inline-root) .pai-card-title { margin-top: 11px; color: #171c3c; font-size: 16.4px; font-weight: 750; line-height: 1.48; letter-spacing: -.012em; }
.pai-root:not(.pai-inline-root) .pai-reason {
  margin-top: 12px; padding: 10px 12px; gap: 10px; border-radius: 12px;
  background: color-mix(in srgb, var(--pai-layer2) 72%, var(--pai-layer));
  color: #696e8e; font-size: 12.4px; line-height: 1.65;
}
.pai-root:not(.pai-inline-root) .pai-reason-label { color: #8b8eaa; font-size: 10.9px; letter-spacing: .065em; }
.pai-root:not(.pai-inline-root) .pai-content { margin-top: 12px; color: #303654; font-size: 14.2px; line-height: 1.82; }
.pai-root:not(.pai-inline-root) .pai-chips { margin-top: 12px; gap: 6px; }
.pai-root:not(.pai-inline-root) .pai-chip {
  height: 24px; padding: 0 8px; border-radius: 7px; color: #747897; background: #f3f1fa; font-size: 11.35px;
}
.pai-root:not(.pai-inline-root) .pai-chip-project { color: #5a52c7; background: #efedff; }
.pai-root:not(.pai-inline-root) .pai-diff { gap: 9px; margin-top: 12px; }
.pai-root:not(.pai-inline-root) .pai-diff-pane { padding: 11px 12px 12px; border-radius: 13px; font-size: 12.9px; line-height: 1.72; }
.pai-root:not(.pai-inline-root) .pai-diff-old { color: #6e7391; background: #f5f4fa; border-color: rgba(96, 84, 170, .10); }
.pai-root:not(.pai-inline-root) .pai-diff-new { background: rgba(42, 170, 137, .065); border-color: rgba(42, 160, 132, .19); }
.pai-root:not(.pai-inline-root) .pai-forget-box { margin-top: 12px; border-radius: 15px; }
.pai-root:not(.pai-inline-root) .pai-card-actions {
  margin-top: 16px; padding-top: 2px; gap: 9px; align-items: center;
}
  .pai-root:not(.pai-inline-root) .pai-action-hint { color: #898ca8; font-size: 12.2px; line-height: 1.55; }
  .pai-root:not(.pai-inline-root) .pai-action-buttons { gap: 7px; }
  .pai-root:not(.pai-inline-root) .pai-action-buttons .pai-btn { min-width: 68px; padding: 0 13px; }
.pai-root:not(.pai-inline-root) .pai-btn-ghost {
  color: #5f6688; background: color-mix(in srgb, var(--pai-layer) 82%, #f0eefb);
  border-color: rgba(95, 84, 172, .17); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .66);
}
.pai-root:not(.pai-inline-root) .pai-btn-ghost:hover:not(:disabled) { color: #343b62; background: #f0eff8; border-color: rgba(95, 84, 172, .25); }
.pai-root:not(.pai-inline-root) .pai-btn-danger {
  color: #fff; border-color: rgba(191, 73, 103, .35);
  background: linear-gradient(135deg, #df6c87, #c84e6b);
  box-shadow: 0 10px 18px -12px rgba(179, 52, 83, .78), inset 0 1px 0 rgba(255, 255, 255, .25);
}
.pai-root:not(.pai-inline-root) .pai-btn-danger:hover:not(:disabled) { filter: brightness(1.04); }
.pai-root:not(.pai-inline-root) .pai-list-head { margin: 1px 2px 14px; color: #737796; font-size: 12.8px; }
.pai-root:not(.pai-inline-root) .pai-search {
  height: 39px; padding: 0 13px; gap: 8px; border-radius: 13px; border: 1px solid rgba(94, 82, 178, .16);
  background: color-mix(in srgb, var(--pai-layer) 94%, transparent);
  box-shadow: 0 9px 20px -20px rgba(21, 17, 77, .55), inset 0 1px 0 rgba(255, 255, 255, .75);
  transition: border-color .16s ease, box-shadow .16s ease;
}
.pai-root:not(.pai-inline-root) .pai-search:focus-within { border-color: rgba(103, 87, 214, .5); box-shadow: 0 0 0 4px rgba(109, 92, 220, .1); }
  .pai-root:not(.pai-inline-root) .pai-search input { font-size: 13px; color: #2f3658; }
  .pai-root:not(.pai-inline-root) .pai-filter-row { gap: 9px; margin: 0 0 15px; }
  .pai-root:not(.pai-inline-root) .pai-filter-chips { gap: 7px; }
  .pai-root:not(.pai-inline-root) .pai-filter-chip {
    height: 30px; padding: 0 12px; border-radius: 10px; gap: 6px; color: #717696;
    background: color-mix(in srgb, var(--pai-layer) 90%, transparent); border-color: rgba(96, 84, 173, .13); font-size: 12px;
  }
  .pai-root:not(.pai-inline-root) .pai-filter-chip:hover { color: #333a63; border-color: rgba(96, 84, 173, .23); background: var(--pai-layer); }
  .pai-root:not(.pai-inline-root) .pai-filter-chip.pai-filter-on,
  .pai-root:not(.pai-inline-root) .pai-filter-chip.pai-filter-on:hover { color: #594ec9; border-color: rgba(105, 90, 215, .24); background: #eeecff; font-weight: 700; }
  .pai-root:not(.pai-inline-root) .pai-filter-count { color: #777b9a; }
  .pai-root:not(.pai-inline-root) .pai-filter-chip.pai-filter-on .pai-filter-count { color: #5d51c9; opacity: 1; }
.pai-root:not(.pai-inline-root) .pai-record {
  position: relative; padding: 19px 21px 17px; margin-bottom: 13px; border-radius: 19px;
  border: 1px solid rgba(96, 82, 180, .13);
  background: linear-gradient(148deg, var(--pai-layer) 0%, color-mix(in srgb, var(--pai-layer) 95%, #efedff) 100%);
  box-shadow: 0 15px 33px -30px rgba(26, 20, 88, .55), 0 2px 5px -4px rgba(29, 23, 82, .07), inset 0 1px 0 rgba(255, 255, 255, .82);
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.pai-root:not(.pai-inline-root) .pai-record::before {
  content: ""; position: absolute; left: 21px; top: 0; width: 33px; height: 3px; border-radius: 0 0 4px 4px;
  background: linear-gradient(90deg, #8273e8, #c8baff); opacity: .9;
}
.pai-root:not(.pai-inline-root) .pai-record:hover {
  transform: translateY(-2px); border-color: rgba(105, 90, 205, .23);
  box-shadow: 0 23px 41px -30px rgba(26, 20, 88, .58), 0 3px 8px -4px rgba(29, 23, 82, .08), inset 0 1px 0 rgba(255, 255, 255, .84);
}
  .pai-root:not(.pai-inline-root) .pai-record-head { align-items: flex-start; gap: 9px; }
  .pai-root:not(.pai-inline-root) .pai-record-title-wrap { align-items: center; gap: 7px; row-gap: 6px; }
  .pai-root:not(.pai-inline-root) .pai-record-title { color: #171c3c; font-size: 15.8px; font-weight: 750; line-height: 1.5; letter-spacing: -.008em; }
  .pai-root:not(.pai-inline-root) .pai-record-body { margin-top: 8px; color: #4c5371; font-size: 13.9px; line-height: 1.8; }
  .pai-root:not(.pai-inline-root) .pai-record-foot { margin-top: 11px; gap: 9px; align-items: flex-end; }
  .pai-root:not(.pai-inline-root) .pai-record .pai-chip { height: 23px; font-size: 11.2px; }
  .pai-root:not(.pai-inline-root) .pai-record-right { color: #979ab1; font-size: 11.45px; }
  .pai-root:not(.pai-inline-root) .pai-text-btn { color: #584dc3; border-radius: 8px; }
  .pai-root:not(.pai-inline-root) .pai-text-btn:hover { background: #eeecff; }
  .pai-root:not(.pai-inline-root) .pai-verify-btn { color: #98631f; background: #fff0db; border-radius: 9px; }
  .pai-root:not(.pai-inline-root) .pai-verify-btn:hover:not(:disabled) { background: #ffe6c4; }
  .pai-root:not(.pai-inline-root) .pai-record-actions { opacity: .68; transition: opacity .16s ease; gap: 1px; }
  .pai-root:not(.pai-inline-root) .pai-record:hover .pai-record-actions,
  .pai-root:not(.pai-inline-root) .pai-record:focus-within .pai-record-actions { opacity: 1; }
  .pai-root:not(.pai-inline-root) .pai-icon-btn { width: 31px; height: 31px; border-radius: 9px; color: #8b8fa9; border: 1px solid transparent; }
  .pai-root:not(.pai-inline-root) .pai-icon-btn:hover:not(:disabled) { color: #584dc3; background: #eeecff; border-color: rgba(104, 89, 207, .12); }
  .pai-root:not(.pai-inline-root) .pai-icon-btn.pai-icon-rose:hover:not(:disabled) { color: #bd4865; background: #ffeaf0; border-color: rgba(200, 78, 107, .13); }
.pai-root:not(.pai-inline-root) .pai-panel {
  padding: 21px 22px 20px; margin-bottom: 14px; border-radius: 20px;
  border: 1px solid rgba(96, 82, 180, .13);
  background: linear-gradient(148deg, var(--pai-layer) 0%, color-mix(in srgb, var(--pai-layer) 95%, #efedff) 100%);
  box-shadow: 0 18px 35px -31px rgba(25, 19, 88, .54), 0 2px 5px -4px rgba(29, 23, 82, .07), inset 0 1px 0 rgba(255, 255, 255, .82);
}
.pai-root:not(.pai-inline-root) .pai-panel-head { margin-bottom: 16px; gap: 11px; align-items: center; }
.pai-root:not(.pai-inline-root) .pai-panel-icon {
  width: 41px; height: 41px; flex-basis: 41px; border-radius: 13px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .78);
}
.pai-root:not(.pai-inline-root) .pai-panel-icon.pai-bg-blue { color: #6455d2; background: linear-gradient(140deg, #eeeaff, #e2dcff); }
.pai-root:not(.pai-inline-root) .pai-panel-icon.pai-bg-violet { color: #6553d4; background: linear-gradient(140deg, #ece9ff, #ded8ff); }
.pai-root:not(.pai-inline-root) .pai-panel-icon.pai-bg-rose { color: #b54c6b; background: linear-gradient(140deg, #ffe9ef, #ffdce6); }
.pai-root:not(.pai-inline-root) .pai-panel-title { color: #1b2043; font-size: 16.5px; font-weight: 760; letter-spacing: -.01em; }
.pai-root:not(.pai-inline-root) .pai-panel-desc { margin-top: 4px; color: #757a99; font-size: 12.8px; line-height: 1.65; }
.pai-root:not(.pai-inline-root) .pai-info-row { padding: 11px 0; border-top-color: rgba(96, 84, 173, .095); gap: 15px; }
.pai-root:not(.pai-inline-root) .pai-info-label { flex-basis: 82px; color: #9295ae; font-size: 12.1px; }
.pai-root:not(.pai-inline-root) .pai-info-value { color: #4f5777; font-size: 12.7px; line-height: 1.72; }
.pai-root:not(.pai-inline-root) .pai-code {
  padding: 4px 9px; border-radius: 7px; color: #4d4a87; background: #f0effa; border: 1px solid rgba(95, 84, 172, .11);
  font-size: 11.9px;
}
  .pai-root:not(.pai-inline-root) .pai-inline-ok { color: #138b77; }
.pai-root:not(.pai-inline-root) .pai-warn-box {
  margin-top: 13px; padding: 11px 13px; border-radius: 12px; color: #986326;
  background: linear-gradient(120deg, #fff8ec, #fffbf5); border-color: rgba(218, 163, 87, .25); font-size: 12.5px; line-height: 1.68;
}
.pai-root:not(.pai-inline-root) .pai-export-row { margin-top: 15px; gap: 12px; align-items: center; }
.pai-root:not(.pai-inline-root) .pai-export-note { color: #8a8ea9; font-size: 12px; }
.pai-root:not(.pai-inline-root) .pai-confirm { padding: 12px 14px; border-radius: 14px; font-size: 12.6px; border-color: rgba(95, 84, 172, .14); background: color-mix(in srgb, var(--pai-layer2) 74%, var(--pai-layer)); }
.pai-root:not(.pai-inline-root) .pai-empty {
  padding: 22px; border-radius: 17px; border: 1px dashed rgba(100, 86, 188, .23);
  background: color-mix(in srgb, var(--pai-layer) 84%, transparent); color: #8589a5; font-size: 12.8px;
}
.pai-root:not(.pai-inline-root) .pai-footer {
  display: flex; align-items: center; justify-content: center; gap: 7px; margin-top: 19px; color: #999ab4; font-size: 11.6px; letter-spacing: .015em;
}
.pai-root:not(.pai-inline-root) .pai-modal { border-radius: 22px; border-color: rgba(96, 82, 180, .18); box-shadow: 0 34px 80px -28px rgba(15, 11, 53, .5); }
.pai-root:not(.pai-inline-root) .pai-modal-head { padding: 22px 23px 15px; }
.pai-root:not(.pai-inline-root) .pai-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 17px 3px; border-top: 1px solid rgba(100, 86, 188, .11); }
.pai-root:not(.pai-inline-root) .pai-setting-row:first-child { border-top: 0; padding-top: 7px; }
.pai-root:not(.pai-inline-root) .pai-setting-row.pai-setting-nested { margin-left: 18px; padding-left: 17px; border-left: 2px solid rgba(100, 86, 188, .15); border-top: 0; }
.pai-root:not(.pai-inline-root) .pai-setting-copy { min-width: 0; }
.pai-root:not(.pai-inline-root) .pai-setting-title { color: var(--pai-text); font-size: 13.6px; font-weight: 650; margin-bottom: 4px; }
.pai-root:not(.pai-inline-root) .pai-setting-desc { color: var(--pai-text2); font-size: 12.3px; line-height: 1.65; }
.pai-root:not(.pai-inline-root) .pai-setting-side { flex: none; display: flex; align-items: center; gap: 10px; }
.pai-root:not(.pai-inline-root) .pai-setting-state { color: #8589a5; font-size: 11.6px; white-space: nowrap; }
.pai-root:not(.pai-inline-root) .pai-switch { position: relative; width: 44px; height: 25px; border: 0; border-radius: 999px; padding: 0; flex: none; cursor: pointer; background: #d8d9e8; box-shadow: inset 0 1px 2px rgba(38, 31, 82, .12); transition: background .16s ease; }
.pai-root:not(.pai-inline-root) .pai-switch.pai-switch-on { background: #5f54ac; }
.pai-root:not(.pai-inline-root) .pai-switch:disabled { opacity: .42; cursor: not-allowed; }
.pai-root:not(.pai-inline-root) .pai-switch-knob { position: absolute; top: 3px; left: 3px; width: 19px; height: 19px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(25, 20, 70, .25); transition: transform .16s ease; }
.pai-root:not(.pai-inline-root) .pai-switch.pai-switch-on .pai-switch-knob { transform: translateX(19px); }
.pai-root:not(.pai-inline-root) .pai-model-box { margin-top: 10px; padding: 11px 13px; border-radius: 12px; background: color-mix(in srgb, var(--pai-layer2) 68%, transparent); border: 1px solid rgba(100, 86, 188, .12); font-size: 12px; color: var(--pai-text2); }
.pai-root:not(.pai-inline-root) .pai-model-bar { height: 6px; margin-top: 8px; border-radius: 99px; background: rgba(95, 84, 172, .13); overflow: hidden; }
.pai-root:not(.pai-inline-root) .pai-model-bar > span { display: block; height: 100%; border-radius: inherit; background: #6d61bd; transition: width .25s ease; }
.pai-root:not(.pai-inline-root) .pai-setting-actions { margin-top: 9px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pai-root:not(.pai-inline-root) .pai-setting-error { color: #b04a5d; }
@media (max-width: 860px) {
  .pai-root:not(.pai-inline-root) .pai-hero { flex-direction: column; align-items: stretch; gap: 16px; padding: 24px 23px 51px; }
  .pai-root:not(.pai-inline-root) .pai-hero-side { align-items: flex-start; padding-top: 0; }
  .pai-root:not(.pai-inline-root) .pai-status-row { justify-content: flex-start; }
  .pai-root:not(.pai-inline-root) .pai-pending-grid { display: flex; flex-direction: column; gap: 14px; }
  .pai-root:not(.pai-inline-root) .pai-pending-column { display: contents; }
  .pai-root:not(.pai-inline-root) .pai-pending-grid .pai-card { order: var(--pai-i); margin-bottom: 0; }
}

/* ── Layout stabilization pass ─────────────────────────────────────
   The settings section is mounted inside a DSH pane that can be much
   narrower than the viewport, so every responsive rule below follows
   the plugin's own inline size instead of a global media query. */
.pai-root:not(.pai-inline-root) {
  --pai-layer: #fcfbff;
  --pai-layer2: #f4f2fb;
  --pai-border: rgba(92, 78, 178, .16);
  --pai-border2: rgba(92, 78, 178, .27);
  --pai-text: #171a38;
  --pai-text2: #555b7d;
  --pai-text3: #80839f;
  container-type: inline-size;
  container-name: pai;
  isolation: isolate;
  max-width: 986px;
  padding: 18px 18px 26px;
  border-radius: 24px;
  border: 1px solid rgba(92, 78, 178, .15);
  background: #f8f7fd;
  box-shadow: 0 26px 60px -42px rgba(19, 13, 68, .55), 0 4px 14px -10px rgba(25, 19, 85, .22);
}
.pai-root:not(.pai-inline-root) .pai-hero {
  flex-wrap: wrap; gap: 16px 20px; padding: 24px 26px; border-radius: 24px;
}
.pai-root:not(.pai-inline-root) .pai-hero-main {
  flex: 1 1 460px; align-items: flex-start; gap: 16px;
}
.pai-root:not(.pai-inline-root) .pai-hero-side { flex: 0 0 auto; max-width: 100%; gap: 8px; padding-top: 2px; }
.pai-root:not(.pai-inline-root) .pai-title {
  font-size: 28px; line-height: 1.25; word-break: keep-all; overflow-wrap: normal;
}
.pai-root:not(.pai-inline-root) .pai-subtitle { max-width: 620px; line-height: 1.65; }

/* Summary cards: keep them in normal flow, compact enough for the DSH pane. */
.pai-root:not(.pai-inline-root) .pai-stats { margin: 16px 0 0; gap: 10px; }
.pai-root:not(.pai-inline-root) .pai-stat {
  min-width: 0; min-height: 72px; padding: 13px 12px; gap: 9px; border-radius: 16px;
  background: #fcfbff;
}
.pai-root:not(.pai-inline-root) .pai-stat-warm {
  background: linear-gradient(133deg, #fff8ed 0%, #fffdfb 57%, #faf6ff 100%);
}
.pai-root:not(.pai-inline-root) .pai-stat-icon {
  width: 36px; height: 36px; flex-basis: 36px; border-radius: 11px;
}
.pai-root:not(.pai-inline-root) .pai-stat-num {
  font-size: 22px; font-size: clamp(16px, 3cqi, 22px); line-height: 1.25;
  white-space: nowrap; letter-spacing: -.025em;
}
.pai-root:not(.pai-inline-root) .pai-stat-label {
  margin-top: 2px; font-size: 11.6px; line-height: 1.35; white-space: normal; overflow-wrap: anywhere;
}

/* Toolbar: one baseline, no inherited bottom margins, actions never split. */
.pai-root:not(.pai-inline-root) .pai-toolbar {
  flex-wrap: nowrap; align-items: center; gap: 8px; margin-top: 16px; padding: 7px 9px;
  border-radius: 16px; background: #fcfbff;
}
.pai-root:not(.pai-inline-root) .pai-tabs {
  flex: 1 1 auto; min-width: 0; gap: 2px; overflow-x: auto; scrollbar-width: none;
}
.pai-root:not(.pai-inline-root) .pai-tabs::-webkit-scrollbar { display: none; }
.pai-root:not(.pai-inline-root) .pai-tab {
  flex: 0 0 auto; height: 36px; gap: 5px; padding: 0 10px; margin: 0; border-radius: 11px;
  font-size: 13px; white-space: nowrap;
}
.pai-root:not(.pai-inline-root) .pai-toolbar-actions {
  flex: 0 0 auto; flex-wrap: nowrap; align-items: center; justify-content: flex-end; gap: 6px; white-space: nowrap;
}
.pai-root:not(.pai-inline-root) .pai-btn { height: 36px; padding: 0 13px; white-space: nowrap; }
.pai-root:not(.pai-inline-root) .pai-add-btn,
.pai-root:not(.pai-inline-root) .pai-refresh { margin: 0; }
.pai-root:not(.pai-inline-root) .pai-refresh {
  height: 36px; padding: 0 10px; border-radius: 11px;
}

/* Settings rows: let copy wrap first, keep status + switch aligned to the title. */
.pai-root:not(.pai-inline-root) .pai-setting-row { align-items: flex-start; gap: 18px; padding: 15px 2px; }
.pai-root:not(.pai-inline-root) .pai-setting-row:first-child { padding-top: 4px; }
.pai-root:not(.pai-inline-root) .pai-setting-copy { flex: 1 1 auto; min-width: 0; }
.pai-root:not(.pai-inline-root) .pai-setting-title { margin-bottom: 3px; font-size: 13.8px; line-height: 1.5; }
.pai-root:not(.pai-inline-root) .pai-setting-desc { max-width: 660px; font-size: 12.4px; line-height: 1.7; overflow-wrap: anywhere; }
.pai-root:not(.pai-inline-root) .pai-setting-side { flex: 0 0 auto; align-self: flex-start; padding-top: 1px; gap: 9px; }
.pai-root:not(.pai-inline-root) .pai-model-box {
  background: #f4f2fb; border-color: rgba(100, 86, 188, .13); line-height: 1.65;
}
.pai-root:not(.pai-inline-root) .pai-setting-row.pai-setting-nested {
  margin-left: 16px; padding-left: 15px; border-left: 2px solid rgba(100, 86, 188, .16);
}

@container pai (max-width: 760px) {
  .pai-root:not(.pai-inline-root) .pai-hero {
    flex-direction: column; align-items: stretch; gap: 14px; padding: 23px 22px;
  }
  .pai-root:not(.pai-inline-root) .pai-hero-main { flex: 0 0 auto; align-items: flex-start; }
  .pai-root:not(.pai-inline-root) .pai-hero-side { align-items: flex-start; padding-top: 0; }
  .pai-root:not(.pai-inline-root) .pai-status-row { justify-content: flex-start; }
  .pai-root:not(.pai-inline-root) .pai-title { font-size: 27px; }
}
@container pai (max-width: 620px) {
  .pai-root:not(.pai-inline-root) .pai-toolbar { flex-wrap: wrap; }
  .pai-root:not(.pai-inline-root) .pai-tabs { flex: 1 1 100%; width: 100%; }
  .pai-root:not(.pai-inline-root) .pai-toolbar-actions { flex: 1 1 100%; justify-content: flex-end; }
  .pai-root:not(.pai-inline-root) .pai-setting-row { gap: 12px; padding: 14px 0; }
  .pai-root:not(.pai-inline-root) .pai-setting-row.pai-setting-nested { margin-left: 0; padding-left: 12px; }
}
@container pai (max-width: 520px) {
  .pai-root:not(.pai-inline-root) .pai-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pai-root:not(.pai-inline-root) .pai-hero { padding: 20px 16px; }
  .pai-root:not(.pai-inline-root) .pai-title { font-size: 24px; }
  .pai-root:not(.pai-inline-root) .pai-tab { padding: 0 8px; font-size: 12.5px; }
}

/* Markdown import lives in Data → 数据与导出, after export. */
.pai-import-box { margin-top: 12px; padding: 14px 15px; border-radius: 14px; border: 1px solid var(--pai-border); background: color-mix(in srgb, var(--pai-layer2) 72%, var(--pai-layer)); }
.pai-import-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; margin-top: 12px; }
.pai-import-input { display: none; }
.pai-import-hint { color: var(--pai-text3); font-size: 11.9px; line-height: 1.65; }
.pai-import-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-bottom: 9px; font-size: 12.4px; color: var(--pai-text2); }
.pai-import-count { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; font-size: 11.7px; font-weight: 650; white-space: nowrap; }
.pai-import-count-ready { color: #15805f; background: rgba(16, 185, 129, .11); }
.pai-import-count-skip { color: #8a6328; background: rgba(245, 158, 11, .13); }
.pai-import-count-bad { color: #b23d56; background: rgba(244, 63, 94, .10); }
.pai-import-list { display: flex; flex-direction: column; gap: 5px; max-height: 238px; overflow: auto; margin-top: 9px; padding-right: 2px; }
.pai-import-item { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--pai-border); background: var(--pai-layer); min-width: 0; }
.pai-import-item-main { flex: 1; min-width: 0; }
.pai-import-item-title { font-size: 12.6px; font-weight: 650; color: var(--pai-text); line-height: 1.5; overflow-wrap: anywhere; }
.pai-import-item-name { margin-top: 2px; font-size: 11.2px; color: var(--pai-text3); line-height: 1.45; overflow-wrap: anywhere; }
.pai-import-item-reason { margin-top: 4px; font-size: 11.6px; color: var(--pai-text2); line-height: 1.55; overflow-wrap: anywhere; }
.pai-import-tag { flex: 0 0 auto; display: inline-flex; align-items: center; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 650; white-space: nowrap; margin-top: 1px; }
.pai-import-tag-ready { color: #15805f; background: rgba(16, 185, 129, .11); }
.pai-import-tag-skip { color: #8a6328; background: rgba(245, 158, 11, .13); }
.pai-import-tag-bad { color: #b23d56; background: rgba(244, 63, 94, .10); }
.pai-import-result { margin-top: 12px; padding: 11px 13px; border-radius: 12px; border: 1px solid rgba(16, 185, 129, .22); background: rgba(16, 185, 129, .075); color: var(--pai-text); font-size: 12.5px; line-height: 1.65; }
.pai-import-result-has-fail { border-color: rgba(245, 158, 11, .28); background: rgba(245, 158, 11, .095); }
.pai-import-result strong { color: var(--pai-text); font-weight: 700; }
.pai-root:not(.pai-inline-root) .pai-import-box { background: #f4f2fb; border-color: rgba(100, 86, 188, .13); }
.pai-root:not(.pai-inline-root) .pai-import-item { background: #fcfbff; border-color: rgba(96, 82, 180, .13); }
.pai-root:not(.pai-inline-root) .pai-import-item-title { color: #1b2043; }
.pai-root:not(.pai-inline-root) .pai-import-item-name,
.pai-root:not(.pai-inline-root) .pai-import-hint { color: #8589a5; }
.pai-root:not(.pai-inline-root) .pai-import-item-reason { color: #555b7d; }
@container pai (max-width: 520px) {
  .pai-import-box { padding: 12px; }
  .pai-import-actions .pai-btn { flex: 1 1 100%; }
}

/* ── Readable pane layout (v1.0.2) ─────────────────────────────────
   The DSH settings modal is a fixed-width pane, not a web page. Keep
   summary data in two comfortable columns there; never squeeze four
   mixed-length labels or let the toolbar push its buttons outside
   the panel. Wide layouts still get the compact four-column row. */
.pai-root:not(.pai-inline-root) .pai-stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-items: stretch;
}
.pai-root:not(.pai-inline-root) .pai-stat {
  display: flex;
  align-items: flex-start;
  min-height: 74px;
  padding: 13px 14px;
  gap: 10px;
}
.pai-root:not(.pai-inline-root) .pai-stat > div:last-child {
  flex: 1 1 auto;
  min-width: 0;
}
.pai-root:not(.pai-inline-root) .pai-stat-num {
  font-size: 22px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pai-root:not(.pai-inline-root) .pai-stat-label {
  margin-top: 1px;
  white-space: nowrap;
  overflow-wrap: normal;
  line-height: 1.45;
}
.pai-root:not(.pai-inline-root) .pai-toolbar {
  position: relative;
  display: block;
  max-width: 100%;
  min-width: 0;
  padding: 8px 9px 55px;
  overflow: visible;
}
.pai-root:not(.pai-inline-root) .pai-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  flex: initial;
  width: 100%;
  min-width: 0;
  gap: 3px;
  overflow: visible;
  scrollbar-width: none;
}
.pai-root:not(.pai-inline-root) .pai-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: initial;
  width: auto;
  min-width: 0;
  height: 36px;
  padding: 0 5px;
  gap: 4px;
  font-size: 12.8px;
  line-height: 1;
  white-space: nowrap;
}
.pai-root:not(.pai-inline-root) .pai-toolbar-actions {
  position: absolute;
  right: 10px;
  bottom: 9px;
  display: flex;
  flex: initial;
  flex-flow: row nowrap;
  align-items: center;
  justify-content: flex-end;
  width: auto;
  gap: 6px;
  min-width: 0;
}
.pai-root:not(.pai-inline-root) .pai-toolbar-actions .pai-btn,
.pai-root:not(.pai-inline-root) .pai-toolbar-actions .pai-refresh {
  flex: 0 0 auto;
  height: 36px;
  margin: 0;
  line-height: 1;
}
@container pai (max-width: 860px) {
  .pai-root:not(.pai-inline-root) .pai-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .pai-root:not(.pai-inline-root) .pai-stat {
    min-height: 72px;
    padding: 13px 15px;
  }
  .pai-root:not(.pai-inline-root) .pai-stat-label { white-space: normal; }
  .pai-root:not(.pai-inline-root) .pai-toolbar {
    padding: 8px 9px 56px;
  }
  .pai-root:not(.pai-inline-root) .pai-tabs { width: 100%; }
  .pai-root:not(.pai-inline-root) .pai-toolbar-actions {
    width: auto;
    justify-content: flex-end;
    padding: 0;
  }
  /* Settings pane is narrower than the full page: full-width pending cards */
  .pai-root:not(.pai-inline-root) .pai-pending-grid {
    display: flex; flex-direction: column; gap: 14px;
  }
  .pai-root:not(.pai-inline-root) .pai-pending-column { display: contents; }
  .pai-root:not(.pai-inline-root) .pai-pending-grid .pai-card {
    order: var(--pai-i); width: 100%; min-width: 0; margin-bottom: 0;
  }
}
@container pai (max-width: 560px) {
  .pai-root:not(.pai-inline-root) .pai-tab {
    height: 38px;
    padding: 0 4px;
    gap: 3px;
    flex-direction: row;
    font-size: 12px;
  }
  .pai-root:not(.pai-inline-root) .pai-stat {
    min-height: 68px;
    padding: 12px;
  }
}

/* One-time recovery-key reminder shown on top of the notebook. */
.pai-recovery {
  margin-top: 14px;
  padding: 18px 20px 16px;
  border-radius: 16px;
  border: 1px solid rgba(245, 158, 11, .42);
  background:
    radial-gradient(420px 160px at 0 0, rgba(245, 158, 11, .14), transparent 70%),
    var(--pai-layer, #ffffff);
  box-shadow: 0 12px 30px -26px rgba(160, 94, 10, .55);
}
.pai-recovery-head { display: flex; align-items: flex-start; gap: 12px; }
.pai-recovery-icon {
  flex: 0 0 auto; width: 40px; height: 40px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  color: var(--pai-amber); background: rgba(245, 158, 11, .14);
}
.pai-recovery-title { margin: 0; font-size: 16.5px; font-weight: 760; letter-spacing: -.01em; color: var(--pai-text); }
.pai-recovery-desc { margin: 5px 0 0; color: var(--pai-text2); font-size: 13.4px; line-height: 1.62; }
.pai-recovery-key {
  margin: 13px 0 0; padding: 12px 14px; border-radius: 11px;
  border: 1px dashed rgba(245, 158, 11, .55); background: rgba(245, 158, 11, .07);
  font-family: ui-monospace, 'Cascadia Mono', 'Consolas', monospace;
  font-size: 14px; font-weight: 650; letter-spacing: .045em; line-height: 1.5;
  color: var(--pai-text); word-break: break-all; user-select: all; -webkit-user-select: all;
}
.pai-recovery-hint { margin: 9px 0 0; color: var(--pai-text3); font-size: 12.6px; line-height: 1.6; }
.pai-recovery-error { margin-top: 9px; color: var(--pai-rose); font-size: 12.8px; }
.pai-recovery-actions { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 13px; }
@media (max-width: 560px) {
  .pai-recovery { padding: 15px 14px 13px; }
  .pai-recovery-key { font-size: 12.6px; letter-spacing: .02em; }
}

`;

    if (typeof document !== 'undefined') {
      let style = document.getElementById('pai-settings-style');
      if (!style) {
        style = document.createElement('style');
        style.id = 'pai-settings-style';
        document.head.appendChild(style);
      }
      style.textContent = CSS;
    }

    const ICONS = {
      inbox: ['M4 13h4l2 3h4l2-3h4', 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z'],
      check: ['M20 6 9 17l-5-5'],
      checkCircle: ['M22 11.1V12a10 10 0 1 1-5.9-9.1', 'm22 4-10 10-3-3'],
      plus: ['M12 5v14M5 12h14'],
      edit: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z'],
      trash: ['M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6'],
      search: ['M21 21l-4.3-4.3', 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z'],
      refresh: ['M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5'],
      folder: ['M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'],
      tag: ['M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a.6.6 0 0 1 0 .8Z','M7.5 8.5h.01'],
      download: ['M12 3v12m0 0 5-5m-5 5-5-5M4 21h16'],
      upload: ['M12 16V4m0 0 5 5m-5-5-5 5M4 20h16'],
      shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z'],
      lock: ['M5 11h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z', 'M8 11V7a4 4 0 0 1 8 0v4'],
      sparkles: ['m12 3-1.9 4.1L6 9l4.1 1.9L12 15l1.9-4.1L18 9l-4.1-1.9L12 3Z', 'M19 15l-.9 1.9L16 18l2.1.9L19 21l.9-2.1L22 18l-2.1-1.1L19 15Z'],
      alert: ['m10.3 3.9-8.1 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.8-3.1l-8.1-14a2 2 0 0 0-3.4 0Z', 'M12 9v4M12 17h.01'],
      info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 16v-4M12 8h.01'],
      chevronDown: ['m6 9 6 6 6-6'],
      chevronUp: ['m18 15-6-6-6 6'],
      book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M4 19.5V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12.5M4 19.5A2.5 2.5 0 0 0 6.5 22H20'],
      activity: ['M22 12h-4l-3 9L9 3l-3 9H2'],
      database: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z', 'M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'],
      spark: ['M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8'],
      x: ['M18 6 6 18M6 6l12 12'],
      undo: ['M3 7v6h6', 'M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13'],
      save: ['M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z', 'M17 21v-8H7v8M7 3v5h8'],
      rotate: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
    };

    function Icon({ name, size = 16, strokeWidth = 1.8, className }) {
      const paths = ICONS[name] || ICONS.info;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        className, style: { display: 'block', flexShrink: 0 },
      }, ...paths.map((d, i) => h('path', { key: i, d })));
    }

    function MemoryOrbitMark() {
      return h('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true', focusable: 'false' },
        h('defs', null,
          h('linearGradient', { id: 'paiOrbitBg', x1: 7, y1: 5, x2: 58, y2: 61, gradientUnits: 'userSpaceOnUse' },
            h('stop', { offset: 0, stopColor: '#171a43' }),
            h('stop', { offset: 0.58, stopColor: '#34336f' }),
            h('stop', { offset: 1, stopColor: '#594b91' })),
          h('linearGradient', { id: 'paiOrbitCore', x1: 20, y1: 15, x2: 45, y2: 49, gradientUnits: 'userSpaceOnUse' },
            h('stop', { offset: 0, stopColor: '#ffffff' }),
            h('stop', { offset: 1, stopColor: '#d9d7ff' })),
          h('filter', { id: 'paiOrbitGlow', x: '-80%', y: '-80%', width: '260%', height: '260%' },
            h('feGaussianBlur', { stdDeviation: 2.2 }))),
        h('rect', { x: 2, y: 2, width: 60, height: 60, rx: 17, fill: 'url(#paiOrbitBg)' }),
        h('circle', { cx: 32, cy: 32, r: 19.5, fill: 'none', stroke: '#c8c2ff', strokeWidth: 1.15, opacity: 0.34 }),
        h('ellipse', { cx: 32, cy: 32, rx: 24, ry: 10.5, transform: 'rotate(-38 32 32)', fill: 'none', stroke: '#e3dfff', strokeWidth: 1.65, opacity: 0.92 }),
        h('ellipse', { cx: 32, cy: 32, rx: 24, ry: 10.5, transform: 'rotate(42 32 32)', fill: 'none', stroke: '#a9a3ed', strokeWidth: 1.1, opacity: 0.56 }),
        h('circle', { cx: 32, cy: 32, r: 13.4, fill: '#c7c0ff', opacity: 0.22, filter: 'url(#paiOrbitGlow)' }),
        h('path', { d: 'M32 18.4 43.05 24.72v14.56L32 45.6l-11.05-6.32V24.72L32 18.4Z', fill: 'url(#paiOrbitCore)', stroke: '#ffffff', strokeWidth: 0.9, strokeLinejoin: 'round' }),
        h('path', { d: 'M25.9 27h12.2M25.9 31.65h12.2M25.9 36.3h8.1', fill: 'none', stroke: '#7770b9', strokeWidth: 1.85, strokeLinecap: 'round' }),
        h('path', { d: 'm46.5 11.2 1.65 3.55 3.85.55-2.8 2.72.66 3.82-3.36-1.8-3.36 1.8.64-3.82-2.78-2.72 3.85-.55 1.65-3.55Z', fill: '#ffd0e0' }),
        h('circle', { cx: 13.5, cy: 40.5, r: 2.15, fill: '#ffc3d8' }),
        h('circle', { cx: 51.5, cy: 48.5, r: 1.55, fill: '#eeeaff' }),
        h('circle', { cx: 15.5, cy: 16, r: 1.15, fill: '#ffffff', opacity: 0.9 }));
    }

    const KINDS = {
      new: { label: '新记忆', tone: 'blue', card: 'pai-card-blue', icon: 'plus', approve: '同意记下', hint: '同意后才会写入已记住' },
      update: { label: '想更新', tone: 'amber', card: 'pai-card-amber', icon: 'edit', approve: '同意更新', hint: '同意后替换内容，旧版本留在历史里' },
      forget: { label: '想移入回收站', tone: 'rose', card: 'pai-card-rose', icon: 'trash', approve: '同意移入回收站', hint: '同意后先放回收站，之后可以恢复或彻底删除' },
    };
    const SENS = {
      work: { label: '工作', tone: 'sky' },
      personal: { label: '个人', tone: 'violet' },
      private: { label: '私密', tone: 'rose' },
      restricted: { label: '受限', tone: 'slate' },
    };
    const CATS = {
      about_owner: { label: '关于主人', cls: 'pai-cat-about' },
      work_experience: { label: '工作经验', cls: 'pai-cat-work' },
      project_decision: { label: '项目与决策', cls: 'pai-cat-project' },
      recent_happenings: { label: '最近干了什么', cls: 'pai-cat-recent' },
      uncategorized: { label: '未分区', cls: 'pai-cat-none' },
    };
    const CAT_KEYS = ['about_owner', 'work_experience', 'project_decision', 'recent_happenings'];
    const normCat = (c) => (CATS[c] && c !== 'uncategorized' ? c : 'uncategorized');
    const catOf = (r) => (CATS[normCat(r && r.category)] || CATS.uncategorized);
    const VIEW_LABELS = Object.freeze({
      awaiting: '待你确认',
      remembered: '已记住',
    });
    // 内部仍保留完整来源供审计和导出；普通可信记录不在界面上挂信任徽标。
    // 只有尚未确认的 AI 线索需要提醒，并提供一个真正的「确认采用」动作。
    const TRUST_META = Object.freeze({
      owner_confirmed: Object.freeze({ label: '', tone: '', trusted: true, title: '已记住，相关时会按授权自动使用。' }),
      owner_directed: Object.freeze({ label: '', tone: '', trusted: true, title: '已记住，相关时会按授权自动使用。' }),
      user_confirmed: Object.freeze({ label: '', tone: '', trusted: true, title: '已记住，相关时会按授权自动使用。' }),
      unverified: Object.freeze({ label: '尚未确认', tone: 'amber', trusted: false, title: 'AI 自己记下的线索，还没经过你确认；不会自动带进对话。确认采用后才会自动使用。' }),
      unknown: Object.freeze({ label: '尚未确认', tone: 'amber', trusted: false, title: '尚未确认的线索不会自动带进对话；确认采用后才会自动使用。' }),
    });
    const trustMeta = (value) => (typeof value === 'string' && Object.prototype.hasOwnProperty.call(TRUST_META, value) ? TRUST_META[value] : TRUST_META.unknown);
    const EMPTY_RECORDS = [];

    // 「已记住」是库里可检索的活跃记录，包含主人确认过和 AI 自记。
    // 「待你确认」只数真正的待处理提案，来源 trust 永远不参与这个计数。
    function summarizeNotebook(data) {
      const records = data && Array.isArray(data.records) ? data.records : EMPTY_RECORDS;
      const pending = data && Array.isArray(data.pending) ? data.pending : [];
      const trashed = data && Array.isArray(data.trashed) ? data.trashed : [];
      const unverifiedCount = records.filter((record) => record && !trustMeta(record.trust).trusted).length;
      return {
        records,
        pending,
        trashed,
        rememberedCount: records.length,
        awaitingConfirmationCount: pending.length,
        trashedCount: trashed.length,
        unverifiedCount,
      };
    }

    function Badge({ tone, icon, children }) {
      return h('span', { className: `pai-badge pai-badge-${tone}` }, icon ? h(Icon, { name: icon, size: 12, strokeWidth: 2 }) : null, children);
    }

    function CatBadge({ value }) {
      const c = catOf({ category: value });
      return h('span', { className: `pai-badge ${c.cls}` }, h(Icon, { name: 'tag', size: 11, strokeWidth: 1.9 }), c.label);
    }

    function MetaChips({ project, tags }) {
      const hasProject = project && String(project).trim();
      const list = Array.isArray(tags) ? tags.filter((t) => t && String(t).trim()) : [];
      if (!hasProject && !list.length) return null;
      return h('div', { className: 'pai-chips' },
        hasProject ? h('span', { className: 'pai-chip pai-chip-project' }, h(Icon, { name: 'folder', size: 11, strokeWidth: 1.9 }), project) : null,
        ...list.map((t, i) => h('span', { className: 'pai-chip', key: i }, '#', t)));
    }

    function fmtTime(iso) {
      if (!iso) return '';
      let raw = typeof iso === 'string' && /^\d+(\.\d+)?$/.test(iso.trim()) ? Number(iso) : iso;
      const d = typeof raw === 'number' ? new Date(Math.abs(raw) < 1e12 ? raw * 1000 : raw) : new Date(raw);
      if (Number.isNaN(d.getTime())) return String(iso);
      const diff = Date.now() - d.getTime();
      if (diff >= 0 && diff < 60000) return '刚刚';
      if (diff >= 0 && diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
      if (diff >= 0 && diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function fmtBytes(n) {
      const v = Number(n) || 0;
      if (v < 1024) return `${v} B`;
      if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
      return `${(v / 1024 / 1024).toFixed(1)} MB`;
    }

    async function api(path, options = {}) {
      const init = { method: options.method || 'GET', credentials: 'same-origin', cache: 'no-store', headers: {} };
      if (options.body !== undefined) {
        init.body = JSON.stringify(options.body);
        init.headers['Content-Type'] = 'application/json';
      }
      let response;
      try {
        response = await fetch(`${API}${path}`, init);
      } catch (e) {
        throw new Error('连不上本地记忆库服务，请确认 DSH 后端还在运行。');
      }
      let payload = null;
      try { payload = await response.json(); } catch { /* handled below */ }
      if (!response.ok || !payload || payload.ok === false) {
        throw new Error((payload && payload.error) || `请求没有成功（HTTP ${response.status}）`);
      }
      return payload;
    }

    function PendingCard({ item, index, busyId, busyDecision, onDecide }) {
      const kind = KINDS[item.kind] || KINDS.new;
      const target = item.target || null;
      const sensKey = item.kind === 'forget' ? (target && target.sensitivity) : (item.sensitivity || (target && target.sensitivity));
      const sens = SENS[sensKey] || SENS.personal;
      const isBusy = busyId === item.id;
      const locked = busyId !== null;
      const approveBusy = isBusy && busyDecision === 'approve';
      const rejectBusy = isBusy && busyDecision === 'reject';
      const stale = item.kind === 'update' && target && Number(item.base_version) !== Number(target.version);
      const heading = item.kind === 'forget' ? `想把「${target ? target.title : '这条记忆'}」移走` : item.title;
      const itemCat = item.category || (target && target.category) || '';
      const categoryCell = item.kind === 'forget' ? null : h(CatBadge, { value: itemCat });
      const changedCat = item.kind === 'update' && target && normCat(target.category) !== normCat(itemCat);

      return h('article', { className: `pai-card ${kind.card}`, style: { animationDelay: `${Math.min(index, 5) * 35}ms`, '--pai-i': String(index) } },
        h('div', { className: 'pai-card-top' },
          h('div', { className: 'pai-badges' },
            h(Badge, { tone: kind.tone, icon: kind.icon }, kind.label),
            categoryCell,
            item.kind !== 'forget' ? h('span', { className: `pai-badge pai-badge-${sens.tone}` }, sens.label) : null),
          h('div', { className: 'pai-origin' },
            h(Icon, { name: 'sparkles', size: 12, strokeWidth: 1.8 }),
            '来自 ', h('strong', null, item.agent_id || '本地代理'), ' · ', fmtTime(item.created_at))),
        h('h3', { className: 'pai-card-title' }, heading),
        item.reason ? h('div', { className: 'pai-reason' },
          h('span', { className: 'pai-reason-label' }, '提议理由'),
          h('span', null, item.reason)) : null,
        item.kind === 'new' ? h('div', null,
          h('div', { className: 'pai-content' }, item.body),
          h(MetaChips, { project: item.project, tags: item.tags })) : null,
        item.kind === 'update' ? h('div', null,
          !target ? h('div', { className: 'pai-inline-warn' }, h(Icon, { name: 'alert', size: 14 }), '原来的记录已经不在了，这份更新可能没法批准。') : null,
          stale ? h('div', { className: 'pai-inline-warn' }, h(Icon, { name: 'alert', size: 14 }), `这条记忆已经更新到 v${target.version}，这份提议基于 v${item.base_version}，直接批准可能提示冲突。`) : null,
          changedCat ? h('div', { className: 'pai-change-note' }, `分区也会变：${catOf(target || {}).label} → ${catOf({ category: itemCat }).label}`) : null,
          h('div', { className: 'pai-diff' },
            h('div', { className: 'pai-diff-pane pai-diff-old' },
              h('div', { className: 'pai-diff-label' }, '原来'),
              h('div', { className: 'pai-diff-title' }, target ? target.title : '（原记录不存在）'),
              target ? h('div', { className: 'pai-diff-body' }, target.body) : null),
            h('div', { className: 'pai-diff-pane pai-diff-new' },
              h('div', { className: 'pai-diff-label' }, h(Icon, { name: 'edit', size: 11, strokeWidth: 2 }), '建议改为'),
              h('div', { className: 'pai-diff-title' }, item.title),
              h('div', { className: 'pai-diff-body' }, item.body),
              h(MetaChips, { project: item.project, tags: item.tags })))) : null,
        item.kind === 'forget' ? h('div', { className: 'pai-forget-box' },
          h('div', { className: 'pai-forget-head' }, h(Icon, { name: 'trash', size: 14 }), '批准后先放进回收站：不再被搜索到，也不再交给 AI'),
          target ? h('div', { className: 'pai-forget-record' },
            h('div', { className: 'pai-diff-title' }, target.title),
            h('div', { className: 'pai-diff-body' }, target.body)) : h('div', { className: 'pai-inline-warn', style: { marginTop: 8 } }, h(Icon, { name: 'alert', size: 14 }), '原记录已经不在了，这份提议无需再处理。'),
          h('div', { className: 'pai-forget-warn' }, '之后可以在「数据与导出」里恢复，或点「彻底删除」永久清掉正文和旧版本。已有的导出文件或旧导出不会跟着变，需要另外处理。')) : null,
        h('div', { className: 'pai-card-actions' },
          h('div', { className: 'pai-action-hint' }, kind.hint),
          h('div', { className: 'pai-action-buttons' },
            h('button', {
              type: 'button', className: 'pai-btn pai-btn-ghost', disabled: locked,
              onClick: () => onDecide(item, 'reject'), 'aria-label': item.kind === 'forget' ? '保留这条记忆' : '这条先不要',
            }, rejectBusy ? h(Icon, { name: 'refresh', size: 14, className: 'pai-spin' }) : null, rejectBusy ? '处理中…' : (item.kind === 'forget' ? '保留这条' : '先不要')),
            h('button', {
              type: 'button', className: `pai-btn ${item.kind === 'forget' ? 'pai-btn-danger' : 'pai-btn-primary'}`, disabled: locked,
              onClick: () => onDecide(item, 'approve'), 'aria-label': kind.approve,
            }, approveBusy ? h(Icon, { name: 'refresh', size: 14, className: 'pai-spin' }) : h(Icon, { name: 'check', size: 14, strokeWidth: 2.2 }), approveBusy ? '处理中…' : kind.approve))));
    }

    // Pending confirmations belong at the bottom of the newest completed reply.
    // Turn tails persist in history, so gate on the timeline's latest turn and
    // scan earlier turns for proposal receipts. If the owner has not decided yet,
    // the same pending items move down with each new reply until they do.
    function proposalIdsForLatestTurn(snapshot, turn) {
      try {
        const turnNumber = typeof turn === 'number' ? turn : (turn && typeof turn.turn === 'number' ? turn.turn : turn);
        const order = snapshot && snapshot.timeline && snapshot.timeline.turnOrder;
        if (!order || typeof order.length !== 'number' || order.length === 0 || order[order.length - 1] !== turnNumber) return '';
        const found = new Set();
        const inspectResult = (block) => {
          if (!block || block.kind !== 'tool-result' || block.isError) return;
          const name = String(block.name || '');
          if (!name.includes('propose_memory_update') && !name.includes('withdraw_proposal')) return;
          let raw = '';
          try { raw = JSON.stringify(block.content == null ? '' : block.content); } catch { raw = String(block.content || ''); }
          const matches = raw.match(/prop_[0-9a-f]{8,64}/gi) || [];
          for (const id of matches) found.add(id);
        };
        const inspectCall = (block) => {
          if (!block || typeof block !== 'object') return;
          inspectResult(block);
          if (Array.isArray(block.subCalls)) for (const sub of block.subCalls) inspectCall(sub);
        };
        for (const candidateTurn of order) {
          const keys = snapshot.locations.getTurn(candidateTurn);
          if (!keys || !keys.length) continue;
          for (const key of keys) {
            const node = snapshot.nodes && typeof snapshot.nodes.get === 'function' ? snapshot.nodes.get(key) : null;
            if (node && node.kind === 'tool-call' && node.data) inspectCall(node.data.root);
          }
        }
        return Array.from(found).sort().join(',');
      } catch { return ''; }
    }

    function isLatestProposalTurn(snapshot, turnNumber) {
      try {
        const order = snapshot && snapshot.timeline && snapshot.timeline.turnOrder;
        return Array.isArray(order) && order.length > 0 && order[order.length - 1] === turnNumber;
      } catch { return false; }
    }

    const isAutoExtractedProposal = (item) => String((item && item.reason) || '').startsWith('DSH 对话收尾后台自动提炼');

    function InlineProposalTail({ turn, useChat }) {
      const turnNumber = typeof turn === 'number' ? turn : (turn && typeof turn.turn === 'number' ? turn.turn : turn);
      const latestTurn = useChat((snapshot) => isLatestProposalTurn(snapshot, turnNumber));
      const idsKey = useChat((snapshot) => proposalIdsForLatestTurn(snapshot, turnNumber));
      const [pending, setPending] = useState([]);
      const [busyId, setBusyId] = useState(null);
      const [busyDecision, setBusyDecision] = useState(null);
      const [notice, setNotice] = useState(null);
      const aliveRef = useRef(true);
      const busyRef = useRef(false);

      const load = useCallback(async (silent = false) => {
        if (!latestTurn) { if (aliveRef.current) setPending([]); return; }
        try {
          const wanted = idsKey ? idsKey.split(',') : [];
          const next = await api('/overview?quick=1');
          let inChat = false;
          try {
            const config = await api('/settings');
            inChat = config?.settings?.autoExtractInChat === true && config?.capabilities?.autoExtractInChatReady === true;
          } catch { /* old host or settings endpoint unavailable */ }
          if (!aliveRef.current) return;
          const list = Array.isArray(next.pending) ? next.pending : [];
          setPending(list.filter((item) => wanted.includes(item.id) || (inChat && isAutoExtractedProposal(item))));
        } catch (e) {
          if (!aliveRef.current) return;
          if (!silent) setNotice({ kind: 'error', text: `没能读到这条提议：${e.message || String(e)}` });
        }
      }, [latestTurn, idsKey]);

      useEffect(() => {
        aliveRef.current = true;
        setPending([]);
        setNotice(null);
        if (latestTurn) load(false);
        return () => { aliveRef.current = false; };
      }, [latestTurn, load]);

      useEffect(() => {
        if (!latestTurn) return undefined;
        const onFocus = () => load(true);
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
      }, [latestTurn, load]);

      useEffect(() => {
        if (!latestTurn) return undefined;
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible' && !busyRef.current) load(true);
        }, 4000);
        return () => clearInterval(timer);
      }, [latestTurn, load]);

      useEffect(() => {
        if (!notice || notice.kind !== 'success') return undefined;
        const timer = setTimeout(() => setNotice(null), 6500);
        return () => clearTimeout(timer);
      }, [notice]);

      async function onDecide(item, decision) {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusyId(item.id);
        setBusyDecision(decision);
        setNotice(null);
        try {
          await api('/decide', { method: 'POST', body: { id: item.id, decision } });
          let text;
          if (decision === 'reject') text = item.kind === 'forget' ? '好，这条记忆先留着。' : '好，这条先不记。';
          else if (item.kind === 'new') text = '记下了。它已经放进「已记住」，只按授权范围提供。';
          else if (item.kind === 'update') text = '改好了。新内容已替换，原版本留在版本历史里。';
          else text = '已移入回收站。要恢复或彻底删除，可以到小本本的「数据与导出」。';
          setNotice({ kind: 'success', text });
        } catch (e) {
          setNotice({ kind: 'error', text: `没办成：${e.message || String(e)}` });
        } finally {
          busyRef.current = false;
          setBusyId(null);
          setBusyDecision(null);
          await load(true);
        }
      }

      if (!pending.length && !notice) return null;
      const hasAuto = pending.some(isAutoExtractedProposal);
      return h('div', { className: 'pai-root pai-inline-root', 'data-personalai-inline': turnNumber },
        notice ? h('div', { className: `pai-notice pai-notice-${notice.kind}`, role: notice.kind === 'error' ? 'alert' : 'status' },
          h(Icon, { name: notice.kind === 'error' ? 'alert' : 'checkCircle', size: 15 }), h('span', null, notice.text)) : null,
        pending.length ? h('div', { className: 'pai-inline-head' },
          h(Icon, { name: 'inbox', size: 13 }),
          h('span', null, hasAuto ? '小本本提炼了线索，等你确认' : '小本本等你确认'),
          h('span', { className: 'pai-inline-sub' }, hasAuto ? '只挂在回复下方，不另发一条对话；你点头之前不算记住' : '你点头之前，AI 不会把它写进记忆')) : null,
        pending.map((item, i) => h(PendingCard, { key: item.id, item, index: i, busyId, busyDecision, onDecide })));
    }

    // The slot passes runtime hooks as props; keep the hook call inside the child
    // so it is always unconditional during that component's lifetime.
    function TurnProposalTail(props) {
      if (typeof props.useChat !== 'function') return null;
      return h(InlineProposalTail, { turn: props.turn, useChat: props.useChat });
    }

    function RecordCard({ record, expanded, onToggle, onEdit, onTrash, onConfirm, busy }) {
      const sens = SENS[record.sensitivity] || SENS.personal;
      const body = String(record.body || '');
      const long = body.length > 96 || body.split('\n').length > 2;
      const trust = trustMeta(record.trust);
      return h('article', { className: 'pai-record' },
        h('div', { className: 'pai-record-head' },
          h('div', { className: 'pai-record-title-wrap' },
            h('h3', { className: 'pai-record-title' }, record.title),
            h(CatBadge, { value: record.category }),
            h('span', { className: `pai-badge pai-badge-${sens.tone}` }, sens.label),
            trust.label ? h('span', { className: `pai-badge pai-badge-${trust.tone}`, title: trust.title }, trust.label) : null,
            record.stale ? h('span', { className: 'pai-badge pai-badge-amber', title: '「最近的事」超过约 30 天：仍可查，但自动召回会提示可能已过期，沿用前先核实。' }, '可能已过期') : null,
            record.superseded_by ? h('span', { className: 'pai-badge pai-badge-amber', title: '已有更新的记录取代了这条；旧条不再进入自动召回或搜索当前结果。' }, '已被新结论取代') : null),
          h('div', { className: 'pai-record-actions' },
            !trust.trusted ? h('button', { type: 'button', className: 'pai-verify-btn', title: '确认采用这条线索，之后才会自动带进对话；标题、正文和作者不变', 'aria-label': `确认采用 ${record.title}`, disabled: !!busy, onClick: () => onConfirm(record) },
              busy ? h(Icon, { name: 'refresh', size: 13, className: 'pai-spin' }) : h(Icon, { name: 'checkCircle', size: 13 }),
              busy ? '确认中…' : '确认采用') : null,
            h('button', { type: 'button', className: 'pai-icon-btn', title: '编辑这条', 'aria-label': `编辑 ${record.title}`, onClick: () => onEdit(record) }, h(Icon, { name: 'edit', size: 14 })),
            h('button', { type: 'button', className: 'pai-icon-btn pai-icon-rose', title: '移入回收站', 'aria-label': `移入回收站 ${record.title}`, onClick: () => onTrash(record) }, h(Icon, { name: 'trash', size: 14 })))),
        record.summary && String(record.summary).trim() && String(record.summary).trim() !== body.trim() ? h('p', { style: { margin: '6px 0 0', fontSize: '12.4px', lineHeight: 1.7, color: 'var(--pai-text2)' } }, h('strong', { style: { fontWeight: 650 } }, '摘要：'), record.summary) : null,
        h('p', { className: `pai-record-body${expanded ? ' pai-open' : ''}` }, body),
        h('div', { className: 'pai-record-foot' },
          h(MetaChips, { project: record.project, tags: record.tags }),
          h('div', { className: 'pai-record-right' },
            h('span', { title: record.id }, `v${record.version} · ${fmtTime(record.updated_at)}`),
            long ? h('button', { type: 'button', className: 'pai-text-btn', onClick: onToggle, 'aria-expanded': !!expanded },
              expanded ? '收起' : '展开全文', h(Icon, { name: expanded ? 'chevronUp' : 'chevronDown', size: 12, strokeWidth: 2 })) : null)));
    }

    function EditorModal({ mode, initial, onClose, onSave, busy, error }) {
      const [form, setForm] = useState(() => ({
        category: initial && CAT_KEYS.includes(initial.category) ? initial.category : (mode === 'add' ? 'recent_happenings' : ''),
        title: initial && initial.title ? initial.title : '',
        body: initial && initial.body ? initial.body : '',
        project: initial && initial.project ? initial.project : '',
        tags: initial && Array.isArray(initial.tags) ? initial.tags.join(', ') : '',
        sensitivity: initial && SENS[initial.sensitivity] ? initial.sensitivity : 'personal',
      }));
      const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
      useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [busy, onClose]);
      function submit(e) {
        e.preventDefault();
        if (busy) return;
        onSave({
          category: form.category, title: form.title, body: form.body, project: form.project,
          tags: form.tags.split(/[,，]/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
          sensitivity: form.sensitivity,
        });
      }
      return h('div', { className: 'pai-modal-backdrop', onMouseDown: (e) => { if (e.target === e.currentTarget && !busy) onClose(); } },
        h('form', { className: 'pai-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': mode === 'add' ? '记一条新记忆' : '编辑记忆', onSubmit: submit },
          h('div', { className: 'pai-modal-head' },
            h('div', null,
              h('h2', { className: 'pai-modal-title' }, mode === 'add' ? '记一条新记忆' : '改这条记忆'),
              h('p', { className: 'pai-modal-desc' }, mode === 'add' ? '你自己亲手记的不用等审批；保存后会直接出现在已记住里，并只按授权范围交给 AI。' : '保存后这条算你确认过；旧版本留在加密库里，不会丢掉。')),
            h('button', { type: 'button', className: 'pai-icon-btn', onClick: onClose, disabled: busy, 'aria-label': '关闭' }, h(Icon, { name: 'x', size: 16 }))),
          h('div', { className: 'pai-form-grid' },
            h('label', { className: 'pai-field pai-field-full' },
              h('span', { className: 'pai-field-label' }, '标题'),
              h('input', { className: 'pai-input', type: 'text', value: form.title, maxLength: 200, required: true, placeholder: '一句话说清这条记的是什么', onChange: (e) => set('title', e.target.value) })),
            h('label', { className: 'pai-field' },
              h('span', { className: 'pai-field-label' }, '放在哪个分区'),
              h('select', { className: 'pai-select', value: form.category, required: true, onChange: (e) => set('category', e.target.value) },
                form.category === '' ? h('option', { value: '', disabled: true }, '请选择一个分区') : null,
                ...CAT_KEYS.map((k) => h('option', { key: k, value: k }, CATS[k].label))),
              h('span', { className: 'pai-field-hint' }, '关于主人是稳定的个人情况；工作经验是可复用的方法、踩坑和工具路径；项目与决策放做过的项目和取舍原因；最近干了什么记近况与待办。')),
            h('label', { className: 'pai-field' },
              h('span', { className: 'pai-field-label' }, '谁能看到'),
              h('select', { className: 'pai-select', value: form.sensitivity, onChange: (e) => set('sensitivity', e.target.value) },
                ...Object.keys(SENS).map((k) => h('option', { key: k, value: k }, SENS[k].label))),
              h('span', { className: 'pai-field-hint' }, '私密和受限只留本机；个人、工作按每个 AI 的授权范围提供。')),
            h('label', { className: 'pai-field' },
              h('span', { className: 'pai-field-label' }, '项目（可不填）'),
              h('input', { className: 'pai-input', type: 'text', value: form.project, maxLength: 120, placeholder: '比如 personal-ai', onChange: (e) => set('project', e.target.value) })),
            h('label', { className: 'pai-field' },
              h('span', { className: 'pai-field-label' }, '标签（可不填）'),
              h('input', { className: 'pai-input', type: 'text', value: form.tags, placeholder: '用逗号分开，比如 喜好, 口味', onChange: (e) => set('tags', e.target.value) })),
            h('label', { className: 'pai-field pai-field-full' },
              h('span', { className: 'pai-field-label' }, '内容'),
              h('textarea', { className: 'pai-textarea', value: form.body, required: true, placeholder: '把要记住的事写在这里。越具体，AI 下次越能用得上。', onChange: (e) => set('body', e.target.value) }))),
          error ? h('div', { className: 'pai-form-error', role: 'alert' }, error) : null,
          h('div', { className: 'pai-modal-actions' },
            h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', onClick: onClose, disabled: busy }, '先不写了'),
            h('button', { type: 'submit', className: 'pai-btn pai-btn-primary', disabled: busy },
              busy ? h(Icon, { name: 'refresh', size: 14, className: 'pai-spin' }) : h(Icon, { name: mode === 'add' ? 'save' : 'check', size: 14 }),
              busy ? '正在保存…' : (mode === 'add' ? '记下来' : '保存修改')))));
    }

    function Hero({ data }) {
      const ok = data && data.integrity && data.integrity.ok === true;
      return h('section', { className: 'pai-hero' },
        h('div', { className: 'pai-hero-main' },
          h('div', { className: 'pai-logo' }, h(MemoryOrbitMark, null)),
          h('div', { style: { minWidth: 0 } },
            h('div', { className: 'pai-eyebrow' }, 'PERSONAL AI NOTEBOOK  ·  本地长期记忆'),
            h('h1', { className: 'pai-title' }, 'Personal AI 小本本'),
            h('p', { className: 'pai-subtitle' }, 'AI 记得住，你管得住。相关的事会自动想起；你亲手记的直接写入，AI 递来的提议先放「待你确认」，等你点头。'))),
        h('div', { className: 'pai-hero-side' },
          h('div', { className: 'pai-status-row' },
            h('span', { className: 'pai-pill pai-pill-blue' }, h(Icon, { name: 'lock', size: 12, strokeWidth: 2 }), '本地加密'),
            ok ? h('span', { className: 'pai-pill pai-pill-ok' }, h(Icon, { name: 'shield', size: 12, strokeWidth: 2 }), '完整性通过') : null,
            data && data.demo ? h('span', { className: 'pai-pill pai-pill-demo' }, h(Icon, { name: 'sparkles', size: 12, strokeWidth: 2 }), '演示库 · 合成数据') : null),
          h('div', { className: 'pai-hero-meta' },
            h('span', null, '记忆加密存本机'), h('span', { className: 'pai-dot' }), h('span', null, '自动提炼时由当前模型处理'))));
    }

    function GettingStarted({ settings, onWrite, onOpenSettings, onDismiss }) {
      const s = settings?.settings;
      const c = settings?.capabilities;
      let extractText = '新装默认开启：每轮回复后，后台会用当前模型读这轮对话，最多挑 2 条可复用的线索放进「待你确认」。你同意才会写入；每轮会多一次模型请求，可能产生费用。';
      if (s && !s.autoExtract) extractText = '现在已关闭。可以在「设置与开关」重新打开；开启后每轮回复结束会多一次后台模型请求，可能产生费用，结果只进「待你确认」。';
      else if (s && !c?.autoExtractReady) extractText = '开关是开的，但当前模型通道不可用，暂时不会运行。通道恢复后，每轮结束最多挑 2 条线索放进「待你确认」。';
      return h('section', { className: 'pai-guide', 'aria-label': '新手上手' },
        h('div', { className: 'pai-guide-head' },
          h('div', { className: 'pai-guide-icon' }, h(Icon, { name: 'sparkles', size: 19 })),
          h('div', null,
            h('h2', { className: 'pai-guide-title' }, '第一次用？先看这三步'),
            h('p', { className: 'pai-guide-intro' }, '小本本帮你记住值得长期用的事。哪些会记、什么时候用到模型，这里一次说清。'))),
        h('ol', { className: 'pai-guide-steps' },
          h('li', { className: 'pai-guide-step' },
            h('div', { className: 'pai-guide-step-title' }, h('span', { className: 'pai-guide-num' }, '1'), '想让它记牢'),
            h('p', { className: 'pai-guide-step-text' }, '直接说「记住：……」，AI 会替你记下来；也可以点右上角「记一条」自己写。记好的都在「已记住」里。')),
          h('li', { className: 'pai-guide-step' },
            h('div', { className: 'pai-guide-step-title' }, h('span', { className: 'pai-guide-num' }, '2'), '普通聊天也能攒线索'),
            h('p', { className: 'pai-guide-step-text' }, extractText)),
          h('li', { className: 'pai-guide-step' },
            h('div', { className: 'pai-guide-step-title' }, h('span', { className: 'pai-guide-num' }, '3'), '隐私和开关'),
            h('p', { className: 'pai-guide-step-text' }, '记忆加密保存在这台电脑；自动提炼时，这轮对话会交给当前模型处理。提取开关、对话内提醒和离线语义模型，都能在「设置与开关」分别调整。'))),
        h('div', { className: 'pai-guide-actions' },
          h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', onClick: onOpenSettings }, '查看设置'),
          h('button', { type: 'button', className: 'pai-btn pai-btn-primary pai-btn-small', onClick: onWrite }, h(Icon, { name: 'plus', size: 13, strokeWidth: 2.2 }), '亲手记一条'),
          h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small pai-guide-dismiss', onClick: onDismiss, 'aria-label': '收起新手指引' }, '看过了，收起')));
    }

    function DataTab({ data, onExport, exportBusy, confirmExport, setConfirmExport, exportResult,
      importBusy, importPlan, importResult, importError, importInputRef, onImportPick, onImportCommit, onImportReset,
      onRestore, onPurgeRequest, busyRecord }) {
      const integrity = data.integrity || {};
      const verified = data.integrity && data.integrity.ok === true;
      const { trashed, rememberedCount, unverifiedCount } = summarizeNotebook(data);
      const exportAction = confirmExport
        ? h('div', { className: 'pai-confirm' },
            h('div', { className: 'pai-confirm-text' }, `确定把这 ${rememberedCount} 条已记住的记忆导出为明文 Markdown 吗？${unverifiedCount ? `其中 ${unverifiedCount} 条尚未确认，也会一起导出。` : ''}`),
            h('div', { className: 'pai-confirm-buttons' },
              h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', onClick: () => setConfirmExport(false), disabled: exportBusy }, '再想想'),
              h('button', { type: 'button', className: 'pai-btn pai-btn-danger', onClick: onExport, disabled: exportBusy },
                exportBusy ? h(Icon, { name: 'refresh', size: 14, className: 'pai-spin' }) : h(Icon, { name: 'download', size: 14, strokeWidth: 2 }),
                exportBusy ? '正在导出…' : '我明白，导出明文')))
        : h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', onClick: () => setConfirmExport(true), disabled: exportBusy },
            h(Icon, { name: 'download', size: 14, strokeWidth: 2 }), '导出明文…');
      const exportResultView = exportResult
        ? h('div', { className: 'pai-export-result', role: 'status' },
            h(Icon, { name: 'checkCircle', size: 15 }),
            h('div', null,
              h('div', null, `已导出 ${exportResult.count ?? 0} 条明文记忆。`),
              h('code', { className: 'pai-code' }, exportResult.out_dir),
                h('div', { style: { marginTop: 4, color: 'var(--pai-text2)', fontSize: '11.8px' } }, '请妥善保管这份文件夹；需要清理时自己删掉即可，加密库不受影响。')))
        : null;
      const planCounts = (importPlan && importPlan.counts) || {};
      const planEntries = importPlan && Array.isArray(importPlan.entries) ? importPlan.entries : [];
      const resultCounts = (importResult && importResult.counts) || {};
      const resultProblems = importResult ? [...(Array.isArray(importResult.failed) ? importResult.failed : []), ...(Array.isArray(importResult.skipped) ? importResult.skipped : [])] : [];
      const importResultView = importResult
        ? h('div', { className: `pai-import-result${resultCounts.failed ? ' pai-import-result-has-fail' : ''}`, role: 'status' },
            h('div', null,
              h('strong', null, `回填结果：导入 ${resultCounts.imported ?? 0} 条，跳过 ${resultCounts.skipped ?? 0} 条${resultCounts.failed ? `，${resultCounts.failed} 条失败` : ''}。`),
              resultCounts.imported ? h('div', { className: 'pai-import-hint' }, '导入的记录已经写进「已记住」，可以切过去查看。') : null,
              resultProblems.length ? h('div', { className: 'pai-import-list', style: { marginTop: 8 } },
                resultProblems.slice(0, 12).map((item, i) => h('div', { key: `${i}-${item.name || 'item'}`, className: 'pai-import-item' },
                  h('span', { className: `pai-import-tag ${item.error ? 'pai-import-tag-bad' : 'pai-import-tag-skip'}` }, item.error ? '失败' : '跳过'),
                  h('div', { className: 'pai-import-item-main' },
                    h('div', { className: 'pai-import-item-title' }, item.title || item.name || '未命名'),
                    h('div', { className: 'pai-import-item-name' }, item.name || ''),
                    h('div', { className: 'pai-import-item-reason' }, item.error || item.reason || '')))),
                resultProblems.length > 12 ? h('div', { className: 'pai-import-hint' }, `还有 ${resultProblems.length - 12} 条未展开；可以重新选择文件预览后分批处理。`) : null) : null))
        : null;
      const importControls = h('div', { className: 'pai-import-box', 'aria-label': '导入 Markdown 明文' },
        h('div', { className: 'pai-import-actions', style: { marginTop: 0 } },
          h('input', { ref: importInputRef, type: 'file', className: 'pai-import-input', accept: '.md,.markdown,text/markdown', multiple: true, onChange: onImportPick, disabled: importBusy, 'aria-label': '选择小本本导出的 Markdown 文件' }),
          h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', disabled: importBusy, onClick: () => { if (importInputRef.current) importInputRef.current.click(); } },
            h(Icon, { name: importBusy ? 'refresh' : 'upload', size: 14, className: importBusy ? 'pai-spin' : undefined }),
            importBusy ? '正在处理…' : (importPlan ? '重新选文件…' : '选择 Markdown 文件…')),
          h('span', { className: 'pai-import-hint' }, '可一次多选，最多 200 个；建议用导出后没改过格式的 .md。')),
        importError ? h('div', { className: 'pai-warn-box', role: 'alert', style: { marginTop: 10 } }, h(Icon, { name: 'alert', size: 14 }), h('span', null, importError)) : null,
        importPlan ? h('div', { className: 'pai-import-box', role: 'region', 'aria-label': '导入预览' },
          h('div', { className: 'pai-import-summary' },
            h('span', null, `已检查 ${importPlan.total ?? planEntries.length} 个文件：`),
            h('span', { className: 'pai-import-count pai-import-count-ready' }, `可导入 ${planCounts.ready ?? 0}`),
            h('span', { className: 'pai-import-count pai-import-count-skip' }, `重复 ${planCounts.duplicate ?? 0}，会跳过`),
            h('span', { className: 'pai-import-count pai-import-count-bad' }, `格式不符 ${planCounts.invalid ?? 0}`)),
          h('div', { className: 'pai-import-hint' }, importPlan.note || '导入只新增记录，不会覆盖已有记忆。'),
          h('div', { className: 'pai-import-list' }, planEntries.map((entry, i) => h('div', { key: `${i}-${entry.name}`, className: 'pai-import-item' },
            h('span', { className: `pai-import-tag ${entry.status === 'ready' ? 'pai-import-tag-ready' : entry.status === 'duplicate' ? 'pai-import-tag-skip' : 'pai-import-tag-bad'}` },
              entry.status === 'ready' ? '可导入' : entry.status === 'duplicate' ? '重复，跳过' : '格式不符'),
            h('div', { className: 'pai-import-item-main' },
              h('div', { className: 'pai-import-item-title' }, entry.title || entry.name),
              h('div', { className: 'pai-import-item-name' }, entry.status === 'ready' ? entry.name : '（读不出标题）'),
              entry.reason ? h('div', { className: 'pai-import-item-reason' }, entry.reason) : null,
              entry.status === 'ready' ? h('div', { className: 'pai-import-item-name' },
                `${(CATS[entry.category] && CATS[entry.category].label) || entry.category} · ${(SENS[entry.sensitivity] && SENS[entry.sensitivity].label) || entry.sensitivity}${entry.project ? ` · ${entry.project}` : ''} · ${entry.chars} 字`) : null)))),
          h('div', { className: 'pai-import-actions' },
            h('button', { type: 'button', className: 'pai-btn pai-btn-primary', disabled: importBusy || !(planCounts.ready > 0), onClick: onImportCommit },
              h(Icon, { name: importBusy ? 'refresh' : 'check', size: 14, className: importBusy ? 'pai-spin' : undefined }),
              importBusy ? '正在导入…' : `确认导入 ${planCounts.ready ?? 0} 条`),
            h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', disabled: importBusy, onClick: onImportReset }, '取消'))) : null,
        importResultView);
      return h('div', { className: 'pai-pane' },
        h('section', { className: 'pai-panel', 'aria-label': '本机数据状态' },
          h('div', { className: 'pai-panel-head' },
            h('div', { className: 'pai-panel-icon pai-bg-blue' }, h(Icon, { name: 'database', size: 18 })),
            h('div', null,
              h('h2', { className: 'pai-panel-title' }, '本机数据'),
              h('p', { className: 'pai-panel-desc' }, '已记住的内容、待你确认的提议和回收站，都安全地保存在这一个本机加密库里。'))),
          h('div', { className: 'pai-info-list' },
            h('div', { className: 'pai-info-row' },
              h('div', { className: 'pai-info-label' }, '存放位置'),
              h('div', { className: 'pai-info-value' }, h('code', { className: 'pai-code' }, data.vault_dir))),
            h('div', { className: 'pai-info-row' },
              h('div', { className: 'pai-info-label' }, '占用空间'),
              h('div', { className: 'pai-info-value' }, h('span', { className: 'pai-info-strong' }, fmtBytes(data.files_bytes)), '（加密库与钥匙文件）'))),
          h('details', { style: { marginTop: 10, fontSize: '12px', lineHeight: 1.7, color: 'var(--pai-text2)' } },
            h('summary', { style: { cursor: 'pointer', fontWeight: 650 } }, '加密与权限说明'),
            h('p', { style: { margin: '8px 0 4px' } }, verified ? h('span', { className: 'pai-inline-ok' }, h(Icon, { name: 'shield', size: 13, strokeWidth: 2 }), '完整性校验通过。') : '完整性尚未校验。'),
            h('p', { style: { margin: '4px 0' } }, '正文和提议在本机逐条加密后落盘，搜索只使用解锁后的内存索引；钥匙由 Windows DPAPI 绑定当前登录账户，能保护离线磁盘，但不隔离同一账户下运行的其他程序。'),
            h('p', { style: { margin: '4px 0' } }, `私密、受限的内容只留在本机；工作、个人的内容按你给每个 AI 的授权范围提供。审计链共 ${integrity.audit_entries ?? 0} 条，只记元数据和指纹，不记正文。`))),
        h('section', { className: 'pai-panel', 'aria-label': '导出明文' },
          h('div', { className: 'pai-panel-head' },
            h('div', { className: 'pai-panel-icon pai-bg-violet' }, h(Icon, { name: 'download', size: 18 })),
            h('div', null,
              h('h2', { className: 'pai-panel-title' }, '导出 Markdown 明文'),
              h('p', { className: 'pai-panel-desc' }, '把已记住的内容导出成可以直接阅读、编辑的 .md 文件，方便迁移或自己留档。'))),
          h('div', { className: 'pai-warn-box' },
            h(Icon, { name: 'alert', size: 14 }),
            h('span', null, '导出的是明文，一旦生成就会离开加密库。请只放到你信任并受保护的位置；旧的导出文件不会跟着「忘记」或删除自动消失。')),
          h('div', { className: 'pai-export-row' },
            !confirmExport ? h('div', { className: 'pai-export-note' }, `当前有 ${rememberedCount} 条已记住的记忆可导出${unverifiedCount ? `（含 ${unverifiedCount} 条尚未确认）` : ''}；回收站里的不导出`) : null,
            exportAction),
          exportResultView),
        h('section', { className: 'pai-panel', 'aria-label': '回填 Markdown 明文' },
          h('div', { className: 'pai-panel-head' },
            h('div', { className: 'pai-panel-icon pai-bg-blue' }, h(Icon, { name: 'upload', size: 18 })),
            h('div', null,
              h('h2', { className: 'pai-panel-title' }, '回填 Markdown 明文'),
              h('p', { className: 'pai-panel-desc' }, '把小本本导出的 .md 文件重新写回这个加密库。换电脑、误删后想找回时用；只新增，不覆盖已有记忆。'))),
          h('div', { className: 'pai-warn-box' },
            h(Icon, { name: 'alert', size: 14 }),
            h('span', null, '回填会把文件里的内容作为你确认过的记忆重新写入；原编号、版本历史、来源、时间和作者不会还原，文件里改过的标题或正文按新内容导入。回收站里的同名记录不算重复，请先预览再确认。')),
          importControls),
        h('section', { className: 'pai-panel', 'aria-label': '回收站' },
          h('div', { className: 'pai-panel-head' },
            h('div', { className: 'pai-panel-icon pai-bg-rose' }, h(Icon, { name: 'trash', size: 18 })),
            h('div', null,
              h('h2', { className: 'pai-panel-title' }, `回收站${trashed.length ? ` · ${trashed.length} 条` : ''}`),
              h('p', { className: 'pai-panel-desc' }, '移进来的记忆不再被搜索到、也不会交给 AI。你可以随时恢复；彻底删除后正文和旧版本就回不来了。'))),
          trashed.length === 0
            ? h('div', { className: 'pai-export-note', style: { padding: '4px 2px' } }, '回收站是空的。在「已记住」里点垃圾桶，或同意 AI 的移除提议，都会先放到这里。')
            : trashed.map((record) => h('article', { key: record.id, className: 'pai-trash-card' },
                h('div', { className: 'pai-record-head' },
                  h('div', { className: 'pai-record-title-wrap' },
                    h('span', { className: 'pai-trash-title' }, record.title),
                    h(CatBadge, { value: record.category }),
                    h('span', { className: `pai-badge pai-badge-${(SENS[record.sensitivity] || SENS.personal).tone}` }, (SENS[record.sensitivity] || SENS.personal).label)),
                  h('span', { className: 'pai-origin' }, '移入于 ', fmtTime(record.deleted_at))),
                h('p', { className: 'pai-record-body', style: { marginTop: 6, WebkitLineClamp: 2 } }, record.body),
                h('div', { className: 'pai-trash-actions', style: { marginTop: 10 } },
                  h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: busyRecord !== null, onClick: () => onRestore(record) },
                    busyRecord === `restore:${record.id}` ? h(Icon, { name: 'refresh', size: 13, className: 'pai-spin' }) : h(Icon, { name: 'undo', size: 13 }), '恢复'),
                  h('button', { type: 'button', className: 'pai-btn pai-btn-danger pai-btn-small', disabled: busyRecord !== null, onClick: () => onPurgeRequest(record) },
                    h(Icon, { name: 'trash', size: 13 }), '彻底删除…'))))));
    }

    function ToggleSwitch({ checked, disabled, label, onChange }) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label,
        className: `pai-switch${checked ? ' pai-switch-on' : ''}`, disabled,
        onClick: () => onChange(!checked),
      }, h('span', { className: 'pai-switch-knob' }));
    }

    function CleanupSuggestionsPanel({ records, onEditRecord, onGoPending }) {
      const [state, setState] = useState(null);
      const [error, setError] = useState('');
      const [scanning, setScanning] = useState(false);
      const [sending, setSending] = useState(false);
      const [picked, setPicked] = useState(() => new Set());
      const [receipt, setReceipt] = useState(null);
      const byId = useMemo(() => new Map((records || []).map((r) => [r.id, r])), [records]);
      async function scan() {
        setScanning(true);
        try { const next = await api('/cleanup-scan'); setState(next); setError(''); setPicked(new Set()); }
        catch (e) { setError(e.message || String(e)); }
        finally { setScanning(false); }
      }
      function toggle(id) {
        setPicked((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
      }
      async function sendProposals() {
        if (!picked.size || sending) return;
        setSending(true); setError(''); setReceipt(null);
        try {
          const result = await api('/cleanup-propose', { method: 'POST', body: { ids: Array.from(picked) } });
          setReceipt(result);
          setPicked(new Set());
          const next = await api('/cleanup-scan');
          setState(next);
        } catch (e) { setError(e.message || String(e)); }
        finally { setSending(false); }
      }
      const kindLabel = { duplicate: '重复条目', stale_recent: '过期近况', long: '正文偏长' };
      const head = h('div', { className: 'pai-panel-head' },
        h('div', { className: 'pai-panel-icon pai-bg-amber' }, h(Icon, { name: 'trash', size: 18 })),
        h('div', null,
          h('h2', { className: 'pai-panel-title' }, '低频整理 · 攒着一起清'),
          h('p', { className: 'pai-panel-desc' }, '不会自动删、自动改，也不会在后台定时扫。你点了才查这一次：找出重复条目、过期「最近的事」和偏长正文；可以送进「待你确认」的只是把建议移到回收站的提案，逐条点头后才生效，移走的还能恢复。')));
      const suggestions = state && Array.isArray(state.suggestions) ? state.suggestions : [];
      const forgetable = suggestions.filter((x) => x.action === 'forget');
      return h('section', { className: 'pai-panel', 'aria-label': '低频整理建议', style: { marginTop: 14 } }, head,
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 } },
          h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: scanning || sending, onClick: scan }, scanning ? '正在翻…' : state ? '再扫一次' : '扫一遍小本本'),
          state ? h('span', { className: 'pai-panel-desc', style: { margin: 0 } }, `上次扫描 ${fmtTime(state.generated_at)} · 重复 ${state.counts?.duplicate || 0} · 过期近况 ${state.counts?.stale_recent || 0} · 偏长 ${state.counts?.long || 0}`) : null),
        error ? h('div', { className: 'pai-setting-error', role: 'alert', style: { marginTop: 8 } }, error) : null,
        receipt ? h('div', { className: 'pai-notice pai-notice-success', role: 'status', style: { marginTop: 10 } },
          h('div', null,
            h('div', null, `已送出 ${receipt.proposed?.length || 0} 条整理提案到「待你确认」${receipt.skipped?.length ? `，${receipt.skipped.length} 条没送成` : ''}。点头之前，记忆一条都没动。`),
            receipt.skipped?.length ? h('div', { style: { marginTop: 4, fontSize: '12px' } }, receipt.skipped.map((x) => `${x.title}：${x.error}`).join('；')) : null,
            receipt.proposed?.length ? h('button', { type: 'button', className: 'pai-btn pai-btn-primary pai-btn-small', style: { marginTop: 8 }, onClick: onGoPending }, '去待你确认看看') : null)) : null,
        state && !suggestions.length ? h('div', { className: 'pai-panel-desc', style: { marginTop: 10 } }, '这次没发现需要整理的地方，干干净净的。') : null,
        suggestions.length ? h('div', { style: { marginTop: 8 } }, ...suggestions.map((x) => {
          const rec = byId.get(x.record_id);
          const canSend = x.action === 'forget';
          return h('div', { key: `${x.kind}:${x.record_id}`, style: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderTop: '1px solid rgba(100, 86, 188, .11)' } },
            canSend ? h('input', { type: 'checkbox', checked: picked.has(x.record_id), disabled: sending, onChange: () => toggle(x.record_id), 'aria-label': `选中 ${x.title}`, style: { marginTop: 4 } }) : h('span', { style: { width: 13, flex: '0 0 13px' } }),
            h('div', { style: { minWidth: 0, flex: '1 1 200px' } },
              h('div', { style: { fontSize: '13px', fontWeight: 650, lineHeight: 1.55 } }, h('span', { className: 'pai-badge pai-badge-amber', style: { marginRight: 6 } }, kindLabel[x.kind] || x.kind), x.title),
              h('div', { className: 'pai-panel-desc', style: { marginTop: 3 } }, x.reason)),
            x.action === 'edit' && rec ? h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: sending, onClick: () => onEditRecord(rec) }, '去编辑') : null);
        }),
          forgetable.length ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 } },
            h('button', { type: 'button', className: 'pai-btn pai-btn-primary pai-btn-small', disabled: !picked.size || sending, onClick: sendProposals }, sending ? '正在送…' : `把选中的 ${picked.size} 条送进「待你确认」`),
            h('span', { className: 'pai-panel-desc', style: { margin: 0 } }, '只会新建待确认的提案，不会直接移走任何一条。')) : null) : null);
    }

    function RecallStatusPanel({ records, onEditRecord, onForgetRecord }) {
      const [state, setState] = useState(null);
      const [error, setError] = useState('');
      const [busyId, setBusyId] = useState('');
      const loadStatus = useCallback(async (silent = false) => {
        try {
          const next = await api('/recall-status');
          setState(next);
          setError('');
        } catch (e) {
          if (!silent) setError(e.message || String(e));
        }
      }, []);
      useEffect(() => {
        let alive = true;
        const tick = async (silent) => {
          try {
            const next = await api('/recall-status');
            if (alive) { setState(next); setError(''); }
          } catch (e) { if (alive && !silent) setError(e.message || String(e)); }
        };
        tick(false);
        const timer = setInterval(() => tick(true), 5000);
        return () => { alive = false; clearInterval(timer); };
      }, []);
      const byId = useMemo(() => new Map((records || []).map((r) => [r.id, r])), [records]);
      async function feedback(id, action, title) {
        if (busyId) return;
        setBusyId(id);
        try {
          await api('/recall-feedback', { method: 'POST', body: { id, title, action } });
          await loadStatus(true);
        } catch (e) { setError(e.message || String(e)); }
        finally { setBusyId(''); }
      }
      const last = state && state.last ? state.last : null;
      const history = state && Array.isArray(state.history) ? state.history : [];
      const muted = state && Array.isArray(state.feedback) ? state.feedback : [];
      const mutedSet = new Set(muted.map((x) => x.id));
      const labelFor = (e) => {
        if (!e) return '';
        if (!e.ok) return `查询失败：${e.error || '未知错误'}`;
        if (e.skipped) return '这轮不需要查库（寒暄或没有实质内容），没有注入。';
        if (!e.injected_items && e.muted_count) return '相关条目都被你标成少提了，这轮没有注入。';
        if (!e.injected_items) return `没有真正相关的记忆，没有注入（${e.decision || e.engine || '无匹配'}）。`;
        return `注入 ${e.injected_items} 条 · ${e.used_chars ?? 0} 字 · 约 ${e.estimated_tokens ?? '?'} tokens`;
      };
      const shell = (children) => h('div', { className: 'pai-pane', style: { marginTop: 14 } }, children);
      const panelHead = h('div', { className: 'pai-panel-head' },
        h('div', { className: 'pai-panel-icon pai-bg-blue' }, h(Icon, { name: 'sparkles', size: 18 })),
        h('div', null,
          h('h2', { className: 'pai-panel-title' }, '召回透明 · 最近注入'),
          h('p', { className: 'pai-panel-desc' }, '看看小本本这一轮有没有被查、带进了哪几条、大约占多少 token。平时只记标题、编号、日期和计数；查询原文、密钥和记忆正文不写进这份日志。')));
      if (!state && !error) return shell(h('section', { className: 'pai-panel', 'aria-label': '召回透明' }, panelHead, h('div', { className: 'pai-panel-desc', style: { marginTop: 10 } }, '正在读取召回记录…')));
      if (!state) return shell(h('section', { className: 'pai-panel', 'aria-label': '召回透明' }, panelHead,
        h('div', { className: 'pai-setting-error', style: { marginTop: 10 } }, error || '召回状态暂时读不到。'),
        h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', onClick: () => loadStatus(false) }, '再读一次')));
      const itemRow = (item, transient) => {
        const rec = byId.get(item.id);
        const isMuted = mutedSet.has(item.id);
        const cat = CATS[item.category] ? CATS[item.category].label : (item.category || '未分类');
        const title = (rec && rec.title) || item.title || item.id;
        return h('div', { key: item.id, style: { padding: '11px 0', borderTop: '1px solid rgba(100, 86, 188, .11)' } },
          h('div', { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } },
            h('div', { style: { minWidth: 0, flex: '1 1 240px' } },
              h('div', { style: { fontWeight: 650, fontSize: '13px', lineHeight: 1.55 } }, title, item.stale ? h('span', { className: 'pai-badge pai-badge-amber', style: { marginLeft: 6 } }, '可能已过期') : null),
              h('div', { style: { fontSize: '11.8px', color: 'var(--pai-text2)', marginTop: 3, lineHeight: 1.6 } },
                `${cat} · 记录于 ${item.recorded_at ? fmtTime(item.recorded_at) : '未知时间'}${Number.isFinite(item.age_days) ? `（${item.age_days} 天前）` : ''} · v${item.version || 1}`,
                trustMeta(item.trust).label ? ` · ${trustMeta(item.trust).label}` : '',
                Number.isFinite(item.score) ? ` · 相关度 ${Math.round(item.score * 100)}%` : '',
                item.score === null || item.score === undefined ? '' : '') ),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
              transient ? h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: !!busyId || isMuted, onClick: () => feedback(item.id, 'mute', item.title) }, busyId === item.id ? '记下…' : isMuted ? '已标少提' : '不相关，以后少提') : null,
              rec ? h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: !!busyId, onClick: () => onEditRecord(rec) }, h(Icon, { name: 'edit', size: 12 }), '编辑') : null,
              rec ? h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: !!busyId, onClick: () => onForgetRecord(rec) }, h(Icon, { name: 'trash', size: 12 }), '移到回收站') : null)),
          transient && item.excerpt ? h('p', { style: { margin: '7px 0 0', fontSize: '12.2px', lineHeight: 1.7, color: 'var(--pai-text2)', whiteSpace: 'pre-wrap' } }, item.excerpt) : null);
      };
      return shell(
        h('section', { className: 'pai-panel', 'aria-label': '召回透明与注入记录' }, panelHead,
          h('div', { className: 'pai-setting-row' },
            h('div', { className: 'pai-setting-copy' },
              h('div', { className: 'pai-setting-title' }, state.enabled ? `自动召回已开启 · 每轮预算上限 ${state.budget_chars} 字` : '自动召回未开启'),
              h('div', { className: 'pai-setting-desc' }, `本次启动已调用 ${state.calls || 0} 次，失败 ${state.failures || 0} 次。只在与眼下话题真正相关时自动取出最多 ${last?.max_items ?? 4} 条；不相关、寒暄或低信号就空着，不占上下文。`))),
          error ? h('div', { className: 'pai-setting-error', role: 'alert', style: { marginBottom: 8 } }, error) : null,
          h('div', { style: { marginTop: 4 } },
            h('div', { style: { fontSize: '12.4px', fontWeight: 650, color: 'var(--pai-text)' } }, '最近一次'),
            !last ? h('div', { className: 'pai-panel-desc', style: { marginTop: 6 } }, '从插件启动到现在还没有触发过自动召回。发一条消息后再回来看。') : h(React.Fragment, null,
              h('div', { className: 'pai-panel-desc', style: { marginTop: 4 } }, `${fmtTime(last.at)} · ${labelFor(last)}`),
              last.ok && Array.isArray(last.items) && last.items.length ? h('div', { style: { marginTop: 6 } }, ...last.items.map((item) => itemRow(item, true))) : null,
              last.ok && last.muted_count ? h('div', { className: 'pai-panel-desc', style: { marginTop: 4 } }, `其中 ${last.muted_count} 条按你的反馈跳过了。`) : null)),
          muted.length ? h('div', { style: { marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(100, 86, 188, .11)' } },
            h('div', { style: { fontSize: '12.4px', fontWeight: 650 } }, `标了「以后少提」的记忆 · ${muted.length} 条`),
            h('div', { className: 'pai-panel-desc', style: { marginTop: 3 } }, '只是不再自动塞进对话，记忆本身没动，手动搜还是能查到。'),
            ...muted.map((x) => h('div', { key: x.id, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '7px 0' } },
              h('span', { style: { fontSize: '12.4px', lineHeight: 1.55 } }, x.title || x.id),
              h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: !!busyId, onClick: () => feedback(x.id, 'restore', x.title) }, '恢复自动召回')))) : null,
          history.length ? h('details', { style: { marginTop: 12 } },
            h('summary', { style: { cursor: 'pointer', fontSize: '12.4px', fontWeight: 650, color: 'var(--pai-text2)' } }, `最近 ${history.length} 次召回记录（重启后仍保留，不含正文）`),
            ...history.slice(0, 12).map((e, i) => h('div', { key: `${e.at || ''}-${i}`, style: { fontSize: '12px', lineHeight: 1.65, padding: '6px 0', color: 'var(--pai-text2)', borderBottom: '1px solid rgba(100, 86, 188, .08)' } },
              `${fmtTime(e.at)} · ${labelFor(e)}${e.ok && Array.isArray(e.items) && e.items.length ? ` · ${e.items.map((x) => x.title).join('；')}` : ''}`))) : null));
    }

    function extractionLastMessage(extract) {
      const last = extract?.last;
      if (!last) return extract?.enabled ? '还没有运行过；下一轮回复结束后会在这里记一笔。' : '还没有运行过。';
      if (last.status === 'no_model') return '最近一次：没找到当前会话的模型路由，没有发起提炼。';
      if (last.status === 'failed') return `最近一次：提炼失败，${last.error || '模型没有返回可用结果'}`;
      if (last.status === 'no_candidates') return '最近一次：已运行，没有找到值得留下的新线索。';
      if (last.status === 'duplicates') return '最近一次：已运行，找到的线索都已存在，没有重复提交。';
      if (last.status === 'duplicate_turn') return '最近一次：这一轮已经处理过，没有重复运行。';
      if (last.status === 'hook_failed') return `最近一次：没运行起来，${last.error || '钩子执行出错'}`;
      if (last.status === 'proposed') return `最近一次：已运行，提交了 ${Number(last.proposed) || 0} 条线索，正在「待你确认」等你决定。`;
      return last.ok === true ? '最近一次：已运行。' : '最近一次：没有跑成。';
    }

    function SettingsPanel({ data, loading, busy, error, onToggle, onDownload, onRefresh, onShowGuide }) {
      if (loading && !data) {
        return h('div', { className: 'pai-pane' },
          h('section', { className: 'pai-panel' }, h('div', { className: 'pai-panel-desc' }, '正在读取开关状态…')));
      }
      if (!data) {
        return h('div', { className: 'pai-pane' },
          h('section', { className: 'pai-panel' },
            h('div', { className: 'pai-panel-desc pai-setting-error' }, error || '开关状态暂时读不到。'),
            h('div', { className: 'pai-setting-actions' },
              h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', onClick: onRefresh }, '再读一次'))));
      }
      const s = data.settings || {};
      const c = data.capabilities || {};
      const m = data.model || {};
      const locked = data.locked || {};
      const installed = c.semanticInstalled === true;
      const downloading = m.active === true;
      const pct = m.total_bytes > 0 ? Math.min(100, Math.max(0, Math.round((m.received_bytes || 0) * 100 / m.total_bytes))) : 0;
      const semanticDisabled = busy || downloading || (!installed && !s.semanticEnabled) || locked.semanticEnabled === true;
      const extractDisabled = busy || locked.autoExtract === true || (!c.llmAvailable && !s.autoExtract);
      const chatDisabled = busy || locked.autoExtractInChat === true || locked.autoExtract === true || !s.autoExtract || !c.llmAvailable;
      return h('div', { className: 'pai-pane', role: 'tabpanel', 'aria-label': '设置与开关' },
        h('section', { className: 'pai-panel', 'aria-label': '可选能力开关' },
          h('div', { className: 'pai-panel-head' },
            h('div', { className: 'pai-panel-icon pai-bg-violet' }, h(Icon, { name: 'sparkles', size: 18 })),
            h('div', null,
              h('h2', { className: 'pai-panel-title' }, '设置与开关'),
              h('p', { className: 'pai-panel-desc' }, '新装默认开启自动召回和自动提炼；已经保存的开关按你的选择保留，明确关掉的不会因为升级被改回去。离线语义模型按需下载。改动立刻生效，只保存在本机。记忆加密存在本机；自动提炼时，这轮对话会交给当前模型处理。'))),
          error ? h('div', { className: 'pai-notice pai-notice-error', role: 'alert', style: { marginBottom: 10 } },
            h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          h('div', null,
            h('div', { className: 'pai-setting-row' },
              h('div', { className: 'pai-setting-copy' },
                h('div', { className: 'pai-setting-title' }, '离线语义召回'),
                h('div', { className: 'pai-setting-desc' }, '开启后，搜索能认出近义说法和换了句子的问法。模型默认不下载，也不随插件包附带；需要时点这里下载，装在本机后可随时关掉。'),
                h('div', { className: 'pai-model-box' },
                  h('div', null, downloading
                    ? `正在下载离线模型… ${pct}% · ${fmtBytes(m.received_bytes || 0)} / ${fmtBytes(m.total_bytes || 0)}`
                    : m.error
                      ? `没下成：${m.error}`
                      : installed
                        ? `模型已在本机（${fmtBytes(m.installed_bytes || m.total_bytes || 0)}）。关掉后只走关键词匹配。`
                        : `模型还没下载（约 ${fmtBytes(m.total_bytes || 0)}）。当前搜索只走关键词和字段匹配。`),
                  downloading ? h('div', { className: 'pai-model-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct }, h('span', { style: { width: `${pct}%` } })) : null),
                h('div', { className: 'pai-setting-actions' },
                  h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', disabled: busy || downloading, onClick: onRefresh }, h(Icon, { name: 'refresh', size: 13 }), '刷新状态'),
                  !installed && !downloading
                    ? h('button', { type: 'button', className: 'pai-btn pai-btn-primary pai-btn-small', disabled: busy, onClick: onDownload }, h(Icon, { name: 'download', size: 13 }), m.error ? '重新下载离线模型' : '下载离线模型')
                    : null)),
              h('div', { className: 'pai-setting-side' },
                h('span', { className: 'pai-setting-state' }, locked.semanticEnabled === true ? '插件配置已关闭' : downloading ? '下载中' : installed ? (s.semanticEnabled ? '已开启' : '已下载 · 关') : '未启用'),
                h(ToggleSwitch, { checked: s.semanticEnabled === true && installed, disabled: semanticDisabled, label: '离线语义召回开关', onChange: (value) => onToggle('semanticEnabled', value) }))),
            h('div', { className: 'pai-setting-row' },
              h('div', { className: 'pai-setting-copy' },
                h('div', { className: 'pai-setting-title' }, '自动提炼候选记忆'),
                h('div', { className: 'pai-setting-desc' }, '开启后，每轮回复结束会用当前模型在后台读一遍这轮对话，挑最多 2 条可复用的工作线索。每轮会多一次后台模型请求，可能产生费用，计费以你的账号账单为准；结果只进「待你确认」，你同意才会写入。')),
              h('div', { className: 'pai-setting-side' },
                h('span', { className: 'pai-setting-state' }, locked.autoExtract === true ? '插件配置已关闭' : s.autoExtract ? (c.autoExtractReady ? '已开启' : '通道不可用') : '已关闭'),
                h(ToggleSwitch, { checked: s.autoExtract === true, disabled: extractDisabled, label: '自动提炼候选记忆开关', onChange: (value) => onToggle('autoExtract', value) }))),
            h('div', { className: 'pai-setting-row pai-setting-nested' },
              h('div', { className: 'pai-setting-copy' },
                h('div', { className: 'pai-setting-title' }, '把提炼结果放到对话里提醒'),
                h('div', { className: 'pai-setting-desc' }, '开启后只在你最新一条回复下方挂一张待确认卡片，不会另发 AI 消息。关掉后结果仍在「待你确认」里，只是不在对话里出现。')),
              h('div', { className: 'pai-setting-side' },
                h('span', { className: 'pai-setting-state' }, locked.autoExtractInChat === true ? '插件配置已关闭' : !s.autoExtract ? '先开自动提炼' : !c.llmAvailable ? '通道不可用' : s.autoExtractInChat ? '对话里提醒' : '只在设置里'),
                h(ToggleSwitch, { checked: s.autoExtractInChat === true, disabled: chatDisabled, label: '自动提炼结果在对话里提醒的开关', onChange: (value) => onToggle('autoExtractInChat', value) })))),
          data.extract ? h('div', { className: 'pai-model-box pai-extract-status', 'aria-label': '自动提炼运行情况' },
            h('strong', null, '自动提炼运行情况'),
            h('div', null, `本次 DSH 启动后：尝试 ${Number(data.extract.calls) || 0} 次 · 提交候选 ${Number(data.extract.proposed) || 0} 条 · 失败 ${Number(data.extract.failures) || 0} 次`),
            h('div', { className: 'pai-extract-last' }, extractionLastMessage(data.extract)),
            h('div', null, '记忆加密存在本机；自动提炼时，这轮对话会交给当前模型处理。这里只记录运行次数和最近一次结果，不读取账号账单，也不估算 token 或费用。')) : null,
          h('div', { className: 'pai-setting-actions' },
            h('button', { type: 'button', className: 'pai-btn pai-btn-ghost pai-btn-small', onClick: onShowGuide }, '再看一次新手指引'))));
    }

    // Shown at the top of the notebook until the owner confirms the recovery
    // key has been written down somewhere offline. The key is only handed out
    // while the pending notice exists; confirming deletes it on the plugin side.
    function RecoveryKeyCard({ state, busy, copied, error, onCopy, onAck }) {
      if (!state || !state.pending || !state.key) return null;
      return h('section', { className: 'pai-recovery', role: 'alert', 'aria-label': '请保存恢复密钥' },
        h('div', { className: 'pai-recovery-head' },
          h('div', { className: 'pai-recovery-icon' }, h(Icon, { name: 'shield', size: 22 })),
          h('div', { style: { minWidth: 0 } },
            h('h2', { className: 'pai-recovery-title' }, '先别关——把这串恢复密钥收好'),
            h('p', { className: 'pai-recovery-desc' }, '记忆库用你这台 Windows 账号加密保护。哪天 Windows 账号损坏、重装系统或换了电脑，本地密钥就解不开，里面的记忆会全部丢失；只有这串恢复密钥能把它们重新打开。'))),
        h('div', { className: 'pai-recovery-key', 'aria-label': '恢复密钥' }, state.key),
        h('p', { className: 'pai-recovery-hint' }, '它只在这里显示这一次。请现在手抄到纸上或存进离线密码管理器，别留在这台电脑上；谁拿到它都能解密你的记忆库。'),
        error ? h('div', { className: 'pai-recovery-error', role: 'alert' }, error) : null,
        h('div', { className: 'pai-recovery-actions' },
          h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', onClick: onCopy },
            h(Icon, { name: copied ? 'check' : 'save', size: 14 }), copied ? '已复制' : '复制密钥'),
          h('button', { type: 'button', className: 'pai-btn pai-btn-primary', disabled: busy, onClick: onAck },
            busy ? '正在记下…' : '我已抄好，保存到安全位置')));
    }

    function App() {
      const [data, setData] = useState(null);
      const [loading, setLoading] = useState(true);
      const [refreshing, setRefreshing] = useState(false);
      const [loadError, setLoadError] = useState('');
      const [tab, setTab] = useState('pending');
      const [notice, setNotice] = useState(null);
      const [busyId, setBusyId] = useState(null);
      const [busyDecision, setBusyDecision] = useState(null);
      const [busyRecord, setBusyRecord] = useState(null);
      const [query, setQuery] = useState('');
      const [catFilter, setCatFilter] = useState('all');
      const [expanded, setExpanded] = useState({});
      const [editor, setEditor] = useState(null);
      const [saving, setSaving] = useState(false);
      const [saveError, setSaveError] = useState('');
      const [purgeTarget, setPurgeTarget] = useState(null);
      const [confirmExport, setConfirmExport] = useState(false);
      const [exportBusy, setExportBusy] = useState(false);
      const [exportResult, setExportResult] = useState(null);
      const [importBusy, setImportBusy] = useState(false);
      const [importPlan, setImportPlan] = useState(null);
      const [importResult, setImportResult] = useState(null);
      const [importError, setImportError] = useState('');
      const [importFiles, setImportFiles] = useState([]);
      const importInputRef = useRef(null);
      const [settingsData, setSettingsData] = useState(null);
      const [settingsLoading, setSettingsLoading] = useState(false);
      const [settingsBusy, setSettingsBusy] = useState(false);
      const [settingsError, setSettingsError] = useState('');
      const [recovery, setRecovery] = useState(null);
      const [recoveryBusy, setRecoveryBusy] = useState(false);
      const [recoveryCopied, setRecoveryCopied] = useState(false);
      const [recoveryError, setRecoveryError] = useState('');
      const [guideDismissed, setGuideDismissed] = useState(readGuideDismissed);
      const busyRef = useRef(false);
      const aliveRef = useRef(true);
      const quietTickRef = useRef(false);
      // Polling reads only the cheap overview. Reuse the last successful
      // verification while the vault's committed state epoch is unchanged;
      // a manual refresh or any owner mutation asks Core to verify again.
      const integrityCacheRef = useRef({ epoch: null, value: null });

      const load = useCallback(async (silent = false) => {
        if (!silent) setRefreshing(true);
        try {
          const next = await api(silent ? '/overview?quick=1' : '/overview');
          let hydrated = next;
          if (!hydrated.integrity) {
            const cached = integrityCacheRef.current;
            if (cached.value && cached.epoch === hydrated.state_epoch) {
              hydrated = { ...hydrated, integrity: cached.value };
            } else {
              // Somebody changed the vault since our last check. Pay for one
              // full verification now, then resume using the cached result.
              hydrated = await api('/overview');
            }
          }
          if (hydrated.integrity && hydrated.integrity.ok === true) {
            integrityCacheRef.current = { epoch: hydrated.state_epoch, value: hydrated.integrity };
          } else {
            integrityCacheRef.current = { epoch: null, value: null };
          }
          if (!aliveRef.current) return;
          setData(hydrated);
          setLoadError('');
        } catch (e) {
          if (!aliveRef.current) return;
          if (!silent) setLoadError(e.message || String(e));
          else quietTickRef.current = true;
        } finally {
          if (!aliveRef.current) return;
          setLoading(false);
          if (!silent) setRefreshing(false);
        }
      }, []);

      useEffect(() => {
        aliveRef.current = true;
        load(false);
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible' && !busyRef.current && !exportBusy && !busyRecord && !editor) load(true);
        }, 15000);
        return () => { aliveRef.current = false; clearInterval(timer); };
      }, [load, exportBusy, busyRecord, editor]);

      useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), 6500);
        return () => clearTimeout(timer);
      }, [notice]);

      useEffect(() => {
        let alive = true;
        api('/recovery').then((r) => { if (alive) setRecovery(r); }).catch(() => { /* reminder is best-effort; the panel still works */ });
        return () => { alive = false; };
      }, []);

      async function copyRecoveryKey() {
        try {
          await navigator.clipboard.writeText(recovery?.key || '');
          setRecoveryCopied(true);
          setTimeout(() => setRecoveryCopied(false), 2500);
        } catch (e) {
          setRecoveryError('没能自动复制，请手动选中上面这串密钥抄下来。');
        }
      }

      function dismissGuide() {
        storeGuideDismissed(true);
        setGuideDismissed(true);
      }

      function reopenGuide() {
        storeGuideDismissed(false);
        setGuideDismissed(false);
        setTab('pending');
      }

      async function acknowledgeRecovery() {
        if (recoveryBusy) return;
        setRecoveryBusy(true);
        setRecoveryError('');
        try {
          setRecovery(await api('/recovery/ack', { method: 'POST', body: {} }));
        } catch (e) {
          setRecoveryError(e.message || String(e));
        } finally {
          setRecoveryBusy(false);
        }
      }

      useEffect(() => {
        if (tab === 'settings' || !settingsData) loadSettings(false);
      }, [tab]);

      useEffect(() => {
        if (tab !== 'settings' || !settingsData || !settingsData.model || !settingsData.model.active) return undefined;
        const timer = setInterval(() => loadSettings(true), 650);
        return () => clearInterval(timer);
      }, [tab, settingsData && settingsData.model ? settingsData.model.active : false]);

      async function onDecide(item, decision) {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusyId(item.id);
        setBusyDecision(decision);
        setNotice(null);
        try {
          await api('/decide', { method: 'POST', body: { id: item.id, decision } });
          let text;
          if (decision === 'reject') text = item.kind === 'forget' ? '好，这条记忆先留着。' : '好，这条先不记。';
          else if (item.kind === 'new') text = '记下了。以后相关时，它会按你的授权范围帮上忙。';
          else if (item.kind === 'update') text = '改好了。新内容已替换，原版本留在版本历史里。';
          else text = '已移入回收站。它不再参与搜索，要恢复或彻底删除可以去「数据与导出」。';
          setNotice({ kind: 'success', text });
          await load(false);
        } catch (e) {
          setNotice({ kind: 'error', text: `没办成：${e.message || String(e)}` });
          await load(false);
        } finally {
          busyRef.current = false;
          setBusyId(null);
          setBusyDecision(null);
        }
      }

      async function saveRecord(payload) {
        if (!editor || saving) return;
        setSaving(true);
        setSaveError('');
        try {
          if (editor.mode === 'add') {
            await api('/owner-add', { method: 'POST', body: payload });
            setEditor(null);
            setCatFilter('all');
            setTab('records');
            setNotice({ kind: 'success', text: '记下了，是你亲手写的那条。' });
          } else {
            await api('/owner-update', { method: 'POST', body: { id: editor.record.id, expected_version: editor.record.version, record: payload } });
            setEditor(null);
            setNotice({ kind: 'success', text: '改好了，这条算你确认过了；旧版本还在加密库里留着。' });
          }
          await load(false);
        } catch (e) {
          setSaveError(`没保存上：${e.message || String(e)}`);
        } finally {
          setSaving(false);
        }
      }

      async function recordAction(verb, record, successText) {
        if (busyRecord !== null) return;
        setBusyRecord(verb === 'restore' ? `restore:${record.id}` : record.id);
        setNotice(null);
        try {
          await api(`/owner-${verb}`, { method: 'POST', body: { id: record.id } });
          setNotice({ kind: 'success', text: successText });
          if (verb === 'trash') {
            setExpanded((prev) => { const n = { ...prev }; delete n[record.id]; return n; });
            await load(false);
          } else {
            await load(false);
          }
        } catch (e) {
          setNotice({ kind: 'error', text: `没办成：${e.message || String(e)}` });
          await load(false);
        } finally {
          setBusyRecord(null);
        }
      }

      async function confirmRecord(record) {
        if (busyRecord !== null) return;
        setBusyRecord(`confirm:${record.id}`);
        setNotice(null);
        try {
          const keep = {
            category: record.category, title: record.title, body: record.body,
            project: record.project || '', tags: Array.isArray(record.tags) ? record.tags : [],
            sensitivity: record.sensitivity,
          };
          await api('/owner-update', { method: 'POST', body: { id: record.id, expected_version: record.version, record: keep } });
          setNotice({ kind: 'success', text: '已确认采用，以后相关时会自动带入对话。标题、正文和原作者都没改。' });
          await load(false);
        } catch (e) {
          setNotice({ kind: 'error', text: `没确认成：${e.message || String(e)}` });
          await load(false);
        } finally {
          setBusyRecord(null);
        }
      }

      async function doPurge() {
        if (!purgeTarget) return;
        const record = purgeTarget;
        if (busyRecord !== null) return;
        busyRef.current = true;
        setPurgeTarget(null);
        setBusyRecord(record.id);
        setNotice(null);
        try {
          await api('/owner-purge', { method: 'POST', body: { id: record.id } });
          setNotice({ kind: 'success', text: '彻底删掉了。这条的正文、旧版本和回收站记录都已经从加密库里清走；已有的导出文件不会自动消失。' });
          await load(false);
        } catch (e) {
          setNotice({ kind: 'error', text: `没删成：${e.message || String(e)}` });
          await load(false);
        } finally {
          busyRef.current = false;
          setBusyRecord(null);
        }
      }

      async function onExport() {
        if (exportBusy) return;
        setExportBusy(true);
        setNotice(null);
        try {
          const r = await api('/export', { method: 'POST', body: { confirm: true } });
          setExportResult({ count: r.count, out_dir: r.out_dir });
          setConfirmExport(false);
          setNotice({ kind: 'success', text: `已导出 ${r.count ?? 0} 条明文 Markdown，请妥善保管。` });
        } catch (e) {
          setNotice({ kind: 'error', text: `导出没有成功：${e.message || String(e)}` });
        } finally {
          setExportBusy(false);
        }
      }

      async function onImportPick(event) {
        const picked = Array.from((event.target && event.target.files) || []);
        event.target.value = '';
        if (!picked.length || importBusy) return;
        setImportBusy(true);
        setImportError('');
        setImportPlan(null);
        setImportResult(null);
        setNotice(null);
        try {
          const files = await Promise.all(picked.map(async (file) => ({ name: file.name, text: await file.text() })));
          const plan = await api('/import/preview', { method: 'POST', body: { files } });
          setImportFiles(files);
          setImportPlan(plan);
        } catch (e) {
          setImportFiles([]);
          setImportError(e.message || String(e));
          setNotice({ kind: 'error', text: `没能预览这些文件：${e.message || String(e)}` });
        } finally {
          setImportBusy(false);
        }
      }

      async function onImportCommit() {
        if (importBusy || !importPlan || !importFiles.length) return;
        const ready = importPlan.counts && importPlan.counts.ready ? importPlan.counts.ready : 0;
        if (!ready) return;
        setImportBusy(true);
        setImportError('');
        setNotice(null);
        try {
          const r = await api('/import/commit', { method: 'POST', body: { files: importFiles, confirm: true } });
          const c = r.counts || { imported: 0, skipped: 0, failed: 0 };
          setImportResult(r);
          setImportPlan(null);
          setImportFiles([]);
          const text = `回填完成：导入 ${c.imported} 条，跳过 ${c.skipped} 条${c.failed ? `，${c.failed} 条失败` : ''}。`;
          setNotice({ kind: c.failed ? 'error' : 'success', text });
          await load(false);
        } catch (e) {
          setImportError(e.message || String(e));
          setNotice({ kind: 'error', text: `没有导入成功：${e.message || String(e)}` });
        } finally {
          setImportBusy(false);
        }
      }

      function onImportReset() {
        if (importBusy) return;
        setImportPlan(null);
        setImportFiles([]);
        setImportResult(null);
        setImportError('');
        if (importInputRef.current) importInputRef.current.value = '';
      }

      async function loadSettings(silent = false) {
        const wasDownloading = !!(settingsData && settingsData.model && settingsData.model.active);
        if (!silent) setSettingsLoading(true);
        try {
          const next = await api('/settings');
          setSettingsData(next);
          setSettingsError('');
          if (wasDownloading && !(next.model && next.model.active) && next.capabilities && next.capabilities.semanticInstalled) {
            setNotice({ kind: 'success', text: '离线模型下好了，语义召回已经打开。想关随时回「设置与开关」。' });
          }
        } catch (e) {
          if (!silent) setSettingsError(e.message || String(e));
        } finally {
          if (!silent) setSettingsLoading(false);
        }
      }

      async function onToggleSetting(key, value) {
        if (settingsBusy) return;
        setSettingsBusy(true);
        setSettingsError('');
        try {
          const next = await api('/settings', { method: 'POST', body: { [key]: value } });
          setSettingsData(next);
          if (key === 'semanticEnabled') {
            setNotice({ kind: 'success', text: value ? '语义召回开了，之后的搜索会带上近义匹配。' : '语义召回关了，搜索照旧，只走关键词匹配。' });
          } else if (key === 'autoExtract') {
            setNotice({ kind: 'success', text: value ? '自动提炼开了。结果只会先放进「待你确认」，不会自己写进记忆。' : '自动提炼关掉了，之后回复结束不会再多跑一次后台请求。' });
          } else if (key === 'autoExtractInChat') {
            setNotice({ kind: 'success', text: value ? '开了。提炼出的候选会挂在最新回复下方，等你看。' : '关了，提炼结果只在插件的「待你确认」里看。' });
          }
        } catch (e) {
          setSettingsError(e.message || String(e));
        } finally {
          setSettingsBusy(false);
        }
      }

      async function onDownloadModel() {
        if (settingsBusy) return;
        setSettingsBusy(true);
        setSettingsError('');
        try {
          const next = await api('/settings/model/download', { method: 'POST', body: {} });
          setSettingsData(next);
          if (next.model && !next.model.active && next.capabilities && next.capabilities.semanticInstalled) {
            setNotice({ kind: 'success', text: '离线模型已经在本机了，语义召回已打开。' });
          }
        } catch (e) {
          setSettingsError(e.message || String(e));
        } finally {
          setSettingsBusy(false);
        }
      }

      const notebook = summarizeNotebook(data);
      const { records } = notebook;
      const categoryCounts = useMemo(() => {
        const counts = { all: records.length, about_owner: 0, work_experience: 0, project_decision: 0, recent_happenings: 0, uncategorized: 0 };
        for (const r of records) counts[normCat(r.category)] += 1;
        return counts;
      }, [records]);
      const filteredRecords = useMemo(() => {
        const q = query.trim().toLowerCase();
        return records.filter((r) => {
          if (catFilter !== 'all' && normCat(r.category) !== catFilter) return false;
          if (!q) return true;
          return [r.title, r.body, r.project, ...(Array.isArray(r.tags) ? r.tags : []), catOf(r).label].join(' ').toLowerCase().includes(q);
        });
      }, [records, query, catFilter]);

      if (loading && !data) {
        return h('div', { className: 'pai-root' },
          h(Hero, { data: null }),
          h(RecoveryKeyCard, { state: recovery, busy: recoveryBusy, copied: recoveryCopied, error: recoveryError, onCopy: copyRecoveryKey, onAck: acknowledgeRecovery }),
          h('div', { className: 'pai-loadcard', style: { marginTop: 14 } },
            h('div', { className: 'pai-loader', 'aria-hidden': 'true' }),
            h('div', { className: 'pai-loadcard-title' }, '正在打开加密记忆库…'),
            h('div', { className: 'pai-loadcard-desc' }, '正在本机解密并校验完整性。')));
      }
      if (!data) {
        return h('div', { className: 'pai-root' },
          h(Hero, { data: null }),
          h(RecoveryKeyCard, { state: recovery, busy: recoveryBusy, copied: recoveryCopied, error: recoveryError, onCopy: copyRecoveryKey, onAck: acknowledgeRecovery }),
          h('div', { className: 'pai-loadcard', style: { marginTop: 14 } },
            h('div', { className: 'pai-empty-icon pai-bg-rose', style: { marginBottom: 0 } }, h(Icon, { name: 'alert', size: 22 })),
            h('div', { className: 'pai-loadcard-title' }, '记忆库暂时打不开'),
            h('div', { className: 'pai-loadcard-desc' }, loadError || '本地记忆库服务没有返回数据。'),
            h('button', { type: 'button', className: 'pai-btn pai-btn-primary', disabled: refreshing, onClick: () => load(false) },
              h(Icon, { name: 'refresh', size: 14, className: refreshing ? 'pai-spin' : undefined }), refreshing ? '再试一次…' : '再试一次')));
      }

      const { pending, trashed, rememberedCount, awaitingConfirmationCount } = notebook;
      const newNotebook = rememberedCount === 0 && pending.length === 0 && trashed.length === 0;
      const showGuide = !guideDismissed && (newNotebook || pending.length > 0);
      const guide = showGuide
        ? h(GettingStarted, {
          settings: settingsData,
          onWrite: () => { setSaveError(''); setEditor({ mode: 'add' }); },
          onOpenSettings: () => setTab('settings'),
          onDismiss: dismissGuide,
        }) : null;
      const tabs = [
        { id: 'pending', label: VIEW_LABELS.awaiting, count: awaitingConfirmationCount, icon: 'inbox' },
        { id: 'records', label: VIEW_LABELS.remembered, count: rememberedCount, icon: 'book' },
        { id: 'data', label: '数据与导出', count: null, icon: 'shield' },
        { id: 'settings', label: '设置与开关', count: null, icon: 'sparkles' },
      ];
      const filterKeys = ['all', ...CAT_KEYS];
      if (categoryCounts.uncategorized > 0) filterKeys.push('uncategorized');

      return h('div', { className: 'pai-root' },
        h(Hero, { data }),
        h(RecoveryKeyCard, { state: recovery, busy: recoveryBusy, copied: recoveryCopied, error: recoveryError, onCopy: copyRecoveryKey, onAck: acknowledgeRecovery }),
        notice ? h('div', { className: `pai-notice pai-notice-${notice.kind}`, role: notice.kind === 'error' ? 'alert' : 'status' },
          h(Icon, { name: notice.kind === 'error' ? 'alert' : 'checkCircle', size: 15 }),
          h('span', null, notice.text)) : null,
        !notice && loadError ? h('div', { className: 'pai-notice pai-notice-error', role: 'alert' },
          h(Icon, { name: 'alert', size: 15 }), h('span', null, `刷新没成功：${loadError}`)) : null,
        h('section', { className: 'pai-stats', 'aria-label': '记忆库概览' },
          h('div', { className: `pai-stat${awaitingConfirmationCount > 0 ? ' pai-stat-warm' : ''}` },
            h('div', { className: 'pai-stat-icon pai-bg-amber' }, h(Icon, { name: 'inbox', size: 18 })),
            h('div', { style: { minWidth: 0 } }, h('div', { className: 'pai-stat-num' }, awaitingConfirmationCount), h('div', { className: 'pai-stat-label' }, VIEW_LABELS.awaiting))),
          h('div', { className: 'pai-stat' },
            h('div', { className: 'pai-stat-icon pai-bg-green' }, h(Icon, { name: 'checkCircle', size: 18 })),
              h('div', { style: { minWidth: 0 } }, h('div', { className: 'pai-stat-num' }, rememberedCount), h('div', { className: 'pai-stat-label' }, VIEW_LABELS.remembered))),
          h('div', { className: 'pai-stat' },
            h('div', { className: 'pai-stat-icon pai-bg-rose' }, h(Icon, { name: 'trash', size: 18 })),
            h('div', { style: { minWidth: 0 } }, h('div', { className: 'pai-stat-num' }, notebook.trashedCount), h('div', { className: 'pai-stat-label' }, '回收站'))),
          h('div', { className: 'pai-stat' },
            h('div', { className: 'pai-stat-icon pai-bg-violet' }, h(Icon, { name: 'lock', size: 18 })),
            h('div', { style: { minWidth: 0 } }, h('div', { className: 'pai-stat-num' }, fmtBytes(data.files_bytes)), h('div', { className: 'pai-stat-label' }, '加密库占用')))),
        h('div', { className: 'pai-toolbar' },
          h('div', { className: 'pai-tabs', role: 'tablist', 'aria-label': '记忆库分区' },
            ...tabs.map((t) => h('button', {
              key: t.id, type: 'button', role: 'tab', 'aria-selected': tab === t.id, className: `pai-tab${tab === t.id ? ' pai-tab-active' : ''}`,
              onClick: () => setTab(t.id),
            }, h(Icon, { name: t.icon, size: 15 }), t.label, t.count !== null && t.id !== 'pending' ? h('span', { className: 'pai-tab-count' }, t.count) : (t.id === 'pending' && awaitingConfirmationCount > 0 ? h('span', { className: 'pai-tab-count pai-tab-amber' }, awaitingConfirmationCount) : null))),
          h('div', { className: 'pai-toolbar-actions' },
            h('button', { type: 'button', className: 'pai-btn pai-btn-primary pai-add-btn', onClick: () => { setSaveError(''); setEditor({ mode: 'add' }); }, title: '亲手记一条', 'aria-label': '记一条新记忆' },
              h(Icon, { name: 'plus', size: 14, strokeWidth: 2.2 }), '记一条'),
            h('button', { type: 'button', className: 'pai-refresh', onClick: () => load(false), disabled: refreshing || busyId !== null || busyRecord !== null, title: '重新读取记忆库', 'aria-label': '刷新记忆库' },
              h(Icon, { name: 'refresh', size: 14, className: refreshing ? 'pai-spin' : undefined }), h('span', null, refreshing ? '正在读…' : '刷新'))))),
        tab === 'pending' ? h('div', { className: 'pai-pane', role: 'tabpanel', 'aria-label': VIEW_LABELS.awaiting },
          pending.length === 0
            ? (showGuide
              ? guide
              : h('div', { className: 'pai-empty' },
              h('div', { className: 'pai-empty-icon' }, h(Icon, { name: 'inbox', size: 24 })),
              h('h3', { className: 'pai-empty-title' }, '现在没有等你拍板的提议'),
              h('p', { className: 'pai-empty-desc' }, 'AI 想改一条、删一条，或拿不准要不要写时，会先放到这里等你点头。想自己写一条，也可以点右上角「记一条」。')))
            : h(React.Fragment, null,
                guide,
                h('div', { className: 'pai-pane-intro' },
                  h('div', { className: 'pai-pane-intro-mark' }, h(Icon, { name: 'inbox', size: 18 })),
                  h('div', { className: 'pai-pane-intro-copy' },
                    h('div', { className: 'pai-pane-intro-title' }, `有 ${pending.length} 件事，等你点头`),
                    h('div', { className: 'pai-pane-intro-desc' }, 'AI 负责提，决定权在你。同意后才会写进「已记住」，先不要就原样留着。'))),
                h('div', { className: 'pai-pending-grid' },
                  ...pending.reduce((columns, item, i) => { columns[i % 2].push({ item, i }); return columns; }, [[], []]).map((column, ci) =>
                    h('div', { className: 'pai-pending-column', key: ci },
                      ...column.map(({ item, i }) => h(PendingCard, { key: item.id, item, index: i, busyId, busyDecision, onDecide })))))) ) : null,
        tab === 'records' ? h('div', { className: 'pai-pane', role: 'tabpanel', 'aria-label': '已记住' },
          h('div', { className: 'pai-list-head' },
            h('div', { className: 'pai-list-summary' }, records.length ? `共 ${records.length} 条已记住${(query.trim() || catFilter !== 'all') ? `；当前筛出 ${filteredRecords.length} 条` : ''}` : '还没有记住任何东西'),
            records.length ? h('label', { className: 'pai-search' },
              h(Icon, { name: 'search', size: 14 }),
              h('input', { type: 'search', value: query, onChange: (e) => setQuery(e.target.value), placeholder: '搜标题、内容、项目或标签', 'aria-label': '搜索已记住的记忆' })) : null),
          records.length ? h('div', { className: 'pai-filter-row', 'aria-label': '按分区筛选' },
            h('div', { className: 'pai-filter-chips' },
              ...filterKeys.map((k) => h('button', { key: k, type: 'button', className: `pai-filter-chip${catFilter === k ? ' pai-filter-on' : ''}`, 'aria-pressed': catFilter === k, onClick: () => setCatFilter(k) },
                k === 'all' ? '全部' : CATS[k].label, h('span', { className: 'pai-filter-count' }, categoryCounts[k]))))) : null,
          records.length === 0
            ? h('div', { className: 'pai-empty' },
              h('div', { className: 'pai-empty-icon' }, h(Icon, { name: 'book', size: 24 })),
              h('h3', { className: 'pai-empty-title' }, '记忆库还是空的'),
              h('p', { className: 'pai-empty-desc' }, '等你同意第一条建议，或者自己点「记一条」写下来，它就会出现在这里。'))
            : filteredRecords.length === 0
              ? h('div', { className: 'pai-empty' },
                h('div', { className: 'pai-empty-icon pai-bg-violet' }, h(Icon, { name: 'search', size: 24 })),
                h('h3', { className: 'pai-empty-title' }, query.trim() ? '没翻到相关的记忆' : '这个分区还没记东西'),
                h('p', { className: 'pai-empty-desc' }, query.trim() ? '换个关键词，或切到「全部」看看。' : `「${CATS[catFilter].label}」还是空的。可以切到其他分区，或者点「记一条」放进来。`))
              : filteredRecords.map((record) => h(RecordCard, {
                key: record.id, record, expanded: !!expanded[record.id],
                onToggle: () => setExpanded((prev) => ({ ...prev, [record.id]: !prev[record.id] })),
                onEdit: (r) => { setSaveError(''); setEditor({ mode: 'edit', record: r }); },
                onTrash: (r) => recordAction('trash', r, '已移入回收站。可以恢复，也可以去「数据与导出」里彻底删除。'),
                onConfirm: confirmRecord,
                busy: busyRecord === `confirm:${record.id}`,
              }))) : null,
        tab === 'data' ? h(DataTab, { data, onExport, exportBusy, confirmExport, setConfirmExport, exportResult,
          importBusy, importPlan, importResult, importError, importInputRef, onImportPick, onImportCommit, onImportReset,
          onRestore: (r) => recordAction('restore', r, `「${r.title}」已经恢复到已记住里了。`),
          onPurgeRequest: (r) => setPurgeTarget(r), busyRecord }) : null,
        tab === 'settings' ? h(React.Fragment, null,
          h(SettingsPanel, { data: settingsData, loading: settingsLoading, busy: settingsBusy, error: settingsError,
            onToggle: onToggleSetting, onDownload: onDownloadModel, onRefresh: () => loadSettings(false), onShowGuide: reopenGuide }),
          h(RecallStatusPanel, { records: notebook.records,
            onEditRecord: (r) => { setSaveError(''); setEditor({ mode: 'edit', record: r }); },
            onForgetRecord: (r) => recordAction('trash', r, `「${r.title}」已经移入回收站，不再参与召回或搜索；需要时还能从回收站恢复。`) }),
          h(CleanupSuggestionsPanel, { records: notebook.records,
            onEditRecord: (r) => { setSaveError(''); setEditor({ mode: 'edit', record: r }); },
            onGoPending: () => setTab('pending') })) : null,
        editor ? h(EditorModal, {
          key: editor.mode === 'edit' ? `edit-${editor.record.id}-${editor.record.version}` : 'add',
          mode: editor.mode, initial: editor.mode === 'edit' ? editor.record : null,
          onClose: () => { if (!saving) { setEditor(null); setSaveError(''); } },
          onSave: saveRecord, busy: saving, error: saveError,
        }) : null,
        purgeTarget ? h('div', { className: 'pai-modal-backdrop', onMouseDown: (e) => { if (e.target === e.currentTarget) setPurgeTarget(null); } },
          h('div', { className: 'pai-modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': '确认彻底删除', style: { width: 'min(480px, 100%)' } },
            h('div', { className: 'pai-modal-head' },
              h('div', null,
                h('h2', { className: 'pai-modal-title' }, `彻底删除「${purgeTarget.title}」？`),
                h('p', { className: 'pai-modal-desc' }, '这一步不可恢复：加密库里的正文、旧版本和回收站记录都会被清掉，之后搜不到、也找不回。已经导出的明文文件或旧导出不会跟着消失。')),
              h('button', { type: 'button', className: 'pai-icon-btn', onClick: () => setPurgeTarget(null), 'aria-label': '关闭' }, h(Icon, { name: 'x', size: 16 }))),
            h('div', { className: 'pai-modal-actions' },
              h('button', { type: 'button', className: 'pai-btn pai-btn-ghost', onClick: () => setPurgeTarget(null) }, '先留着'),
              h('button', { type: 'button', className: 'pai-btn pai-btn-danger', onClick: doPurge },
                h(Icon, { name: 'trash', size: 14 }), '彻底删除')))) : null,
        h('footer', { className: 'pai-footer' },
          h(Icon, { name: 'sparkles', size: 12, strokeWidth: 1.7 }),
          h('span', null, 'Personal AI 小本本'), h('span', { className: 'pai-dot' }), h('span', null, 'AI 记得住，你管得住')));
    }

    function NotebookNavIcon({ size = 18, active = false } = {}) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block', flex: 'none', opacity: active ? 1 : 0.82 },
      },
        // A compact open notebook, recognizable at the settings sidebar's 16px size.
        h('path', { d: 'M5 5.25A2.25 2.25 0 0 1 7.25 3H18v16H7.25A2.25 2.25 0 0 1 5 16.75v-11.5Z' }),
        h('path', { d: 'M5 6.5H3.75v10.75A2.25 2.25 0 0 0 6 19.5h12' }),
        h('path', { d: 'M8 7h6.5M8 10.5h6.5' }),
        h('path', { d: 'm17.2 2.5.8 1.65 1.8.25-1.3 1.25.3 1.8-1.6-.85-1.6.85.3-1.8-1.3-1.25 1.8-.25.8-1.65Z', fill: 'currentColor', stroke: 'none' })
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'personalai-notebook',
          order: 60,
          label: 'Personal AI 小本本',
        }, App));
        // DSH 0.2.2+ provides the native keyed settings icon slot.
        // Match the id of the settings.section contribution above.
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'personalai-notebook',
        }, NotebookNavIcon));
        ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
          name: 'conversation.chat.turnTail',
          id: 'personalai-inline-proposals',
        }, TurnProposalTail));
      },
    };
  },
});
