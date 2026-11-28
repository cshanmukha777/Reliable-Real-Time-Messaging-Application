import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  net,
  Notification,
  powerMonitor,
  safeStorage,
  screen,
  session,
  shell,
  Tray,
} from 'electron';
import { constants, readFileSync } from 'node:fs';
import {
  mkdtemp,
  open,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { basename, dirname, extname, join } from 'node:path';
import type {
  DesktopAction,
  Destination,
  RequestName,
  RequestHandler,
  Response,
} from './bridge';
import { atomicWrite, CredentialVault } from './vault';
import {
  trustedFrame,
  deepLink,
  idPattern,
  isRenderer,
  maxBytes,
  mimeTypes,
  permitsLoopback,
  rendererOrigin,
  rendererPath,
  scopePattern,
  validatedFile,
} from './policy';

const root = join(__dirname, 'renderer');
let window: BrowserWindow | undefined;
let initialized = false;
let tray: Tray | undefined;
let scope: string | null = null;
let arrival: Destination | null = null;
let status = 'offline';
let unread = false;
const presented = new Map<string, Notification>();
const seen = new Set<string>();
const locks = new Set<string>();

function stateFile(name: string) {
  return join(app.getPath('userData'), name);
}

function persistent() {
  return (
    safeStorage.isEncryptionAvailable() &&
    (process.platform !== 'linux' ||
      safeStorage.getSelectedStorageBackend() !== 'basic_text')
  );
}

function deliver(action: DesktopAction) {
  window?.webContents.send('desktop:action', action);
}

function show() {
  if (!initialized) return;
  if (!window || window.isDestroyed()) createWindow();
  if (window?.isMinimized()) window.restore();
  window?.show();
  window?.focus();
}

function route(destination: Destination) {
  show();
  if (!scope) arrival = destination.scope ? null : destination;
  else window?.webContents.send('desktop:destination', destination);
}

function resetScope(next: string | null) {
  if (scope !== next) {
    scope = next;
    for (const notification of [...presented.values()]) notification.close();
    presented.clear();
    seen.clear();
    status = 'offline';
    unread = false;
    updateTray();
  }
  if (next && arrival) {
    const destination = arrival;
    arrival = null;
    route(destination);
  }
}

function updateTray() {
  tray?.setToolTip(`ChatApp · ${status}${unread ? ' · Unread messages' : ''}`);
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open ChatApp', click: show },
      {
        label: `Connection: ${status}${unread ? ' · Unread messages' : ''}`,
        enabled: false,
      },
      {
        label: 'Notification Preferences',
        click: () => {
          show();
          deliver('notifications');
        },
      },
      { type: 'separator' },
      { role: 'quit' },
    ]),
  );
}

function handle<K extends RequestName>(
  name: K,
  count: number,
  work: RequestHandler<K>,
) {
  ipcMain.handle(
    `desktop:${name}`,
    async (event, ...args): Promise<Response<unknown>> => {
      const sender = event.senderFrame;
      if (
        !trustedFrame(
          window?.webContents,
          event.sender,
          event.sender.mainFrame,
          sender,
        ) ||
        args.length !== count
      ) {
        return { ok: false, error: 'Desktop request rejected.' };
      }
      try {
        const invoke = work as (...payload: unknown[]) => unknown;
        return { ok: true, value: await invoke(...args) };
      } catch {
        return {
          ok: false,
          error: 'Desktop operation could not be completed.',
        };
      }
    },
  );
}

