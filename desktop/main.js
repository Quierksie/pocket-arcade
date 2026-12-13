// Pocket Arcade desktop app: opens the live site in its own window.
// Resizable, remembers its size/position/last page, can be pinned on top of other windows,
// and can be cropped down to just the part you want (✂ Crop) or to just the board (Board only).
const { app, BrowserWindow, WebContentsView, Menu, shell, screen, ipcMain, dialog, globalShortcut, Notification } = require('electron');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch {}
const fs = require('fs');
const path = require('path');

const SITE = process.env.PA_SITE || 'https://quierksie.github.io/pocket-arcade/'; // PA_SITE: local testing only
const SIZES = { phone: [430, 860], tablet: [820, 900], big: [1280, 820] };
const ICON = path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png');

// look like normal Chrome so sites treat the app like a browser
app.setName('Arcade');
// keep saves, sign-in and window settings where versions before the rename stored them
app.setPath('userData', path.join(app.getPath('appData'), 'Pocket Arcade'));
if (process.platform === 'win32') app.setAppUserModelId('io.github.quierksie.pocketarcade'); // taskbar / notifications use this name
app.userAgentFallback = app.userAgentFallback.replace(/ (Electron|pocket-arcade-desktop|Pocket Arcade|Arcade)\/\S+/g, '');

let st = {};
let win = null, view = null, wc = null;
let mode = null;     // null | 'board' (page shows only the board, window kept square) | 'crop'
let pre = null;      // window bounds before board/crop, restored afterwards
let crop = null;     // { x, y, w, h, bw, bh, zoom } in window pixels of the original layout
let updReady = null; // version number of a downloaded update waiting for a restart
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { st = JSON.parse(fs.readFileSync(stateFile(), 'utf8')) || {}; } catch { st = {}; } }
function saveState() {
  if (win && !win.isDestroyed()) {
    if (pre) { st.bounds = pre.bounds; st.max = pre.max; }
    else { st.max = win.isMaximized(); if (!st.max && !win.isFullScreen()) st.bounds = win.getBounds(); }
    st.pinned = win.isAlwaysOnTop();
  }
  try { fs.writeFileSync(stateFile(), JSON.stringify(st)); } catch {}
}
function visible(b) {
  return b && screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 20 && b.y < a.y + a.height - 80;
  });
}
const ours = url => url.startsWith(SITE);

// ---------- layout: the page view fills the window, or is offset/zoomed so only the cropped part shows ----------
function layout() {
  if (!win || win.isDestroyed()) return;
  const [cw, ch] = win.getContentSize();
  if (mode === 'crop' && crop) {
    const k = cw / crop.w;
    view.setBounds({ x: Math.round(-crop.x * k), y: Math.round(-crop.y * k), width: Math.round(crop.bw * k), height: Math.round(crop.bh * k) });
    wc.setZoomFactor(crop.zoom * k);
  } else view.setBounds({ x: 0, y: 0, width: cw, height: ch });
}
function lockAspect(ratio) {
  const [ww, wh] = win.getSize(), [cw, ch] = win.getContentSize();
  win.setAspectRatio(ratio, { width: ww - cw, height: wh - ch });
}
function enterCompact() { // shared by board-only and crop
  if (!pre) pre = { bounds: win.getBounds(), max: win.isMaximized(), zoom: wc.getZoomFactor() };
  if (win.isFullScreen()) win.setFullScreen(false);
}
function leaveCompact() {
  const p = pre; pre = null; mode = null; crop = null;
  win.setAspectRatio(0);
  win.setMinimumSize(320, 480);
  win.setAutoHideMenuBar(false); win.setMenuBarVisibility(true);
  if (p) { wc.setZoomFactor(p.zoom); win.setBounds(p.bounds); if (p.max) win.maximize(); }
  layout(); buildMenu(); refreshTitle(); saveState();
}

