/**
 * 木木的桌角恐龍合奏團 — Steamworks 橋接層（純瀏覽器 / 桌面版皆可安全使用）。
 *
 * 匯出契約：`createSteamBridge()` 回傳
 * `{ isAvailable(), unlockAchievement(id), setRichPresence(key, value), saveCloud(filename, jsonStr), loadCloud(filename), openStorePage(appId) }`
 *
 * 降級策略：
 * - 純瀏覽器（無 `window.mumuDesktop`）→ 全部功能回傳失敗值，永不拋錯。
 * - Electron 但 Steam 未啟動 → IPC 回傳 `null` / `false`，同樣永不拋錯。
 */

/** Steam 商店頁 URL 模板。 */
const STORE_BASE = "https://store.steampowered.com/app/";

/**
 * 取得桌面橋接層（若存在）。
 * @returns {any|null}
 */
function getDesktopBridge() {
    try {
        const bridge = window.mumuDesktop;
        return bridge && typeof bridge === "object" ? bridge : null;
    } catch {
        return null;
    }
}

/**
 * 建立 Steam 橋接層。
 * @returns {any}
 */
export function createSteamBridge() {
    /** @type {boolean|null} */
    let cachedAvailable = null;

    /**
     * 檢查 Steam 是否可用。
     * @returns {boolean}
     */
    function isAvailable() {
        if (cachedAvailable !== null) return cachedAvailable;
        try {
            const bridge = getDesktopBridge();
            if (!bridge) {
                cachedAvailable = false;
                return false;
            }
            if (typeof bridge.isSteamAvailable === "function") {
                cachedAvailable = bridge.isSteamAvailable() === true;
                return cachedAvailable;
            }
            cachedAvailable = bridge.isDesktop === true;
            return cachedAvailable;
        } catch {
            cachedAvailable = false;
            return false;
        }
    }

    return {
        /**
         * Steam 是否可用。
         * @returns {boolean}
         */
        isAvailable,

        /**
         * 解鎖 Steam 成就。
         * @param {string} id
         * @returns {boolean}
         */
        unlockAchievement: (id) => {
            if (typeof id !== "string" || !id) return false;
            try {
                const bridge = getDesktopBridge();
                if (!bridge || typeof bridge.unlockAchievement !== "function") return false;
                return bridge.unlockAchievement(id) === true;
            } catch {
                return false;
            }
        },

        /**
         * 設定 Rich Presence 欄位。
         * @param {string} key
         * @param {string} value
         * @returns {boolean}
         */
        setRichPresence: (key, value) => {
            if (typeof key !== "string" || !key) return false;
            try {
                const bridge = getDesktopBridge();
                if (!bridge || typeof bridge.setRichPresence !== "function") return false;
                return bridge.setRichPresence(key, String(value == null ? "" : value)) === true;
            } catch {
                return false;
            }
        },

        /**
         * 寫入 Steam Cloud。
         * @param {string} filename
         * @param {string} jsonStr
         * @returns {boolean}
         */
        saveCloud: (filename, jsonStr) => {
            if (typeof filename !== "string" || !filename) return false;
            try {
                const bridge = getDesktopBridge();
                if (!bridge || typeof bridge.saveCloud !== "function") return false;
                return bridge.saveCloud(filename, String(jsonStr == null ? "" : jsonStr)) === true;
            } catch {
                return false;
            }
        },

        /**
         * 讀取 Steam Cloud。
         * @param {string} filename
         * @returns {string|null}
         */
        loadCloud: (filename) => {
            if (typeof filename !== "string" || !filename) return null;
            try {
                const bridge = getDesktopBridge();
                if (!bridge || typeof bridge.loadCloud !== "function") return null;
                const value = bridge.loadCloud(filename);
                return typeof value === "string" ? value : null;
            } catch {
                return null;
            }
        },

        /**
         * 開啟 Steam 商店頁。
         * @param {number|string} appId
         * @returns {boolean}
         */
        openStorePage: (appId) => {
            const id = String(appId == null ? "" : appId).trim();
            if (!/^\d+$/.test(id)) return false;
            const url = STORE_BASE + id + "/";
            try {
                const bridge = getDesktopBridge();
                if (bridge && typeof bridge.openExternal === "function") {
                    return bridge.openExternal(url) === true;
                }
                if (typeof window.open === "function") {
                    window.open(url, "_blank", "noopener,noreferrer");
                    return true;
                }
            } catch {
                return false;
            }
            return false;
        }
    };
}