function installHandlers(origins: string[]) {
  handle('info', 0, () => ({
    version: app.getVersion(),
    platform: process.platform,
    persistentCredentials: persistent(),
    notifications: Notification.isSupported(),
  }));
  const vault = new CredentialVault(stateFile('session.enc'), origins, {
    available: persistent,
    encrypt: (value) => safeStorage.encryptString(value),
    decrypt: (encrypted) => safeStorage.decryptString(encrypted),
  });
  handle('readCredential', 0, () => vault.read());
  handle('writeCredential', 1, (value) => vault.write(value));
  handle('clearCredential', 0, () => {
    resetScope(null);
    vault.clear();
  });
  handle('pick', 1, async (imageOnly) => {
    if (
      typeof imageOnly !== 'boolean' ||
      !window ||
      !scope ||
      locks.has('pick')
    )
      throw new Error('Picker unavailable');
    const parent = window;
    const active = scope;
    locks.add('pick');
    try {
      const extensions = Object.entries(mimeTypes)
        .filter(([, mime]) => !imageOnly || mime.startsWith('image/'))
        .map(([ext]) => ext.slice(1));
      const result = await dialog.showOpenDialog(parent, {
        title: imageOnly ? 'Choose a photo' : 'Choose an attachment',
        properties: ['openFile'],
        filters: [
          { name: imageOnly ? 'Images' : 'Supported attachments', extensions },
        ],
      });
      const path = result.filePaths[0];
      if (result.canceled || !path || scope !== active || parent !== window)
        return null;
      const mimeType = mimeTypes[extname(path).toLowerCase()];
      if (!mimeType || (imageOnly && !mimeType.startsWith('image/')))
        throw new Error('Unsupported file');
      const file = await open(
        path,
        constants.O_RDONLY |
          (constants.O_NOFOLLOW ?? 0) |
          (constants.O_NONBLOCK ?? 0),
      );
      try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size < 1 || stat.size > maxBytes)
          throw new Error('Invalid file size');
        const bytes = Buffer.alloc(stat.size + 1);
        let offset = 0;
        while (offset < bytes.length) {
          const { bytesRead } = await file.read(
            bytes,
            offset,
            bytes.length - offset,
            offset,
          );
          if (!bytesRead) break;
          offset += bytesRead;
        }
        if (offset !== stat.size || scope !== active || parent !== window)
          throw new Error('Picker context changed');
        return validatedFile({
          fileName: basename(path),
          mimeType,
          bytes: Uint8Array.from(bytes.subarray(0, offset)),
        });
      } finally {
        await file.close();
      }
    } finally {
      locks.delete('pick');
    }
  });
  handle('save', 1, async (input) => {
    if (!window || !scope || locks.has('save'))
      throw new Error('Save dialog unavailable');
    const { fileName, mimeType, bytes } = validatedFile(input);
    const parent = window;
    const active = scope;
    locks.add('save');
    try {
      const result = await dialog.showSaveDialog(parent, {
        title: 'Save attachment',
        defaultPath: fileName,
        filters: [{ name: mimeType, extensions: [extname(fileName).slice(1)] }],
      });
      if (
        result.canceled ||
        !result.filePath ||
        scope !== active ||
        parent !== window
      )
        return false;
      if (mimeTypes[extname(result.filePath).toLowerCase()] !== mimeType)
        throw new Error('Unsupported extension');
      const temporary = await mkdtemp(
        join(dirname(result.filePath), '.chatapp-'),
      );
      try {
        const staged = join(temporary, 'attachment');
        await writeFile(staged, bytes, { mode: 0o600, flag: 'wx' });
        if (scope !== active || parent !== window) return false;
        await rename(staged, result.filePath);
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
      return true;
    } finally {
      locks.delete('save');
    }
  });
  handle('setScope', 1, (value) => {
    if (
      value !== null &&
      (typeof value !== 'string' || !scopePattern.test(value))
    )
      throw new Error('Invalid account scope');
    resetScope(value);
  });
  handle('setPresence', 1, (value) => {
    if (
      !value ||
      !['offline', 'connecting', 'replaying', 'live', 'retrying'].includes(
        value.status,
      ) ||
      typeof value.unread !== 'boolean'
    )
      throw new Error('Invalid connection state');
    if (!scope || (value.status === status && value.unread === unread)) return;
    status = value.status;
    unread = value.unread;
    updateTray();
  });
  handle('notify', 1, (value) => {
    if (
      !value ||
      !scope ||
      value.scope !== scope ||
      typeof value.conversationId !== 'string' ||
      !idPattern.test(value.conversationId) ||
      typeof value.messageId !== 'string' ||
      !idPattern.test(value.messageId)
    )
      throw new Error('Invalid notification');
    if (
      !Notification.isSupported() ||
      seen.has(value.messageId) ||
      presented.size >= 5
    )
      return;
    const notification = new Notification({
      title: 'ChatApp',
      body: 'You have a new message.',
    });
    seen.add(value.messageId);
    if (seen.size > 256) seen.delete(seen.values().next().value!);
    presented.set(value.messageId, notification);
    const clear = () => presented.delete(value.messageId);
    notification.once('close', clear);
    notification.once('failed', clear);
    notification.once('click', () => {
      clear();
      if (scope === value.scope)
        route({ conversationId: value.conversationId, scope: value.scope });
    });
    notification.show();
  });
}

