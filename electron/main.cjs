/**
 * 木木的桌角恐龍合奏團 — Electron 主行程（桌面伴遊外殼）。
 *
 * 職責：
 * - 建立安全的主 `BrowserWindow`（contextIsolation、nodeIntegration 關閉）。
 * - 提供 IPC：`set-bar-mode`、`set-always-on-top`、`set-ignore-mouse-events`、
 *   `open-external`、`pointer-region`、`steam:unlock`、`steam:cloud-read`、
 *   `steam:cloud-write`、`steam:presence`。
 * - 桌角窄條模式：工作區底部滿寬 × 280px、置頂、無邊框、天空透明可點擊穿透。
 * - 系統匣（Tray）：切換全視窗／桌角窄條、暫停／續播音樂、結束程式。
 *
 * 所有操作皆以 try/catch 包覆，任何平台差異（無 Tray、無 Steam）都不得讓程式崩潰。
 */

"use strict";

const path = require("node:path");
const { app, BrowserWindow, Menu, Tray, ipcMain, screen, shell } = require("electron");
const { createSteamAdapter } = require("./steam.cjs");

/** 桌角窄條模式高度（px）。 */
const BAR_HEIGHT = 280;

/** 全視窗預設尺寸。 */
const FULL_SIZE = Object.freeze({ width: 1280, height: 720 });

/** 主視窗實例（可能為 null，尚未就緒）。 */
let mainWindow = null;

/** 系統匣實例（部分平台／環境不可用）。 */
let tray = null;

/** 目前是否為桌角窄條模式。 */
let isBarMode = false;

/** 目前音樂是否暫停（供 Tray 選單文案同步）。 */
let musicPaused = false;

/** Steam 橋接層（可能因缺少 steamworks 而降級為不可用）。 */
let steam = { available: false };

/**
 * 取得應用程式根目錄（打包後仍指向 app.asar 內的資源根）。
 * @returns {string}
 */
function appRoot() {
    return app.getAppPath();
}

/**
 * 建立主視窗。
 * @param {{ barMode: boolean }} options
 * @returns {BrowserWindow}
 */
function createWindow(options) {
    const barMode = Boolean(options && options.barMode);
    const bounds = barMode ? barBounds() : { x: undefined, y: undefined, width: FULL_SIZE.width, height: FULL_SIZE.height };

    const win = new BrowserWindow({
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
        minWidth: 960,
        minHeight: 540,
        show: false,
        transparent: barMode,
        frame: !barMode,
        alwaysOnTop: barMode,
        skipTaskbar: false,
        backgroundColor: barMode ? "#00000000" : "#0c1c3e",
        title: "Mumu's Star-Song Band",
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            spellcheck: false,
            additionalArguments: [`--steam-available=${steam && steam.available ? "1" : "0"}`]
        }
    });

    win.loadFile(path.join(appRoot(), "index.html"));

    win.once("ready-to-show", () => {
        if (barMode) {
            applyBarModeBounds(win);
        }
        win.show();
    });

    win.on("closed", () => {
        if (mainWindow === win) mainWindow = null;
    });

    return win;
}

/**
 * 取得主顯示器的桌角窄條模式邊界（工作區底部滿寬）。
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
function barBounds() {
    const display = screen.getPrimaryDisplay();
    const area = display.workArea;
    return {
        x: area.x,
        y: area.y + area.height - BAR_HEIGHT,
        width: area.width,
        height: BAR_HEIGHT
    };
}

/**
 * 將視窗移動並調整為桌角窄條模式。
 * @param {BrowserWindow} win
 * @returns {void}
 */
function applyBarModeBounds(win) {
    try {
        const b = barBounds();
        win.setAlwaysOnTop(true, "screen-saver");
        win.setVisibleOnAllWorkspaces(true);
        win.setBounds(b);
    } catch {
        // 視窗已關閉或平台不支援 → 靜默忽略
    }
}

/**
 * 切換桌角窄條模式（重建視窗以套用 transparent / frame 設定）。
 * @param {boolean} enabled
 * @returns {boolean}
 */
function setBarMode(enabled) {
    const next = Boolean(enabled);
    if (next === isBarMode && mainWindow) return isBarMode;
    isBarMode = next;
    try {
        if (mainWindow) {
            mainWindow.destroy();
            mainWindow = null;
        }
        mainWindow = createWindow({ barMode: isBarMode });
    } catch {
        // 建立失敗時退回全視窗
        isBarMode = false;
        try {
            mainWindow = createWindow({ barMode: false });
        } catch {
            mainWindow = null;
        }
    }
    return isBarMode;
}

/**
 * 切換置頂。
 * @param {boolean} enabled
 * @returns {boolean}
 */
function setAlwaysOnTop(enabled) {
    const on = Boolean(enabled);
    try {
        if (mainWindow) {
            mainWindow.setAlwaysOnTop(on, "floating");
        }
    } catch {
        // 平台不支援時忽略
    }
    return on;
}

/**
 * 切換滑鼠事件穿透（天空區域穿透、恐龍／工具列可點）。
 * @param {boolean} ignore
 * @param {{ forward?: boolean }} [options]
 * @returns {boolean}
 */