// ---------- ✂ Crop: drag a box over the page, the window shrinks to that box ----------
const CROP_UI = `(() => {
  if (document.getElementById('paCrop')) return;
  const o = document.createElement('div'); o.id = 'paCrop';
  o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:rgba(0,0,0,.45);font:700 14px system-ui,sans-serif;color:#fff;user-select:none';
  o.innerHTML = '<div style="position:fixed;left:50%;top:12px;transform:translateX(-50%);background:#16120f;border:1px solid #555;padding:8px 14px;border-radius:10px;pointer-events:none;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.5)">✂ Drag a box around what you want to keep · Esc to cancel</div>'
    + '<div id="paCropBox" style="position:fixed;display:none;outline:2px dashed #8fd14f;box-shadow:0 0 0 9999px rgba(0,0,0,.5)"></div>'
    + '<div id="paCropBar" style="position:fixed;display:none;gap:6px;cursor:default"></div>';
  document.documentElement.append(o);
  const box = o.querySelector('#paCropBox'), bar = o.querySelector('#paCropBar');
  let s = null, r = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const show = () => { Object.assign(box.style, { display: 'block', left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
  const done = () => { o.remove(); removeEventListener('keydown', key, true); };
  const go = () => { if (r && r.w >= 40 && r.h >= 40) { done(); window.pocketDesktop.crop(r); } };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } else if (e.key === 'Enter') { e.preventDefault(); go(); } };
  addEventListener('keydown', key, true);
  o.addEventListener('mousedown', e => {
    if (e.button !== 0 || bar.contains(e.target)) return;
    e.preventDefault(); bar.style.display = 'none'; o.style.background = 'transparent';
    s = { x: clamp(e.clientX, 0, innerWidth), y: clamp(e.clientY, 0, innerHeight) }; r = { x: s.x, y: s.y, w: 0, h: 0 }; show();
  });
  o.addEventListener('mousemove', e => {
    if (!s) return;
    const x = clamp(e.clientX, 0, innerWidth), y = clamp(e.clientY, 0, innerHeight);
    r = { x: Math.min(s.x, x), y: Math.min(s.y, y), w: Math.abs(x - s.x), h: Math.abs(y - s.y) }; show();
  });
  o.addEventListener('mouseup', () => {
    if (!s) return; s = null;
    if (r.w < 40 || r.h < 40) { box.style.display = 'none'; o.style.background = 'rgba(0,0,0,.45)'; return; }
    const b = (t, bg) => '<button data-a="' + t + '" style="font:inherit;border:0;border-radius:9px;padding:8px 14px;cursor:pointer;color:#fff;background:' + bg + '">' + ({ ok: '✂ Crop', redo: 'Redo', no: 'Cancel' })[t] + '</button>';
    bar.innerHTML = b('ok', '#5f9a2c') + b('redo', '#3a3430') + b('no', '#3a3430');
    bar.style.display = 'flex';
    const below = r.y + r.h + 50 < innerHeight;
    bar.style.left = clamp(r.x, 6, innerWidth - 250) + 'px';
    bar.style.top = (below ? r.y + r.h + 8 : Math.max(6, r.y + 8)) + 'px';
  });
  bar.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'ok') go();
    else if (a.dataset.a === 'no') done();
    else { bar.style.display = 'none'; box.style.display = 'none'; o.style.background = 'rgba(0,0,0,.45)'; r = null; }
  });
})(); 0`;
function toggleCrop() {
  if (mode === 'crop') return leaveCompact();
  if (mode === 'board') wc.executeJavaScript('window.setBoardOnly && setBoardOnly(false)').catch(() => {});
  wc.executeJavaScript(CROP_UI).catch(() => {});
  win.focus();
}
function applyCrop(r) {
  if (!r || !(r.w > 0) || !(r.h > 0)) return;
  if (mode === 'board') return;
  const z = wc.getZoomFactor();
  const cb = win.getContentBounds();
  enterCompact();
  // keep the page laid out at its current size; just show the chosen part of it
  crop = { x: r.x * z, y: r.y * z, w: r.w * z, h: r.h * z, bw: cb.width, bh: cb.height, zoom: z };
  mode = 'crop';
  if (win.isMaximized()) win.unmaximize();
  layout();
  win.setAutoHideMenuBar(true); win.setMenuBarVisibility(false);
  win.setMinimumSize(80, 80);
  win.setAspectRatio(0);
  win.setContentBounds({ x: Math.round(cb.x + crop.x), y: Math.round(cb.y + crop.y), width: Math.round(crop.w), height: Math.round(crop.h) });
  lockAspect(crop.w / crop.h);
  layout(); buildMenu(); refreshTitle(); saveState();
}

