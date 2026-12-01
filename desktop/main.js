// Pocket Arcade desktop app: opens the live site in its own window.
// Resizable, remembers its size/position/last page, and can be pinned on top of other windows.
const { app, BrowserWindow, Menu, shell, screen } = require('electron');
const fs = require('fs');
const path = require('path');

const SITE = process.env.PA_SITE || 'https://quierksie.github.io/pocket-arcade/'; // PA_SITE: local testing only
const SIZES = { phone: [430, 860], tablet: [820, 900], big: [1280, 820] };

// look like normal Chrome so sites treat the app like a browser
app.userAgentFallback = app.userAgentFallback.replace(/ (Electron|pocket-arcade-desktop|Pocket Arcade)\/\S+/g, '');

let st = {};
let win = null;
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { st = JSON.parse(fs.readFileSync(stateFile(), 'utf8')) || {}; } catch { st = {}; } }
function saveState() {
  if (win && !win.isDestroyed()) {
    st.max = win.isMaximized();
    if (!st.max && !win.isFullScreen()) st.bounds = win.getBounds();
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

function setPin(on) {
  win.setAlwaysOnTop(on, 'floating');
  buildMenu(); refreshTitle(); saveState();
}
const togglePin = () => setPin(!win.isAlwaysOnTop());
function refreshTitle() { win.setTitle((win.isAlwaysOnTop() ? '📌 ' : '') + (win.webContents.getTitle() || 'Pocket Arcade')); }
function resizeTo(k) {
  if (win.isMaximized()) win.unmaximize();
  if (win.isFullScreen()) win.setFullScreen(false);
  const [w, h] = SIZES[k], a = screen.getDisplayMatching(win.getBounds()).workArea;
  win.setSize(Math.min(w, a.width), Math.min(h, a.height));
}

function buildMenu() {
  const pinned = !!(win && win.isAlwaysOnTop());
  const go = p => () => win.loadURL(SITE + p);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: pinned ? '📌 Unpin' : '📌 Pin on top', click: togglePin },
    { label: 'Go', submenu: [
      { label: 'Chess', accelerator: 'CmdOrCtrl+1', click: go('chess.html') },
      { label: 'Arcade home', accelerator: 'CmdOrCtrl+2', click: go('') },
      { type: 'separator' },
      { label: 'Back', accelerator: 'Alt+Left', click: () => win.webContents.navigationHistory.canGoBack() && win.webContents.navigationHistory.goBack() },
      { label: 'Reload', accelerator: 'F5', click: () => win.webContents.reload() },
    ] },
    { label: 'Window', submenu: [
      { label: 'Pin on top', type: 'checkbox', checked: pinned, accelerator: 'CmdOrCtrl+T', click: togglePin },
      { type: 'separator' },
      { label: 'Phone size', click: () => resizeTo('phone') },
      { label: 'Tablet size', click: () => resizeTo('tablet') },
      { label: 'Big', click: () => resizeTo('big') },
      { label: 'Full screen', accelerator: 'F11', click: () => win.setFullScreen(!win.isFullScreen()) },
      { type: 'separator' },
      { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5) },
      { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5) },
      { label: 'Normal zoom', accelerator: 'CmdOrCtrl+0', click: () => win.webContents.setZoomLevel(0) },
    ] },
  ]));
}

function createWindow() {
  loadState();
  const b = visible(st.bounds) ? st.bounds : { width: SIZES.phone[0], height: SIZES.phone[1] };
  win = new BrowserWindow({
    ...b, minWidth: 320, minHeight: 480,
    title: 'Pocket Arcade', backgroundColor: '#120e0b',
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false },
  });
  if (st.max) win.maximize();
  if (st.pinned) win.setAlwaysOnTop(true, 'floating');
  buildMenu();

  win.on('page-title-updated', e => { e.preventDefault(); refreshTitle(); });
  win.webContents.on('did-navigate', (_e, url) => { if (ours(url)) { st.url = url; saveState(); } });
  win.webContents.on('did-navigate-in-page', (_e, url) => { if (ours(url)) st.url = url; });
  // links to other websites open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (ours(url)) { win.loadURL(url); return { action: 'deny' }; }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!ours(url)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // no internet and nothing cached yet: show a friendly retry page
  win.webContents.on('did-fail-load', (_e, code, _d, url, isMain) => {
    if (!isMain || code === -3) return;
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="background:#120e0b;color:#eee;font:16px system-ui;display:grid;place-items:center;height:90vh;text-align:center"><div><h2>Can't reach Pocket Arcade</h2><p>Check your internet, then try again.</p><button onclick="location.href='${url}'" style="font:inherit;padding:10px 22px;border-radius:10px;border:0;background:#7fb53c;color:#fff;cursor:pointer">Try again</button></div>`));
  });
  ['resize', 'move'].forEach(ev => win.on(ev, () => { clearTimeout(win._t); win._t = setTimeout(saveState, 400); }));
  win.on('close', saveState);

  win.loadURL(st.url && ours(st.url) ? st.url : SITE + 'chess.html');
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
