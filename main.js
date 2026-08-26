const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  screen,
} = require('electron');
const path = require('path');
const fs = require('fs');

const PET_SIZE = 160;
const WALK_PADDING = 24;
const WALK_INTERVAL_MS = 40;
const WALK_SPEED = 2.2;

/** @type {BrowserWindow | null} */
let uploadWin = null;
/** @type {BrowserWindow | null} */
let petWin = null;

let walkTimer = null;
let walkPaused = false;
let walkDx = WALK_SPEED;
let walkDy = 0;
let facingLeft = false;
let dragActive = false;
let hitSessionActive = false;
let contextMenuOpen = false;
let userWalkPaused = false;

function syncWalkPause() {
  walkPaused = dragActive || hitSessionActive || contextMenuOpen || userWalkPaused;
}

function petImagePath() {
  return path.join(app.getPath('userData'), 'pet-image.png');
}

function hasPetImage() {
  return fs.existsSync(petImagePath());
}

function createUploadWindow() {
  if (uploadWin && !uploadWin.isDestroyed()) {
    uploadWin.focus();
    return;
  }

  uploadWin = new BrowserWindow({
    width: 520,
    height: 640,
    resizable: false,
    title: '创建桌面宠物',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
  });

  uploadWin.loadFile(path.join(__dirname, 'src', 'upload.html'));
  uploadWin.on('closed', () => {
    uploadWin = null;
    if (!hasPetImage() && (!petWin || petWin.isDestroyed())) {
      app.quit();
    }
  });
}