// ---------- Board only (the page hides everything but the board; the window goes square) ----------
function boardOnly(on) {
  if (on) {
    if (mode === 'crop') leaveCompact();
    enterCompact(); mode = 'board';
    if (win.isMaximized()) win.unmaximize();
    win.setAutoHideMenuBar(true); win.setMenuBarVisibility(false);
    win.setMinimumSize(160, 160);
    const [cw, ch] = win.getContentSize(); const side = Math.max(240, Math.min(cw, ch));
    win.setContentSize(side, side);
    lockAspect(1);
    layout(); buildMenu(); refreshTitle();
  } else if (mode === 'board') leaveCompact();
}
const toggleBoardOnly = () => wc.executeJavaScript("window.setBoardOnly ? (setBoardOnly(!document.body.classList.contains('boardonly')), 1) : 0")
  .then(ok => { if (!ok) wc.executeJavaScript("alert('Board only works in Chess. Open a game or puzzle first.')"); }).catch(() => {});

// ---------- updates: the installed app checks GitHub releases, downloads in the background,
// and installs on restart (or when you next close it) ----------
const canUpdate = () => !!autoUpdater && app.isPackaged && process.platform === 'win32';
function setupUpdates() {
  if (!canUpdate()) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', info => { updReady = info.version; buildMenu(); });
  autoUpdater.on('error', () => {});
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 3000);
  setInterval(check, 4 * 3600 * 1000);
}
function checkNow() {
  const say = (message, detail) => dialog.showMessageBox(win, { type: 'info', title: 'Arcade', message, detail, buttons: ['OK'] });
  if (updReady) return restartToUpdate();
  if (!canUpdate()) return say('Updates work in the installed app', 'Version ' + app.getVersion());
  autoUpdater.checkForUpdates().then(r => {
    const v = r && r.updateInfo && r.updateInfo.version;
    if (r && r.isUpdateAvailable) say(`Downloading version ${v}…`, 'A "⬆ Restart to update" button appears in the menu bar when it\'s ready.');
    else say("You're up to date", 'Version ' + app.getVersion());
  }).catch(e => say("Couldn't check for updates", 'Check your internet and try again.'));
}
function restartToUpdate() {
  if (!updReady || !canUpdate()) return;
  saveState();
  // backup: a hidden helper waits for this app and the installer to finish, then opens Arcade again if the installer didn't
  try {
    const exe = process.execPath.replace(/'/g, "''"), ps = [
      `try { Wait-Process -Id ${process.pid} -Timeout 30 -ErrorAction SilentlyContinue } catch {}`,
      'Start-Sleep -Seconds 2',
      '$t = 0; while ((Get-Process -Name "Arcade-Setup*" -ErrorAction SilentlyContinue) -and $t -lt 240) { Start-Sleep -Milliseconds 500; $t++ }',
      'Start-Sleep -Seconds 1',
      `if (-not (Get-Process -Name "Arcade" -ErrorAction SilentlyContinue)) { Start-Process -FilePath '${exe}' }`].join('; ');
    // passed base64-encoded so no quoting can break on the way to PowerShell
    require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch (e) { }
  // close cleanly first so our own quit handler doesn't race the installer, then install silently and run the new version
  setImmediate(() => { app.removeAllListeners('window-all-closed'); for (const w of BrowserWindow.getAllWindows()) { w.removeAllListeners('close'); } autoUpdater.quitAndInstall(true, true); });
}


// ---------- 🪟 Float: 8 Ball sits right on your desktop in a see-through window ----------
// The window covers the screen but only the table and its controls take clicks; everything else goes to whatever is underneath.
// "On top" keeps it above your windows, "On desktop" tucks it just above the wallpaper, behind them.
let fwin = null, floatLayer = 'top', floatCarry = false, deskHelper = null, quitting = false;
app.on('before-quit', () => { quitting = true; });
async function openFloat() {
  if (fwin && !fwin.isDestroyed()) { fwin.show(); fwin.focus(); return; }
  // bring the game in progress along
  let carry = false;
  try { if (wc && /8ball\.html/.test(wc.getURL())) carry = !!(await wc.executeJavaScript('window.__poolSnap ? __poolSnap() : false')); } catch (e) { }
  const d = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay(), a = d.workArea;
  fwin = new BrowserWindow({ x: a.x, y: a.y, width: a.width, height: a.height, transparent: true, frame: false, hasShadow: false, resizable: false, maximizable: false,
    fullscreenable: false, backgroundColor: '#00000000', title: 'Arcade · 8 Ball', icon: ICON, show: false,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js') } });
  fwin.setIgnoreMouseEvents(true, { forward: true });
  applyLayer();
  const fwc = fwin.webContents;
  fwc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F5') { e.preventDefault(); fwc.reloadIgnoringCache(); } });
  fwc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url) && !ours(url)) shell.openExternal(url); return { action: 'deny' }; });
  fwc.on('will-navigate', (e, url) => { if (!/8ball\.html/.test(url)) { e.preventDefault(); if (ours(url)) { floatCarry = false; fwin.close(); } else if (/^https?:/.test(url)) shell.openExternal(url); } });
  fwin.once('ready-to-show', () => { fwin.show(); applyLayer(); });
  fwin.on('blur', () => { if (floatLayer === 'desk') sendToBack(); });
  fwin.on('closed', () => { fwin = null; if (!quitting) backFromFloat(); });
  floatCarry = false;
  fwin.loadURL(SITE + '8ball.html?float=1' + (carry ? '&resume=1' : ''));
  if (win && !win.isDestroyed()) { if (carry) wc.loadURL(SITE + '8ball.html'); win.hide(); }
}
function backFromFloat() {
  const carry = floatCarry; floatCarry = false;
  if (!win || win.isDestroyed()) { createWindow(); if (carry) wc.loadURL(SITE + '8ball.html?resume=1'); return; }
  if (carry) wc.loadURL(SITE + '8ball.html?resume=1');
  win.show(); win.focus();
}
function applyLayer() {
  if (!fwin || fwin.isDestroyed()) return;
  if (floatLayer === 'desk') { fwin.setAlwaysOnTop(false); sendToBack(); }
  else fwin.setAlwaysOnTop(true, 'floating');
}
// Windows has no "send to back" in Electron: a small hidden PowerShell helper (started once) moves the window
// to just above the desktop wallpaper whenever asked
function deskProc() {
  if (process.platform !== 'win32') return null;
  if (deskHelper && deskHelper.exitCode === null && !deskHelper.killed) return deskHelper;
  const ps = [
    "Add-Type -TypeDefinition @'",
    'using System; using System.Runtime.InteropServices;',
    'public static class PAW {',
    '  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);',
    '  [DllImport("user32.dll")] static extern IntPtr FindWindow(string c, string n);',
    '  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);',
    '  public static void Back(long v) {',
    '    IntPtr h = new IntPtr(v), p = FindWindow("Progman", null), after = new IntPtr(1);',
    '    if (p != IntPtr.Zero) { IntPtr prev = GetWindow(p, 3); if (prev == h) return; if (prev != IntPtr.Zero) after = prev; }',
    '    SetWindowPos(h, after, 0, 0, 0, 0, 0x0213);',
    '  }',
    '}',
    "'@",
    'while ($true) { $l = [Console]::In.ReadLine(); if ($l -eq $null) { break }; try { [PAW]::Back([long]$l) } catch {} }'].join('\n');
  try {
    deskHelper = require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
    deskHelper.on('error', () => { deskHelper = null; });
    deskHelper.stdin.on('error', () => { });
  } catch (e) { deskHelper = null; }
  return deskHelper;
}
function sendToBack() {
  if (!fwin || fwin.isDestroyed()) return;
  const h = deskProc(); if (!h) return;
  const b = fwin.getNativeWindowHandle(), id = b.length >= 8 ? b.readBigUInt64LE(0).toString() : String(b.readUInt32LE(0));
  try { h.stdin.write(id + '\n'); } catch (e) { }
}
const fromFloat = e => fwin && !fwin.isDestroyed() && e.sender === fwin.webContents;
function floatIpc() {
  ipcMain.on('float-open', e => { if (wc && e.sender === wc) openFloat(); });
  ipcMain.on('float-hit', (e, on) => { if (fromFloat(e)) fwin.setIgnoreMouseEvents(!on, { forward: true }); });
  ipcMain.on('float-layer', (e, k) => { if (!fromFloat(e)) return; floatLayer = k === 'desk' ? 'desk' : 'top'; applyLayer(); });
  ipcMain.on('float-exit', (e, carried) => { if (!fromFloat(e)) return; floatCarry = !!carried; fwin.close(); });
}