function setIgnoreMouseEvents(ignore, options) {
    const on = Boolean(ignore);
    try {
        if (mainWindow) {
            mainWindow.setIgnoreMouseEvents(on, { forward: Boolean(options && options.forward) });
        }
    } catch {
        // 平台不支援時忽略
    }
    return on;
}

/**
 * 以系統預設瀏覽器開啟外部連結（僅允許 http/https）。
 * @param {string} url
 * @returns {boolean}
 */
function openExternal(url) {
    if (typeof url !== "string") return false;
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return false;
    try {
        shell.openExternal(trimmed);
        return true;
    } catch {
        return false;
    }
}

/**
 * 依渲染端回報的指標區域切換穿透狀態。
 * @param {string} region
 * @returns {void}
 */
function handlePointerRegion(region) {
    const value = typeof region === "string" ? region : "interactive";
    setIgnoreMouseEvents(value === "sky", { forward: true });
}

/**
 * 切換音樂播放／暫停並同步 Tray 選單文案。
 * @returns {boolean} 切換後是否為暫停狀態
 */
function toggleMusic() {
    musicPaused = !musicPaused;
    try {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("mumu:music-toggle", { paused: musicPaused });
        }
    } catch {
        // 視窗不存在時忽略
    }
    refreshTrayMenu();
    return musicPaused;
}

/**
 * 建立系統匣選單。
 * @returns {Menu|null}
 */
function buildTrayMenu() {
    try {
        return Menu.buildFromTemplate([
            {
                label: isBarMode ? "切換全視窗模式" : "切換桌角窄條模式",
                click: () => {
                    setBarMode(!isBarMode);
                    refreshTrayMenu();
                }
            },
            {
                label: musicPaused ? "繼續播放音樂" : "暫停音樂",
                click: () => {
                    toggleMusic();
                }
            },
            { type: "separator" },
            {
                label: "結束程式",
                click: () => {
                    try {
                        app.quit();
                    } catch {
                        process.exit(0);
                    }
                }
            }
        ]);
    } catch {
        return null;
    }
}

/**
 * 重建 Tray 選單內容。
 * @returns {void}
 */
function refreshTrayMenu() {
    try {
        if (!tray) return;
        const menu = buildTrayMenu();
        if (menu) tray.setContextMenu(menu);
    } catch {
        // Tray 已失效 → 忽略
    }
}

/**
 * 建立系統匣圖示；任何失敗都不得中斷程式啟動。
 * @returns {Tray|null}
 */
function createTray() {
    try {
        const iconPath = path.join(appRoot(), "icon-512.png");
        const image = Tray && typeof Tray.createFromPath === "function" ? null : null;
        const trayInstance = new Tray(image || iconPath);
        const menu = buildTrayMenu();
        if (menu) trayInstance.setContextMenu(menu);
        trayInstance.on("click", () => {
            try {
                if (mainWindow && !mainWindow.isDestroyed()) {
                    if (mainWindow.isMinimized()) mainWindow.restore();
                    mainWindow.show();
                }
            } catch {
                // 忽略
            }
        });
        return trayInstance;
    } catch {
        // 無 Tray 支援（部分 Linux 環境）→ 靜默降級
        return null;
    }
}

/**
 * 註冊所有 IPC 處理器。
 * @returns {void}
 */
function registerIpcHandlers() {
    ipcMain.handle("set-bar-mode", (_event, enabled) => setBarMode(enabled));
    ipcMain.handle("set-always-on-top", (_event, enabled) => setAlwaysOnTop(enabled));
    ipcMain.handle("set-ignore-mouse-events", (_event, ignore, options) => setIgnoreMouseEvents(ignore, options));
    ipcMain.handle("open-external", (_event, url) => openExternal(url));
    ipcMain.on("pointer-region", (_event, region) => {
        handlePointerRegion(region);
    });

    ipcMain.handle("steam:unlock", (_event, id) => {
        try {
            return steam.available ? Boolean(steam.unlockAchievement(id)) : false;
        } catch {
            return false;
        }
    });
    ipcMain.handle("steam:cloud-read", (_event, filename) => {
        try {
            return steam.available ? steam.loadCloud(filename) : null;
        } catch {
            return null;
        }
    });
    ipcMain.handle("steam:cloud-write", (_event, filename, payload) => {
        try {
            return steam.available ? Boolean(steam.saveCloud(filename, payload)) : false;
        } catch {
            return false;
        }
    });
    ipcMain.handle("steam:presence", (_event, key, value) => {
        try {
            return steam.available ? Boolean(steam.setRichPresence(key, value)) : false;
        } catch {
            return false;
        }
    });
    ipcMain.handle("steam:available", () => Boolean(steam && steam.available));
}

app.whenReady().then(() => {
    steam = createSteamAdapter();
    registerIpcHandlers();
    mainWindow = createWindow({ barMode: false });
    tray = createTray();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            mainWindow = createWindow({ barMode: isBarMode });
        }
    });
}).catch(() => {
    // 啟動失敗時仍建立基本視窗，避免完全無畫面
    try {
        mainWindow = createWindow({ barMode: false });
    } catch {
        mainWindow = null;
    }
});

app.on("window-all-closed", () => {
    try {
        if (process.platform !== "darwin") app.quit();
    } catch {
        // 忽略
    }
});

app.on("before-quit", () => {
    try {
        if (tray) {
            tray.destroy();
            tray = null;
        }
    } catch {
        // 忽略
    }
});
