/**
 * 木木的桌角恐龍合奏團 — Electron Preload 安全橋接層。
 *
 * 透過 `contextBridge` 僅暴露白名單 API 給渲染端：
 * `isDesktop`、`setBarMode`、`setAlwaysOnTop`、`setIgnoreMouseEvents`、
 * `openExternal`、`isSteamAvailable`、`unlockAchievement`、`setRichPresence`、
 * `saveCloud`、`loadCloud`、`onMusicToggle`。
 *
 * 安全原則：
 * - `contextIsolation: true` + `nodeIntegration: false`。
 * - 只暴露具名函式，不暴露 `ipcRenderer` 原始物件。
 * - 所有 IPC 呼叫皆包在 try/catch，任何錯誤都回傳失敗值。
 */

"use strict";

const { contextBridge, ipcRenderer } = require("electron");

/**
 * 安全地呼叫 IPC invoke。
 * @param {string} channel
 * @param {...any} args
 * @returns {Promise<any>}
 */
function safeInvoke(channel, ...args) {
    try {
        return Promise.resolve(ipcRenderer.invoke(channel, ...args));
    } catch {
        return Promise.resolve(false);
    }
}

/** 對外的桌面 API 白名單。 */
const api = {
    /** 是否為 Electron 桌面環境。 */
    isDesktop: true,

    /**
     * 切換桌角窄條模式。
     * @param {boolean} enabled
     * @returns {Promise<any>}
     */
    setBarMode: (enabled) => safeInvoke("set-bar-mode", Boolean(enabled)),

    /**
     * 切換置頂。
     * @param {boolean} enabled
     * @returns {Promise<any>}
     */
    setAlwaysOnTop: (enabled) => safeInvoke("set-always-on-top", Boolean(enabled)),

    /**
     * 切換滑鼠事件穿透。
     * @param {boolean} ignore
     * @param {{ forward?: boolean }} [options]
     * @returns {Promise<any>}
     */
    setIgnoreMouseEvents: (ignore, options) => safeInvoke("set-ignore-mouse-events", Boolean(ignore), options || {}),

    /**
     * 以系統預設瀏覽器開啟外部連結（僅允許 http/https）。
     * @param {string} url
     * @returns {Promise<any>}
     */
    openExternal: (url) => safeInvoke("open-external", String(url == null ? "" : url)),

    /**
     * 回報目前指標所在區域（sky / interactive）。
     * @param {string} region
     * @returns {void}
     */
    reportPointerRegion: (region) => {
        try {
            ipcRenderer.send("pointer-region", String(region == null ? "interactive" : region));
        } catch {
            // 忽略
        }
    },

    /**
     * Steam 是否可用。
     * @returns {Promise<boolean>}
     */
    isSteamAvailable: () => safeInvoke("steam:available"),

    /**
     * 解鎖 Steam 成就。
     * @param {string} id
     * @returns {Promise<boolean>}
     */
    unlockAchievement: (id) => safeInvoke("steam:unlock", String(id == null ? "" : id)),

    /**
     * 設定 Rich Presence。
     * @param {string} key
     * @param {string} value
     * @returns {Promise<boolean>}
     */
    setRichPresence: (key, value) => safeInvoke("steam:presence", String(key == null ? "" : key), String(value == null ? "" : value)),

    /**
     * 寫入 Steam Cloud。
     * @param {string} filename
     * @param {string} payload
     * @returns {Promise<boolean>}
     */
    saveCloud: (filename, payload) => safeInvoke("steam:cloud-write", String(filename == null ? "" : filename), String(payload == null ? "" : payload)),

    /**
     * 讀取 Steam Cloud。
     * @param {string} filename
     * @returns {Promise<string|null>}
     */
    loadCloud: (filename) => safeInvoke("steam:cloud-read", String(filename == null ? "" : filename)),

    /**
     * 訂閱主行程的音樂切換事件。
     * @param {(payload: any) => void} callback
     * @returns {() => void} 取消訂閱函式
     */
    onMusicToggle: (callback) => {
        try {
            if (typeof callback !== "function") return () => {};
            const listener = (_event, payload) => {
                try {
                    callback(payload);
                } catch {
                    // 忽略
                }
            };
            ipcRenderer.on("mumu:music-toggle", listener);
            return () => {
                try {
                    ipcRenderer.removeListener("mumu:music-toggle", listener);
                } catch {
                    // 忽略
                }
            };
        } catch {
            return () => {};
        }
    }
};

try {
    contextBridge.exposeInMainWorld("mumuDesktop", api);
} catch {
    // contextBridge 不可用時靜默降級（純瀏覽器環境）
}