// ---------- 🙈 Hide key: one key hides Arcade (even while another game has focus); press it again to bring it back ----------
// While hidden the page is muted and its animation stops, so a game against the bot just waits for you.
const HIDE_KEYS = ['Alt+`', 'Ctrl+Shift+Space', 'F8', 'F9', 'Insert', 'Home', 'Pause', 'off'];
const hideLabel = k => k === 'off' ? 'Off' : k.replace(/\+/g, ' + ');
let hideOk = true;
const hideKey = () => HIDE_KEYS.includes(st.hideKey) ? st.hideKey : 'Alt+`';
function hideTarget() { return fwin && !fwin.isDestroyed() ? fwin : (win && !win.isDestroyed() ? win : null); }
function hideToggle() {
  const w = hideTarget(); if (!w) return;
  const shown = w.isVisible() && !(w.isMinimized && w.isMinimized());
  if (shown) {
    w.webContents.setAudioMuted(true); if (w === win && wc) wc.setAudioMuted(true);
    w.hide();
    if (!st.hideHinted && Notification.isSupported()) { st.hideHinted = true; saveState(); try { new Notification({ title: 'Arcade is hidden', body: `Press ${hideLabel(hideKey())} to bring it back.`, silent: true }).show(); } catch (e) { } }
  } else {
    w.webContents.setAudioMuted(false); if (w === win && wc) wc.setAudioMuted(false);
    if (w === win && win.isMinimized()) win.restore();
    w.show(); if (w === fwin) applyLayer(); w.focus();
  }
}
function setHideKey(k) {
  if (!HIDE_KEYS.includes(k)) k = 'Alt+`';
  try { globalShortcut.unregisterAll(); } catch (e) { }
  st.hideKey = k; hideOk = true;
  if (k !== 'off') { try { hideOk = globalShortcut.register(k, hideToggle); } catch (e) { hideOk = false; } }
  saveState(); buildMenu();
  return { key: k, label: hideLabel(k), ok: hideOk };
}
function hideIpc() {
  const okSender = e => (wc && e.sender === wc) || fromFloat(e);
  ipcMain.handle('hide-key-get', e => okSender(e) ? { key: hideKey(), label: hideLabel(hideKey()), ok: hideOk, keys: HIDE_KEYS.map(k => ({ key: k, label: hideLabel(k) })) } : null);
  ipcMain.handle('hide-key-set', (e, k) => okSender(e) ? setHideKey(String(k)) : null);
  ipcMain.on('hide-now', e => { if (okSender(e)) hideToggle(); });
}

