/**
 * 木木的桌角恐龍合奏團 — 存檔管理器與合奏分享碼編解碼器。
 *
 * - `loadSave` 對壞損 JSON / 缺欄位一律安全合併預設值，**絕不拋錯**。
 * - `encodeBandCode` / `decodeBandCode` 採嚴格格式驗證，無效回傳 `null`。
 */

import { BPM_DEFAULT, STAGE_SLOTS, THEMES, WEATHERS, PROPS, clampBpm } from "../data/config.js";
import { DINOS, getDefaultUnlockedIds } from "../data/dinos.js";
import { HATS } from "../data/hats.js";

/** 存檔鍵名（localStorage）。 */
export const STORAGE_KEY = "mumu_band_save_v1";

/** 分享碼前綴。 */
const CODE_PREFIX = "MUMU1-";

/** 分享碼允許的生態 id。 */
const VALID_THEMES = Object.keys(THEMES);
/** 分享碼允許的天氣 id。 */
const VALID_WEATHERS = Object.keys(WEATHERS);
/** 分享碼允許的道具 id。 */
const VALID_PROPS = Object.keys(PROPS);
/** 全部合法恐龍 id 集合。 */
const VALID_DINO_IDS = new Set(DINOS.map((d) => d.id));
/** 全部合法帽子 id 集合。 */
const VALID_HAT_IDS = new Set(HATS.map((h) => h.id));

/**
 * 建立預設存檔物件。
 * @returns {any}
 */
export function createDefaultSave() {
    return {
        version: 1,
        locale: "zh-TW",
        theme: "snow-night",
        weather: "snow",
        prop: "campfire",
        bpm: BPM_DEFAULT,
        slots: new Array(STAGE_SLOTS).fill(null),
        unlockedDinos: getDefaultUnlockedIds(),
        stardust: 0,
        focusMinutes: 0,
        pomodorosDone: 0,
        starCatchBestCombo: 0,
        achievements: [],
        volumes: { master: 0.8, music: 0.85, fire: 0.5, snow: 0.4, rain: 0.35 },
        barMode: false,
        dinoHats: {}
    };
}

/**
 * 安全取得 localStorage（隱私模式或禁用環境下回退 null）。
 * @returns {Storage|null}
 */
function getLocalStorage() {
    try {
        if (typeof localStorage === "undefined") return null;
        return localStorage;
    } catch {
        return null;
    }
}

/**
 * 夾在合法值內的整數。
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * 合併並修補任意存檔物件，確保欄位型別與值域皆合法。
 * @param {any} raw
 * @returns {any}
 */
function sanitizeSave(raw) {
    const base = createDefaultSave();
    if (!raw || typeof raw !== "object") return base;

    const theme = VALID_THEMES.includes(raw.theme) ? raw.theme : base.theme;
    const weather = VALID_WEATHERS.includes(raw.weather) ? raw.weather : base.weather;
    const prop = VALID_PROPS.includes(raw.prop) ? raw.prop : base.prop;

    const slots = new Array(STAGE_SLOTS).fill(null);
    if (Array.isArray(raw.slots)) {
        for (let i = 0; i < STAGE_SLOTS; i++) {
            const id = raw.slots[i];
            slots[i] = typeof id === "string" && VALID_DINO_IDS.has(id) ? id : null;
        }
    }

    const unlocked = new Set(getDefaultUnlockedIds());
    if (Array.isArray(raw.unlockedDinos)) {
        for (const id of raw.unlockedDinos) {
            if (typeof id === "string" && VALID_DINO_IDS.has(id)) unlocked.add(id);
        }
    }

    const achievements = [];
    if (Array.isArray(raw.achievements)) {
        for (const a of raw.achievements) {
            if (typeof a === "string" && a && !achievements.includes(a)) achievements.push(a);
        }
    }

    const rv = raw.volumes && typeof raw.volumes === "object" ? raw.volumes : {};
    const vol = (v, fallback) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(1, Math.max(0, n));
    };

    // 變裝帽：只保留合法恐龍 id 與合法帽子 id 的配對
    /** @type {Record<string, string>} */
    const dinoHats = {};
    if (raw.dinoHats && typeof raw.dinoHats === "object" && !Array.isArray(raw.dinoHats)) {
        for (const [dinoId, hatId] of Object.entries(raw.dinoHats)) {
            if (VALID_DINO_IDS.has(dinoId) && typeof hatId === "string" && VALID_HAT_IDS.has(hatId)) {
                dinoHats[dinoId] = hatId;
            }
        }
    }

    return {
        version: 1,
        locale: typeof raw.locale === "string" ? raw.locale : base.locale,
        theme,
        weather,
        prop,
        bpm: clampBpm(raw.bpm === undefined ? base.bpm : raw.bpm),
        slots,
        unlockedDinos: Array.from(unlocked),
        stardust: clampInt(raw.stardust, 0, 9999999, base.stardust),
        focusMinutes: clampInt(raw.focusMinutes, 0, 999999, base.focusMinutes),
        pomodorosDone: clampInt(raw.pomodorosDone, 0, 99999, base.pomodorosDone),
        starCatchBestCombo: clampInt(raw.starCatchBestCombo, 0, 9999, base.starCatchBestCombo),
        achievements,
        volumes: {
            master: vol(rv.master, base.volumes.master),
            music: vol(rv.music, base.volumes.music),
            fire: vol(rv.fire, base.volumes.fire),
            snow: vol(rv.snow, base.volumes.snow),
            rain: vol(rv.rain, base.volumes.rain)
        },
        barMode: raw.barMode === true,
        dinoHats
    };
}

