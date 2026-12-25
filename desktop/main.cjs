'use strict';

const { app, BrowserWindow, globalShortcut, Menu } = require('electron');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Hardware acceleration for 3D/WebGL in Electron
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');

const HOSTED_APP_URL =
  process.env.YOS_APP_URL ||
  'https://ais-pre-ji6mc3k4nsezkrjordwflo-731589647786.europe-west3.run.app';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

let localServer = null;
let mainWindow = null;

function resolveBundledWebDir() {
  const candidates = [
    path.join(__dirname, 'web'),
    path.join(__dirname, '..', 'dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return path.resolve(dir);
    }
  }
  return null;
}

function startLocalStaticServer(webDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const rawUrl = (req.url || '/').split('?')[0];

        // Proxy /api requests to hosted backend so game endpoints work even in local mode
        if (rawUrl.startsWith('/api/')) {
          const target = new URL(req.url, HOSTED_APP_URL);
          const proxyReq = https.request(
            target,
            {
              method: req.method,
              headers: {
                ...req.headers,
                host: target.host,
              },
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
              proxyRes.pipe(res);
            },
          );
          proxyReq.on('error', () => {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'Remote backend unavailable' }));
          });
          req.pipe(proxyReq);
          return;
        }

        let decoded = decodeURIComponent(rawUrl);
        if (decoded === '/') decoded = '/index.html';
        const candidate = path.resolve(webDir, '.' + decoded);
        const safePath = candidate.startsWith(webDir) ? candidate : path.join(webDir, 'index.html');
        let fileToSend = safePath;
        if (!fs.existsSync(fileToSend) || fs.statSync(fileToSend).isDirectory()) {
          fileToSend = path.join(webDir, 'index.html');
        }
        const ext = path.extname(fileToSend).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(fileToSend).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function isAllowedNav(targetUrl, allowedOrigin) {
  try {
    const u = new URL(targetUrl);
    if (u.protocol === 'about:' || u.protocol === 'data:' || u.protocol === 'blob:') return true;
    if (u.origin === allowedOrigin) return true;
    if (u.hostname.endsWith('google.com') || u.hostname.endsWith('firebaseapp.com')) return true;
    return false;
  } catch {
    return false;
  }
}

async function createWindow() {
  Menu.setApplicationMenu(null);

  const webDir = resolveBundledWebDir();

  // Prefer hosted server for full online synchronization and live account save;
  // Fall back to bundled offline static server if offline or unreachable
  let startUrl = HOSTED_APP_URL;
  let allowedOrigin = new URL(startUrl).origin;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    title: 'YOSBROS ROYALE',
    icon: fs.existsSync(path.join(__dirname, 'icon.png'))
      ? path.join(__dirname, 'icon.png')
      : fs.existsSync(path.join(__dirname, 'web', 'icon.png'))
        ? path.join(__dirname, 'web', 'icon.png')
        : undefined,
    backgroundColor: '#090512',
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Strip 'Electron' and app name from User-Agent so Google OAuth doesn't block login with disallowed_useragent
  const originalUa = mainWindow.webContents.getUserAgent();
  const cleanUa = originalUa
    .replace(/Electron\/[0-9\.]+\s?/g, '')
    .replace(/yosbros[^\s]+\s?/gi, '');
  mainWindow.webContents.setUserAgent(cleanUa);

  // Allow Google Auth and Firebase popup windows
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.includes('accounts.google.com') ||
      url.includes('.firebaseapp.com') ||
      url.includes('google.com')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          title: 'Google Sign In',
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    if (!isAllowedNav(navUrl, allowedOrigin)) {
      event.preventDefault();
    }
  });

  // If hosted server fails to load (e.g. offline), start and load local bundled game
  mainWindow.webContents.on('did-fail-load', async (_e, errorCode, _desc, _url, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (!localServer && webDir) {
      try {
        const started = await startLocalStaticServer(webDir);
        localServer = started.server;
        allowedOrigin = new URL(started.url).origin;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL(started.url);
        }
      } catch {
        // keep existing error view
      }
    }
  });

  try {
    await mainWindow.loadURL(startUrl);
  } catch {
    if (webDir) {
      const started = await startLocalStaticServer(webDir);
      localServer = started.server;
      allowedOrigin = new URL(started.url).origin;
      await mainWindow.loadURL(started.url);
    }
  }

  globalShortcut.register('F11', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });
}

// Clean User-Agent on all created windows (including Google OAuth popups)
app.on('web-contents-created', (_event, contents) => {
  const current = contents.getUserAgent();
  const clean = current
    .replace(/Electron\/[0-9\.]+\s?/g, '')
    .replace(/yosbros[^\s]+\s?/gi, '');
  contents.setUserAgent(clean);
});

app.whenReady().then(createWindow);

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (localServer) {
    localServer.close();
    localServer = null;
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
