/**
 * 木木的桌角恐龍合奏團 — Steamworks 適配層（主行程端）。
 *
 * 職責：
 * - 嘗試動態載入可選依賴 `steamworks.js`（App ID 取自 `process.env.STEAM_APP_ID`，預設 480）。
 * - 未安裝 steamworks 或 Steam 客戶端未啟動時，**完全靜默降級**為 `{ available: false }`，
 *   絕不阻塞開機、絕不拋錯。
 *
 * 匯出：`createSteamAdapter()` → `{ available, unlockAchievement, setRichPresence, saveCloud, loadCloud }`
 */

/** 預設 Steam App ID（測試用 480 = Spacewar）。 */
const DEFAULT_APP_ID = 480;

/**
 * 取得目前 App ID。
 * @returns {number}
 */
function resolveAppId() {
    try {
        const raw = process.env.STEAM_APP_ID;
        const id = Number(raw);
        return Number.isFinite(id) && id > 0 ? id : DEFAULT_APP_ID;
    } catch {
        return DEFAULT_APP_ID;
    }
}

/**
 * 建立 Steam 適配層。
 * @returns {{ available: boolean, unlockAchievement: (id: string) => boolean, setRichPresence: (key: string, value: string) => boolean, saveCloud: (filename: string, payload: string) => boolean, loadCloud: (filename: string) => string|null }}
 */
function createSteamAdapter() {
    const appId = resolveAppId();
    /** @type {any|null} */
    let steam = null;

    try {
        // steamworks 為可選依賴，未安裝時 require 會丟出 → 由 catch 接手降級
        const Steam = require("steamworks.js");
        steam = Steam.Steam ? new Steam.Steam(appId) : null;
    } catch {
        steam = null;
    }

    if (!steam) {
        return {
            available: false,
            unlockAchievement: () => false,
            setRichPresence: () => false,
            saveCloud: () => false,
            loadCloud: () => null
        };
    }

    /** 確認 Steam 客戶端已就緒。 */
    function isReady() {
        try {
            return Boolean(steam && steam.isSteamRunning && steam.isSteamRunning());
        } catch {
            return false;
        }
    }

    return {
        available: isReady(),

        /**
         * 解鎖成就。
         * @param {string} id
         * @returns {boolean}
         */
        unlockAchievement: (id) => {
            try {
                if (!isReady() || typeof id !== "string" || !id) return false;
                return Boolean(steam.activateAchievement(id));
            } catch {
                return false;
            }
        },

        /**
         * 設定 Rich Presence。
         * @param {string} key
         * @param {string} value
         * @returns {boolean}
         */
        setRichPresence: (key, value) => {
            try {
                if (!isReady() || typeof key !== "string" || !key) return false;
                return Boolean(steam.setRichPresence(key, value));
            } catch {
                return false;
            }
        },

        /**
         * 寫入 Steam Cloud。
         * @param {string} filename
         * @param {string} payload
         * @returns {boolean}
         */
        saveCloud: (filename, payload) => {
            try {
                if (!isReady() || typeof filename !== "string" || !filename) return false;
                return Boolean(steam.fileWrite(filename, payload));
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
            try {
                if (!isReady() || typeof filename !== "string" || !filename) return null;
                const result = steam.fileRead(filename);
                return typeof result === "string" ? result : null;
            } catch {
                return null;
            }
        }
    };
}

module.exports = { createSteamAdapter, resolveAppId };