/**
 * 載入存檔。
 * @param {Storage|null} [storage] 自訂儲存媒體（測試用）
 * @returns {any}
 */
export function loadSave(storage) {
    const store = storage === undefined ? getLocalStorage() : storage;
    const fallback = createDefaultSave();
    if (!store) return fallback;
    try {
        const text = store.getItem(STORAGE_KEY);
        if (!text) return fallback;
        return sanitizeSave(JSON.parse(text));
    } catch {
        // 壞損 JSON → 安全回退預設值（絕不拋錯）
        return fallback;
    }
}

/**
 * 寫入存檔。
 * @param {any} state
 * @param {Storage|null} [storage]
 * @returns {any} 實際寫入的（已修補的）存檔
 */
export function writeSave(state, storage) {
    const store = storage === undefined ? getLocalStorage() : storage;
    const clean = sanitizeSave(state);
    if (store) {
        try {
            store.setItem(STORAGE_KEY, JSON.stringify(clean));
        } catch {
            // 配額滿或隱私模式 → 靜默降級，不影響遊戲進行
        }
    }
    return clean;
}

/**
 * 將分享碼 payload 編碼為可攜 JSON 字串。
 * @param {{ theme: string, weather: string, prop: string, bpm: number, slots: (string|null)[] }} snapshot
 * @returns {string}
 */
export function encodeBandCode(snapshot) {
    const theme = VALID_THEMES.includes(snapshot?.theme) ? snapshot.theme : "snow-night";
    const weather = VALID_WEATHERS.includes(snapshot?.weather) ? snapshot.weather : "snow";
    const prop = VALID_PROPS.includes(snapshot?.prop) ? snapshot.prop : "campfire";
    const bpm = clampBpm(snapshot?.bpm);
    const slots = new Array(STAGE_SLOTS).fill(null);
    if (Array.isArray(snapshot?.slots)) {
        for (let i = 0; i < STAGE_SLOTS; i++) {
            const id = snapshot.slots[i];
            slots[i] = typeof id === "string" && VALID_DINO_IDS.has(id) ? id : null;
        }
    }
    const json = JSON.stringify({ t: theme, w: weather, p: prop, b: bpm, s: slots });
    // UTF-8 → base64 → URL-safe
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const b64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
    return CODE_PREFIX + b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * 解碼合奏分享碼；格式或內容非法時回傳 `null`。
 * @param {string} code
 * @returns {{ theme: string, weather: string, prop: string, bpm: number, slots: (string|null)[] }|null}
 */
export function decodeBandCode(code) {
    if (typeof code !== "string") return null;
    const trimmed = code.trim();
    if (!trimmed.startsWith(CODE_PREFIX)) return null;
    const body = trimmed.slice(CODE_PREFIX.length).replace(/-/g, "+").replace(/_/g, "/");
    if (!body || !/^[A-Za-z0-9+/=]+$/.test(body)) return null;
    try {
        const padded = body + "=".repeat((4 - (body.length % 4)) % 4);
        const binary = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("binary");
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const json = new TextDecoder().decode(bytes);
        const obj = JSON.parse(json);
        if (!obj || typeof obj !== "object") return null;
        if (!VALID_THEMES.includes(obj.t)) return null;
        if (!VALID_WEATHERS.includes(obj.w)) return null;
        if (!VALID_PROPS.includes(obj.p)) return null;
        const bpm = Number(obj.b);
        if (!Number.isFinite(bpm)) return null;
        if (!Array.isArray(obj.s) || obj.s.length !== STAGE_SLOTS) return null;
        const slots = obj.s.map((id) => (typeof id === "string" && VALID_DINO_IDS.has(id) ? id : null));
        return { theme: obj.t, weather: obj.w, prop: obj.p, bpm: clampBpm(bpm), slots };
    } catch {
        return null;
    }
}
