import { app, BrowserWindow, Menu, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startSpecPageServer } from '../server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');

let mainWindow = null;
let serverInstance = null;

function buildAppMenu(serverUrl, userDataDir) {
  const template = [
    {
      label: 'Tệp & Dữ liệu',
      submenu: [
        {
          label: 'Mở Thư mục Dữ liệu trên Windows',
          click: () => {
            void shell.openPath(userDataDir);
          },
        },
        {
          label: 'Tải lại Giao diện',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow?.reload(),
        },
        { type: 'separator' },
        { role: 'quit', label: 'Thoát Phần mềm' },
      ],
    },
    {
      label: 'Xem',
      submenu: [
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
        { role: 'zoomIn', label: 'Phóng to' },
        { role: 'zoomOut', label: 'Thu nhỏ' },
        { role: 'resetZoom', label: 'Cỡ mặc định' },
        { type: 'separator' },
        { role: 'toggleDevTools', label: 'Công cụ Nhà phát triển' },
      ],
    },
    {
      label: 'Liên kết nhanh',
      submenu: [
        {
          label: 'Mở trên Trình duyệt ngoài',
          click: () => {
            void shell.openExternal(serverUrl);
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createDesktopWindow() {
  const userDataDir = path.join(app.getPath('userData'), 'SpecPageData');
  const dataDir = path.join(userDataDir, 'data');
  const publicDir = path.join(userDataDir, 'public');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  process.env.DATA_DIR = dataDir;
  process.env.PUBLIC_DIR = publicDir;
  process.env.SPECPAGE_DESKTOP = '1';

  const { server, port } = await startSpecPageServer({
    port: 0,
    host: '127.0.0.1',
    rootDir: userDataDir,
    publicDir,
    distDir: path.join(APP_ROOT, 'dist'),
    assetRootDir: APP_ROOT,
  });
  serverInstance = server;
  const serverUrl = `http://127.0.0.1:${port}/`;

  buildAppMenu(serverUrl, userDataDir);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: 'SpecPage Studio — Phần mềm Thiết kế Web & AI',
    icon: path.join(APP_ROOT, 'build', 'icon.ico'),
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`http://127.0.0.1:${port}`)) {
      return { action: 'allow' };
    }
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(serverUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  void createDesktopWindow();
});

app.on('window-all-closed', () => {
  if (serverInstance) {
    serverInstance.close();
    serverInstance = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
