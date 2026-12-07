const { app, BrowserWindow, ipcMain } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

let mainWindow = null;
let staticServer = null;
let staticServerUrl = null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function startPackagedStaticServer() {
  if (staticServerUrl) return Promise.resolve(staticServerUrl);
  const distDir = path.resolve(__dirname, '..', 'dist');
  const indexHtml = path.join(distDir, 'index.html');

  return new Promise((resolve, reject) => {
    staticServer = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let relPath = decodeURIComponent(reqPath === '/' ? '/index.html' : reqPath).replace(/^\/+/, '');
      let candidate = path.resolve(distDir, relPath);

      // Guard against directory traversal outside dist/
      if (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
        candidate = indexHtml;
      }

      const ext = path.extname(candidate).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(candidate).pipe(res);
    });

    staticServer.on('error', reject);
    staticServer.listen(0, '127.0.0.1', () => {
      const addr = staticServer.address();
      staticServerUrl = `http://127.0.0.1:${addr.port}`;
      resolve(staticServerUrl);
    });
  });
}

// --- Offline Standalone Windows Operator Auth Store (%APPDATA%\\Automystics\\operators.json) ---
const sessions = new Map();

function getAuthFilePath() {
  return path.join(app.getPath('userData'), 'operators.json');
}

function loadOperators() {
  try {
    const file = getAuthFilePath();
    if (!fs.existsSync(file)) return [];
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOperators(operators) {
  const file = getAuthFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(operators, null, 2), { mode: 0o600 });
}

function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return { salt, hash };
}

function verifySecret(secret, salt, expectedHashHex) {
  try {
    const candidate = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

function createSession(operator) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    token,
    username: operator.username,
    displayName: operator.displayName,
    role: operator.role,
  };
  sessions.set(token, session);
  return session;
}

ipcMain.handle('desktop:auth:status', () => {
  const operators = loadOperators();
  return {
    initialized: operators.length > 0,
    envPasscodeActive: false,
    operatorCount: operators.length,
  };
});

ipcMain.handle('desktop:auth:setup', (_event, payload = {}) => {
  const operators = loadOperators();
  if (operators.length > 0) {
    return { ok: false, error: 'Administrator account already exists.' };
  }
  const username = normalizeUsername(payload.username);
  const password = String(payload.password || '');
  const displayName = String(payload.displayName || '').trim() || username;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return { ok: false, error: 'Username must be 3-32 letters, numbers, dots, or underscores.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  const { salt, hash } = hashSecret(password);
  const admin = {
    username,
    displayName,
    role: 'admin',
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  saveOperators([admin]);
  const session = createSession(admin);
  return {
    ok: true,
    token: session.token,
    user: { username: admin.username, displayName: admin.displayName, role: admin.role },
  };
});

ipcMain.handle('desktop:auth:login', (_event, payload = {}) => {
  const operators = loadOperators();
  if (operators.length === 0) {
    return { ok: false, error: 'No operator account configured yet.' };
  }
  const username = normalizeUsername(payload.username);
  const password = String(payload.password || '');
  const found = operators.find((o) => o.username === username);
  if (!found || !verifySecret(password, found.salt, found.hash)) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  const session = createSession(found);
  return {
    ok: true,
    token: session.token,
    user: { username: found.username, displayName: found.displayName, role: found.role },
  };
});

ipcMain.handle('desktop:auth:logout', (_event, token) => {
  if (token) sessions.delete(token);
  return { ok: true };
});

ipcMain.handle('desktop:auth:change-password', (_event, payload = {}) => {
  const session = sessions.get(payload.token);
  if (!session) return { ok: false, error: 'Session expired. Please sign in again.' };
  const newPassword = String(payload.newPassword || '');
  if (newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  const operators = loadOperators();
  const idx = operators.findIndex((o) => o.username === session.username);
  if (idx === -1) return { ok: false, error: 'Account not found.' };
  if (!verifySecret(String(payload.currentPassword || ''), operators[idx].salt, operators[idx].hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  const { salt, hash } = hashSecret(newPassword);
  operators[idx] = { ...operators[idx], salt, hash };
  saveOperators(operators);
  return { ok: true };
});

ipcMain.handle('desktop:auth:list-operators', (_event, token) => {
  const session = sessions.get(token);
  if (!session) return { ok: false, error: 'Session expired.' };
  const operators = loadOperators().map((o) => ({
    username: o.username,
    displayName: o.displayName,
    role: o.role,
  }));
  return { ok: true, operators };
});

ipcMain.handle('desktop:auth:add-operator', (_event, payload = {}) => {
  const session = sessions.get(payload.token);
  if (!session || session.role !== 'admin') {
    return { ok: false, error: 'Only an administrator can add operators.' };
  }
  const username = normalizeUsername(payload.username);
  const password = String(payload.password || '');
  const displayName = String(payload.displayName || '').trim() || username;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return { ok: false, error: 'Username must be 3-32 letters, numbers, dots, or underscores.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  const operators = loadOperators();
  if (operators.some((o) => o.username === username)) {
    return { ok: false, error: 'Operator username already exists.' };
  }
  const { salt, hash } = hashSecret(password);
  operators.push({
    username,
    displayName,
    role: 'operator',
    salt,
    hash,
    createdAt: new Date().toISOString(),
  });
  saveOperators(operators);
  return { ok: true };
});

ipcMain.handle('desktop:auth:remove-operator', (_event, payload = {}) => {
  const session = sessions.get(payload.token);
  if (!session || session.role !== 'admin') {
    return { ok: false, error: 'Only an administrator can remove operators.' };
  }
  const target = normalizeUsername(payload.username);
  if (target === session.username) {
    return { ok: false, error: 'You cannot remove the currently signed-in account.' };
  }
  const operators = loadOperators();
  const next = operators.filter((o) => o.username !== target);
  if (next.length === operators.length) {
    return { ok: false, error: 'Operator not found.' };
  }
  saveOperators(next);
  for (const [tok, sess] of sessions.entries()) {
    if (sess.username === target) sessions.delete(tok);
  }
  return { ok: true };
});

// --- Native Windows Window & Printer Control ---
ipcMain.handle('desktop:set-title', (_event, title) => {
  if (mainWindow && typeof title === 'string' && title.trim()) {
    mainWindow.setTitle(title.trim());
  }
});

ipcMain.handle('desktop:get-printers', async () => {
  if (!mainWindow) return [];
  const printers = await mainWindow.webContents.getPrintersAsync();
  return printers.map((p) => ({
    name: p.name,
    displayName: p.displayName || p.name,
    isDefault: Boolean(p.isDefault),
    status: p.status,
  }));
});

ipcMain.handle('desktop:print-silent', async (_event, options = {}) => {
  if (!mainWindow) return { ok: false, error: 'Main window unavailable' };
  return new Promise((resolve) => {
    mainWindow.webContents.print(
      {
        silent: Boolean(options.silent),
        printBackground: true,
        deviceName: options.deviceName || '',
        copies: Math.max(1, Number(options.copies) || 1),
      },
      (success, failureReason) => {
        if (success) {
          resolve({ ok: true });
        } else {
          resolve({ ok: false, error: failureReason || 'Print cancelled' });
        }
      },
    );
  });
});

async function createWindow() {
  const iconCandidate = path.join(__dirname, '..', 'dist', 'pwa-512x512.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'Automystics — Trust Receipt & Thermal Printer',
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    backgroundColor: '#f3f4f6',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.ELECTRON_START_URL) {
    await mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    const localUrl = await startPackagedStaticServer();
    await mainWindow.loadURL(localUrl);
  }
}

app.whenReady().then(() => {
  void createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
});
