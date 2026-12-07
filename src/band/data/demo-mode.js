/**
 * 木木的桌角恐龍合奏團 — Steam Next Fest 免費 Demo 開關。
 *
 * 匯出契約：
 * - `IS_STEAM_DEMO`（預設 `false`，可透過 `?demo=1` 或環境開關切換）。
 * - `DEMO_ALLOWED_THEMES`（`["snow-night"]`）。
 * - `DEMO_MAX_DINOS`（`10`）。
 * - `isFeatureLockedInDemo(kind, id)`。
 * - `STEAM_WISHLIST_URL`。
 *
 * 設計原則：Demo 模式下被鎖定的功能**絕不卡死或報錯**，而是導向
 * 「正式版解鎖・立即加入 Steam 願望清單」的友善引導卡。
 */

/** 願望清單網址。 */
export const STEAM_WISHLIST_URL = "https://store.steampowered.com/app/000000/mumus_star_song_band/";

/** Demo 模式允許的生態主題。 */
export const DEMO_ALLOWED_THEMES = Object.freeze(["snow-night"]);

/** Demo 模式最多可上場的恐龍數。 */
export const DEMO_MAX_DINOS = 10;

/**
 * 判斷是否處於 Demo 模式。
 * @returns {boolean}
 */
function detectDemo() {
    try {
        if (typeof window !== "undefined" && window.location) {
            const params = new URLSearchParams(window.location.search || "");
            if (params.get("demo") === "1") return true;
        }
    } catch {
        // 無 window 環境（Node 測試）→ 繼續檢查環境變數
    }
    try {
        if (typeof process !== "undefined" && process.env && process.env.MUMU_DEMO === "1") return true;
    } catch {
        // 無 process 環境
    }
    return false;
}

/** 目前是否為 Demo 模式。 */
export const IS_STEAM_DEMO = detectDemo();

/**
 * 判斷某功能在 Demo 模式下是否被鎖住。
 *
 * @param {"theme" | "weather" | "prop" | "dino"} kind
 * @param {string} id
 * @returns {boolean} `true` 代表被鎖住（需引導至願望清單）
 */
export function isFeatureLockedInDemo(kind, id) {
    if (!IS_STEAM_DEMO) return false;
    if (typeof id !== "string" || !id) return false;

    switch (kind) {
        case "theme":
            return !DEMO_ALLOWED_THEMES.includes(id);
        case "weather":
            // Demo 僅開放「飄雪」，其餘天氣為正式版內容。
            return id !== "snow";
        case "prop":
            // Demo 僅開放「營火」。
            return id !== "campfire";
        case "dino":
            return false;
        default:
            return false;
    }
}

/**
 * 取得 Demo 模式下的恐龍使用上限描述（供 UI 顯示）。
 * @returns {{ maxDinos: number, locked: boolean }}
 */
export function getDemoLimits() {
    return { maxDinos: DEMO_MAX_DINOS, locked: IS_STEAM_DEMO };
}