function createWindow() {
  const minWidth = 720;
  const minHeight = 500;
  const options = { width: 1120, height: 760 };
  try {
    const saved = JSON.parse(readFileSync(stateFile('window.json'), 'utf8'));
    if (
      ['x', 'y', 'width', 'height'].every((key) =>
        Number.isSafeInteger(saved[key]),
      )
    ) {
      const area = screen.getDisplayMatching(saved).workArea;
      const width = Math.max(minWidth, Math.min(saved.width, area.width));
      const height = Math.max(minHeight, Math.min(saved.height, area.height));
      Object.assign(options, {
        width,
        height,
        x: Math.min(
          Math.max(saved.x, area.x),
          area.x + Math.max(0, area.width - width),
        ),
        y: Math.min(
          Math.max(saved.y, area.y),
          area.y + Math.max(0, area.height - height),
        ),
      });
    }
  } catch {
    // A missing or invalid preference uses default bounds.
  }
  const active = new BrowserWindow({
    ...options,
    minWidth,
    minHeight,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
    },
  });
  window = active;
  active.once('ready-to-show', () => active.show());
  active.on('close', () => {
    try {
      atomicWrite(
        stateFile('window.json'),
        JSON.stringify(active.getNormalBounds()),
      );
    } catch {
      /* Bounds are optional. */
    }
  });
  active.on('closed', () => {
    window = undefined;
    resetScope(null);
  });
  active.webContents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument) resetScope(null);
  });
  active.webContents.on('will-navigate', (event) => {
    if (!isRenderer(event.url)) event.preventDefault();
  });
  active.webContents.on('will-redirect', (event) => {
    if (!isRenderer(event.url)) event.preventDefault();
  });
  active.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  active.webContents.on('render-process-gone', (_event, details) => {
    resetScope(null);
    if (details.reason !== 'clean-exit' && !active.isDestroyed()) {
      const selected = dialog.showMessageBoxSync(active, {
        type: 'error',
        message: 'ChatApp stopped unexpectedly.',
        buttons: ['Reload', 'Close'],
      });
      if (selected === 0)
        void active.loadURL(rendererOrigin).catch(() => active.close());
      else active.close();
    }
  });
  void active.loadURL(rendererOrigin).catch(() => {
    dialog.showErrorBox(
      'ChatApp',
      'The installed renderer could not be loaded.',
    );
    app.quit();
  });
}

function setupMenu() {
  const mac = process.platform === 'darwin';
  const preferences: Electron.MenuItemConstructorOptions = {
    label: 'Preferences',
    accelerator: 'CmdOrCtrl+,',
    click: () => deliver('preferences'),
  };
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac
        ? [
            {
              label: app.name,
              submenu: [
                { role: 'about' as const },
                preferences,
                { type: 'separator' as const },
                { role: 'quit' as const },
              ],
            },
          ]
        : []),
      {
        label: 'File',
        submenu: [
          {
            label: 'New Conversation',
            accelerator: 'CmdOrCtrl+N',
            click: () => deliver('new'),
          },
          {
            label: 'Search Conversation',
            accelerator: 'CmdOrCtrl+F',
            click: () => deliver('search'),
          },
          {
            label: 'Focus Composer',
            accelerator: 'CmdOrCtrl+Shift+L',
            click: () => deliver('composer'),
          },
          ...(!mac
            ? [
                preferences,
                { role: 'about' as const },
                { role: 'quit' as const },
              ]
            : []),
        ],
      },
      { role: 'editMenu' },
      { role: 'windowMenu' },
      {
        role: 'help',
        submenu: [
          {
            label: 'Project Documentation',
            click: () =>
              void shell
                .openExternal(
                  'https://github.com/cshanmukha777/Reliable-Real-Time-Messaging-Application#readme',
                )
                .catch(() => undefined),
          },
        ],
      },
    ]),
  );
}

