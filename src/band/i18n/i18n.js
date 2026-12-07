/**
 * 木木的桌角恐龍合奏團 — 4 語系在地化引擎。
 *
 * 支援繁中（zh-TW）、簡中（zh-CN）、英文（en）、日文（ja）。
 * 查找順序：目前語系 → 英文 → 繁中 → Key 本身（絕不回傳 undefined）。
 */

import zhTW from "./locales/zh-TW.js";
import zhCN from "./locales/zh-CN.js";
import en from "./locales/en.js";
import ja from "./locales/ja.js";

/**
 * 支援的語系清單。
 * @type {readonly string[]}
 */
export const SUPPORTED_LOCALES = Object.freeze(["zh-TW", "zh-CN", "en", "ja"]);

/** 語系字典。 */
const DICTIONARIES = {
    "zh-TW": zhTW,
    "zh-CN": zhCN,
    en,
    ja
};

/** 目前語系。 */
let currentLocale = "zh-TW";

/** 已註冊的語系變更監聽器。 */
const listeners = new Set();

/**
 * 判斷是否為支援的語系。
 * @param {unknown} locale
 * @returns {boolean}
 */
function isSupported(locale) {
    return typeof locale === "string" && SUPPORTED_LOCALES.includes(locale);
}

/**
 * 偵測瀏覽器語言偏好。
 * @returns {string}
 */
function detectLocale() {
    if (typeof navigator === "undefined") return "zh-TW";
    const nav = /** @type {any} */ (navigator);
    const raw = Array.isArray(nav.languages) && nav.languages.length ? nav.languages[0] : nav.language;
    const lang = String(raw || "zh-TW");
    if (lang.toLowerCase().startsWith("zh")) {
        return /hant|tw|hk|mo/i.test(lang) ? "zh-TW" : "zh-CN";
    }
    if (lang.toLowerCase().startsWith("ja")) return "ja";
    if (lang.toLowerCase().startsWith("en")) return "en";
    return "zh-TW";
}

/**
 * 初始化語系。
 *
 * @param {string} [preferredLocale] 建議語系；無效時自動偵測
 * @returns {string} 實際生效的語系
 */
export function initI18n(preferredLocale) {
    currentLocale = isSupported(preferredLocale) ? /** @type {string} */ (preferredLocale) : detectLocale();
    return currentLocale;
}

/**
 * 切換語系並通知監聽器。
 * @param {string} locale
 * @returns {boolean} 是否成功切換
 */
export function setLocale(locale) {
    if (!isSupported(locale)) return false;
    if (locale === currentLocale) return true;
    currentLocale = locale;
    for (const cb of listeners) {
        try {
            cb(locale);
        } catch {
            // 單一監聽器例外不得影響其他監聽器
        }
    }
    return true;
}

/**
 * 取得目前語系。
 * @returns {string}
 */
export function getLocale() {
    return currentLocale;
}

/**
 * 註冊語系變更監聽器。
 * @param {(locale: string) => void} cb
 * @returns {() => void} 取消訂閱函式
 */
export function onLocaleChange(cb) {
    listeners.add(cb);
    return () => {
        listeners.delete(cb);
    };
}

/**
 * 翻譯字串並替換 `{placeholder}` 佔位符。
 *
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function t(key, vars) {
    const dict = /** @type {any} */ (DICTIONARIES);
    let value = dict[currentLocale] ? dict[currentLocale][key] : undefined;
    if (typeof value !== "string") {
        value = dict.en ? dict.en[key] : undefined;
    }
    if (typeof value !== "string") {
        value = dict["zh-TW"] ? dict["zh-TW"][key] : undefined;
    }
    if (typeof value !== "string") {
        return key;
    }
    if (!vars) return value;
    return value.replace(/\{(\w+)\}/g, (match, name) => {
        const replacement = vars[name];
        return typeof replacement === "string" || typeof replacement === "number" ? String(replacement) : match;
    });
}
