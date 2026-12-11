/**
 * 木木恐龍玩具音樂屋 — 兒童向存檔管理器。
 *
 * - `loadSave` 對壞損 JSON / 缺欄位一律安全合併預設值，**絕不拋錯**。
 */

import { BPM_DEFAULT, STAGE_SLOTS, THEMES, WEATHERS, PROPS, clampBpm } from "../data/config.js";
import { DINOS, getDefaultUnlockedIds } from "../data/dinos.js";
import { HATS } from "../data/hats.js";

/** 存檔鍵名（localStorage）。 */
export const STORAGE_KEY = "mumu_band_save_v1";

/** 生態 id 白名單。 */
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
        introSeen: false,
        candiesFed: 0,
        milestonesSeen: [],
        unlockedThemes: ["snow-night"],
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
        introSeen: raw.introSeen === true,
        candiesFed: clampInt(raw.candiesFed, 0, 999999, base.candiesFed),
        milestonesSeen: [6, 12, 18, 24].filter((n) => Array.isArray(raw.milestonesSeen) && raw.milestonesSeen.includes(n)),
        unlockedThemes: (() => {
            const valid = Array.isArray(raw.unlockedThemes) ? raw.unlockedThemes.filter((x) => VALID_THEMES.includes(x)) : [];
            return VALID_THEMES.filter((x) => x === "snow-night" || valid.includes(x));
        })(),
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