function createPetWindow() {
  if (petWin && !petWin.isDestroyed()) {
    petWin.webContents.send('pet:reload-image');
    petWin.focus();
    return;
  }

  const { workArea } = screen.getPrimaryDisplay();
  const x = Math.round(workArea.x + workArea.width / 2 - PET_SIZE / 2);
  const y = Math.round(workArea.y + workArea.height - PET_SIZE - 80);

  petWin = new BrowserWindow({
    width: PET_SIZE + 40,
    height: PET_SIZE + 80,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  petWin.setAlwaysOnTop(true, 'screen-saver');
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  petWin.loadFile(path.join(__dirname, 'src', 'pet.html'));

  petWin.once('ready-to-show', () => {
    petWin.show();
    startWalking();
  });

  petWin.on('closed', () => {
    stopWalking();
    petWin = null;
  });
}

function stopWalking() {
  if (walkTimer) {
    clearInterval(walkTimer);
    walkTimer = null;
  }
}

function pickWalkDirection() {
  const dirs = [
    { dx: WALK_SPEED, dy: 0, left: false },
    { dx: -WALK_SPEED, dy: 0, left: true },
    { dx: WALK_SPEED * 0.7, dy: WALK_SPEED * 0.5, left: false },
    { dx: -WALK_SPEED * 0.7, dy: WALK_SPEED * 0.5, left: true },
    { dx: WALK_SPEED * 0.7, dy: -WALK_SPEED * 0.5, left: false },
    { dx: -WALK_SPEED * 0.7, dy: -WALK_SPEED * 0.5, left: true },
    { dx: 0, dy: 0, left: facingLeft },
  ];
  const next = dirs[Math.floor(Math.random() * dirs.length)];
  walkDx = next.dx;
  walkDy = next.dy;
  facingLeft = next.left;
  if (petWin && !petWin.isDestroyed()) {
    petWin.webContents.send('pet:facing', facingLeft);
  }
}

function startWalking() {
  stopWalking();
  pickWalkDirection();
  let stepsUntilTurn = 40 + Math.floor(Math.random() * 80);

  walkTimer = setInterval(() => {
    if (!petWin || petWin.isDestroyed() || walkPaused) return;

    stepsUntilTurn -= 1;
    if (stepsUntilTurn <= 0) {
      pickWalkDirection();
      stepsUntilTurn = 40 + Math.floor(Math.random() * 100);
    }

    if (walkDx === 0 && walkDy === 0) return;

    const display = screen.getDisplayNearestPoint(petWin.getBounds());
    const { workArea } = display;
    const [wx, wy] = petWin.getPosition();
    const { width, height } = petWin.getBounds();

    let nx = wx + walkDx;
    let ny = wy + walkDy;

    const minX = workArea.x + WALK_PADDING;
    const maxX = workArea.x + workArea.width - width - WALK_PADDING;
    const minY = workArea.y + WALK_PADDING;
    const maxY = workArea.y + workArea.height - height - WALK_PADDING;

    if (nx < minX || nx > maxX) {
      walkDx *= -1;
      facingLeft = walkDx < 0;
      petWin.webContents.send('pet:facing', facingLeft);
      nx = Math.min(maxX, Math.max(minX, nx));
    }
    if (ny < minY || ny > maxY) {
      walkDy *= -1;
      ny = Math.min(maxY, Math.max(minY, ny));
    }

    petWin.setPosition(Math.round(nx), Math.round(ny));
    petWin.webContents.send('pet:walking', walkDx !== 0 || walkDy !== 0);
  }, WALK_INTERVAL_MS);
}

function showPetContextMenu() {
  if (!petWin || petWin.isDestroyed()) return;

  const menu = Menu.buildFromTemplate([
    {
      label: '喂食 🍎',
      click: () => petWin.webContents.send('pet:feed'),
    },
    {
      label: '殴打 👊',
      click: () => {
        petWin.webContents.send('pet:hit');
      },
    },
    {
      label: '换一张图',
      click: () => createUploadWindow(),
    },
    { type: 'separator' },
    {
      label: userWalkPaused ? '继续走动' : '暂停走动',
      click: () => {
        userWalkPaused = !userWalkPaused;
        syncWalkPause();
        if (petWin && !petWin.isDestroyed()) {
          petWin.webContents.send(
            'pet:walking',
            !walkPaused && (walkDx !== 0 || walkDy !== 0)
          );
        }
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => app.quit(),
    },
  ]);

  contextMenuOpen = true;
  syncWalkPause();
  petWin.webContents.send('pet:walking', false);

  menu.popup({
    window: petWin,
    callback: () => {
      contextMenuOpen = false;
      syncWalkPause();
      if (petWin && !petWin.isDestroyed()) {
        petWin.webContents.send(
          'pet:walking',
          !walkPaused && (walkDx !== 0 || walkDy !== 0)
        );
      }
    },
  });
}

ipcMain.handle('pet:save-image', async (_event, dataUrl) => {
  const base64 = String(dataUrl).replace(/^data:image\/\w+;base64,/, '');
  const buf = Buffer.from(base64, 'base64');
  fs.writeFileSync(petImagePath(), buf);
  return { ok: true, path: petImagePath() };
});

ipcMain.handle('pet:get-image', async () => {
  if (!hasPetImage()) return null;
  const buf = fs.readFileSync(petImagePath());
  return `data:image/png;base64,${buf.toString('base64')}`;
});

ipcMain.handle('pet:open-pet', async () => {
  if (uploadWin && !uploadWin.isDestroyed()) {
    uploadWin.close();
  }
  createPetWindow();
  return true;
});

ipcMain.on('pet:drag-start', () => {
  dragActive = true;
  syncWalkPause();
});

ipcMain.on('pet:drag-move', (_event, { screenX, screenY, offsetX, offsetY }) => {
  if (!petWin || petWin.isDestroyed()) return;
  petWin.setPosition(
    Math.round(screenX - offsetX),
    Math.round(screenY - offsetY)
  );
});

ipcMain.on('pet:drag-end', () => {
  dragActive = false;
  syncWalkPause();
});

ipcMain.on('pet:context-menu', () => {
  showPetContextMenu();
});

ipcMain.on('pet:bounce', () => {
  walkPaused = true;
  setTimeout(() => {
    syncWalkPause();
  }, 700);
});

ipcMain.on('pet:hit-session', (_event, active) => {
  hitSessionActive = !!active;
  syncWalkPause();
});

app.whenReady().then(() => {
  if (hasPetImage()) {
    createPetWindow();
  } else {
    createUploadWindow();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', () => {
  stopWalking();
});