// ---------- pin, title, sizes, menu ----------
function setPin(on) { win.setAlwaysOnTop(on, 'floating'); buildMenu(); refreshTitle(); saveState(); }
const togglePin = () => setPin(!win.isAlwaysOnTop());

// reload with the newest version of the site: drop the offline copy (cache + service worker), keep saves (localStorage, sign-in)
async function freshReload() {
  try { await wc.session.clearStorageData({ storages: ['cachestorage', 'serviceworkers'] }); } catch (e) { }
  try { await wc.session.clearCache(); } catch (e) { }
  wc.reloadIgnoringCache();
}
function refreshTitle() { if (win && !win.isDestroyed()) win.setTitle('Arcade'); } // always the same name
function resizeTo(k) {
  if (mode) leaveCompact();
  if (win.isMaximized()) win.unmaximize();
  if (win.isFullScreen()) win.setFullScreen(false);
  const [w, h] = SIZES[k], a = screen.getDisplayMatching(win.getBounds()).workArea;
  win.setSize(Math.min(w, a.width), Math.min(h, a.height));
}
const zoomBy = d => { if (mode !== 'crop') wc.setZoomLevel(wc.getZoomLevel() + d); };
// shortcuts are handled in onKey() so they still work while the menu bar is hidden
const SHORTCUTS = { t: () => togglePin(), k: () => toggleCrop(), b: () => toggleBoardOnly(), 1: () => wc.loadURL(SITE + 'chess.html'), 2: () => wc.loadURL(SITE),
  '=': () => zoomBy(0.5), '+': () => zoomBy(0.5), '-': () => zoomBy(-0.5), 0: () => { if (mode !== 'crop') wc.setZoomLevel(0); } };
