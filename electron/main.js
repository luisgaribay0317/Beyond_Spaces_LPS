/* Last Planner para Windows: abre la app (carpeta www) en una ventana propia.
   Se sirve desde http://127.0.0.1 para que el inicio de sesión y la copia local de Firebase funcionen igual que en el teléfono. */
const { app, BrowserWindow, Menu, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(app.getAppPath(), 'www');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

function start(port, tries) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent((req.url || '/').split('?')[0]);
      if (p === '/') p = '/index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (e, buf) => {
        if (e) { res.writeHead(404); res.end('No encontrado'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    srv.once('error', () => { if (tries > 0) resolve(start(port + 1, tries - 1)); else reject(new Error('Sin puerto libre')); });
    srv.listen(port, '127.0.0.1', () => resolve(port));
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(async () => {
    const port = await start(38917, 8);
    Menu.setApplicationMenu(null);
    const win = new BrowserWindow({
      width: 1280, height: 860, minWidth: 420, minHeight: 600,
      backgroundColor: '#FAF7F2', title: 'Last Planner', autoHideMenuBar: true,
      webPreferences: { contextIsolation: true, nodeIntegration: false }
    });
    win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    win.loadURL('http://127.0.0.1:' + port + '/index.html');
  });
  app.on('window-all-closed', () => app.quit());
}