function acceptLink(value: string) {
  const destination = deepLink(value);
  if (!destination) return;
  if (app.isReady() && window) route(destination);
  else arrival = destination;
}

if (app.isPackaged) {
  app.commandLine.removeSwitch('remote-debugging-port');
  app.commandLine.removeSwitch('remote-debugging-pipe');
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event, argv) => {
    show();
    argv.forEach(acceptLink);
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    acceptLink(url);
  });
  process.argv.forEach(acceptLink);
  app.on('window-all-closed', () => app.quit());
  app.on('activate', show);

  void app
    .whenReady()
    .then(async () => {
      const config = JSON.parse(
        await readFile(join(root, 'desktop-config.json'), 'utf8'),
      ) as { origins: string[]; apiOrigins: string[]; local: boolean };
      const apiSources = config.origins
        .map((input) => {
          const url = new URL(input);
          if (
            url.origin !== input ||
            (url.protocol !== 'https:' &&
              !(
                config.local &&
                url.protocol === 'http:' &&
                ['127.0.0.1', 'localhost'].includes(url.hostname)
              ))
          )
            throw new Error('Invalid origin');
          return `${url.origin} ${url.protocol === 'https:' ? 'wss' : 'ws'}://${url.host}`;
        })
        .join(' ');
      const contentSecurityPolicy = [
        "default-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'none'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "worker-src 'self' blob:",
        `connect-src 'self' blob: ${apiSources}`,
      ].join('; ');
      const desktopSession = session.defaultSession;
      const evaluation =
        config.local &&
        config.origins.some((origin) => origin.startsWith('http:'));
      const allowLoopback = (
        owner: Electron.WebContents | null,
        permission: string,
        url: string,
        isMainFrame: boolean,
      ) =>
        Boolean(
          window &&
          owner === window.webContents &&
          permitsLoopback(evaluation, permission, url, isMainFrame),
        );
      desktopSession.setPermissionRequestHandler(
        (owner, permission, done, details) =>
          done(
            allowLoopback(
              owner,
              permission,
              details.requestingUrl,
              details.isMainFrame,
            ),
          ),
      );
      desktopSession.setPermissionCheckHandler(
        (owner, permission, origin, details) =>
          allowLoopback(owner, permission, origin, details.isMainFrame),
      );
      desktopSession.on('will-download', (event) => event.preventDefault());
      await desktopSession.protocol.handle('https', async (request) => {
        if (!isRenderer(request.url))
          return net.fetch(request, { bypassCustomProtocolHandlers: true });
        try {
          if (request.method !== 'GET')
            return new Response(null, { status: 405 });
          const file = rendererPath(root, request.url);
          if (!file) return new Response(null, { status: 404 });
          const asset = await net.fetch(pathToFileURL(file).href);
          if (!asset.ok) return new Response(null, { status: 404 });
          const headers = new Headers(asset.headers);
          if (file.endsWith('.wasm'))
            headers.set('Content-Type', 'application/wasm');
          if (file.endsWith('.html'))
            headers.set('Content-Type', 'text/html; charset=utf-8');
          if (file.endsWith('.js'))
            headers.set('Content-Type', 'text/javascript; charset=utf-8');
          headers.set('Content-Security-Policy', contentSecurityPolicy);
          headers.set('X-Content-Type-Options', 'nosniff');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
          headers.set('Cross-Origin-Resource-Policy', 'same-origin');
          return new Response(asset.body, { headers });
        } catch {
          return new Response(null, { status: 404 });
        }
      });
      installHandlers(config.apiOrigins);
      setupMenu();
      app.setAsDefaultProtocolClient('chatapp-desktop');
      const icon = nativeImage.createFromPath(
        join(__dirname, '../assets/trayTemplate.png'),
      );
      icon.setTemplateImage(process.platform === 'darwin');
      if (!icon.isEmpty()) {
        tray = new Tray(icon);
        tray.on('click', show);
      }
      updateTray();
      powerMonitor.on('resume', () => deliver('resume'));
      initialized = true;
      createWindow();
    })
    .catch(() => {
      dialog.showErrorBox(
        'ChatApp',
        'Could not initialize the desktop application.',
      );
      app.quit();
    });
}