function onKey(e, input) {
  if (input.type !== 'keyDown') return;
  if (input.key === 'Escape' && mode === 'crop') { e.preventDefault(); leaveCompact(); return; }
  if (input.key === 'F11' && !mode) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); return; }
  if (input.key === 'F5') { e.preventDefault(); freshReload(); return; }
  if (input.alt && input.key === 'ArrowLeft') { e.preventDefault(); if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); return; }
  const f = (input.control || input.meta) && !input.alt && SHORTCUTS[input.key.toLowerCase()];
  if (f) { e.preventDefault(); f(); }
}
function buildMenu() {
  if (!win || win.isDestroyed()) return;
  const pinned = !!(win && win.isAlwaysOnTop());
  const go = p => () => wc.loadURL(SITE + p);
  const k = a => ({ accelerator: a, registerAccelerator: false });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(updReady ? [{ label: '⬆ Restart to update', click: restartToUpdate }] : []),
    { label: pinned ? '📌 Unpin' : '📌 Pin on top', click: togglePin },
    { label: '⟳ Reload', click: freshReload },
    { label: '🪟 Float', click: openFloat },
    { label: mode === 'crop' ? '✂ Uncrop' : '✂ Crop', click: toggleCrop },
    { label: 'Go', submenu: [
      { label: 'Chess', ...k('CmdOrCtrl+1'), click: go('chess.html') },
      { label: 'Arcade home', ...k('CmdOrCtrl+2'), click: go('') },
      { type: 'separator' },
      { label: 'Back', ...k('Alt+Left'), click: () => wc.navigationHistory.canGoBack() && wc.navigationHistory.goBack() },
      { label: 'Reload', ...k('F5'), click: freshReload },
    ] },
    { label: 'Window', submenu: [
      { label: 'Pin on top', type: 'checkbox', checked: pinned, ...k('CmdOrCtrl+T'), click: togglePin },
      { label: 'Crop (drag a box)', type: 'checkbox', checked: mode === 'crop', ...k('CmdOrCtrl+K'), click: toggleCrop },
      { label: 'Board only (Chess)', type: 'checkbox', checked: mode === 'board', ...k('CmdOrCtrl+B'), click: toggleBoardOnly },
      { type: 'separator' },
      { label: 'Phone size', click: () => resizeTo('phone') },
      { label: 'Tablet size', click: () => resizeTo('tablet') },
      { label: 'Big', click: () => resizeTo('big') },
      { label: 'Full screen', ...k('F11'), click: () => { if (!mode) win.setFullScreen(!win.isFullScreen()); } },
      { label: 'Hide key (hides Arcade, even in other games)', submenu: HIDE_KEYS.map(h => ({ label: hideLabel(h) + (h === hideKey() && !hideOk ? '  (taken by another app)' : ''), type: 'radio', checked: h === hideKey(), click: () => setHideKey(h) })) },
      { label: 'Hide now', click: hideToggle },
      { type: 'separator' },
      { label: 'Zoom in', ...k('CmdOrCtrl+='), click: () => zoomBy(0.5) },
      { label: 'Zoom out', ...k('CmdOrCtrl+-'), click: () => zoomBy(-0.5) },
      { label: 'Normal zoom', ...k('CmdOrCtrl+0'), click: () => { if (mode !== 'crop') wc.setZoomLevel(0); } },
      { type: 'separator' },
      { label: updReady ? `Restart to update to ${updReady}` : 'Check for updates', click: checkNow },
      { label: 'Version ' + app.getVersion(), enabled: false },
    ] },
  ]));
}

function createWindow() {
  loadState();
  const b = visible(st.bounds) ? st.bounds : { width: SIZES.phone[0], height: SIZES.phone[1] };
  win = new BrowserWindow({ ...b, minWidth: 320, minHeight: 480, title: 'Arcade', backgroundColor: '#120e0b', icon: ICON });
  view = new WebContentsView({ webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js') } });
  view.setBackgroundColor('#120e0b');
  win.contentView.addChildView(view);
  wc = view.webContents;
  if (st.max) win.maximize();
  if (st.pinned) win.setAlwaysOnTop(true, 'floating');
  buildMenu(); layout();

  win.on('resize', layout);
  win.on('maximize', layout); win.on('unmaximize', layout);
  win.on('enter-full-screen', layout); win.on('leave-full-screen', layout);
  win.on('page-title-updated', e => e.preventDefault());
  wc.on('page-title-updated', refreshTitle);
  wc.on('before-input-event', onKey);
  ipcMain.removeAllListeners('board-only'); ipcMain.removeAllListeners('crop');
  win.on('closed', () => { win = null; view = null; wc = null; });   // other windows (like floating mode) can keep the app open
  ipcMain.on('board-only', (e, on) => { if (e.sender === wc) boardOnly(on); });
  ipcMain.on('crop', (e, r) => { if (e.sender === wc) applyCrop(r); });
  wc.on('did-navigate', (_e, url) => { if (mode === 'board') leaveCompact(); if (ours(url)) { st.url = url; saveState(); } });
  wc.on('did-navigate-in-page', (_e, url) => { if (ours(url)) st.url = url; });
  // links to other websites open in the normal browser
  wc.setWindowOpenHandler(({ url }) => {
    if (ours(url)) { wc.loadURL(url); return { action: 'deny' }; }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => { if (!ours(url)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // no internet and nothing cached yet: show a friendly retry page
  wc.on('did-fail-load', (_e, code, _d, url, isMain) => {
    if (!isMain || code === -3) return;
    wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="background:#120e0b;color:#eee;font:16px system-ui;display:grid;place-items:center;height:90vh;text-align:center"><div><h2>Can't reach Arcade</h2><p>Check your internet, then try again.</p><button onclick="location.href='${url}'" style="font:inherit;padding:10px 22px;border-radius:10px;border:0;background:#7fb53c;color:#fff;cursor:pointer">Try again</button></div>`));
  });
  ['resize', 'move'].forEach(ev => win.on(ev, () => { clearTimeout(win._t); win._t = setTimeout(saveState, 400); }));
  win.on('close', saveState);
  win.on('focus', () => wc.focus());

  wc.loadURL(st.url && ours(st.url) ? st.url : SITE + 'chess.html');
}

if (process.env.PA_TEST) global.__pa = () => ({ win, view, wc, mode, crop, pre, fwin, floatLayer });
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (fwin && !fwin.isDestroyed()) { fwin.webContents.setAudioMuted(false); fwin.show(); applyLayer(); fwin.focus(); return; } if (!win) { createWindow(); return; } if (wc) wc.setAudioMuted(false); if (!win.isVisible()) win.show(); if (win.isMinimized()) win.restore(); win.focus(); });
  app.whenReady().then(() => { floatIpc(); hideIpc(); createWindow(); setHideKey(hideKey()); setupUpdates(); });
  app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) { } try { if (deskHelper) deskHelper.kill(); } catch (e) { } });
  app.on('window-all-closed', () => app.quit());
}
