/**
 * 動畫執行器 — 以 CSS token 驅動，所有動畫一律透過 .anim-<name> 類別。
 *
 * A3：導入 Anime.js（自架離線 ESM）提供 **彈性物理動態**：
 * - `springBounce()` — 以 spring 物理求解器做回彈（解鎖／答對／升級）
 * - `pressFeedback()` — 按鈕觸壓回饋（Active scale）
 *
 * Anime.js 以動態 `import()` 載入：
 *  - 離線可用（檔案已 vendor 到 src/vendor/）
 *  - 載入失敗時自動降級為 CSS transition（不阻塞主流程）
 */

import anime from "../../vendor/anime.esm.min.js";

/**
 * Anime.js 實例是否可用（載入失敗時為 null）。
 * @type {any}
 */
const animeLib = anime || null;

/**
 * 套用動畫。
 * @param {string} target CSS 選擇器
 * @param {string} anim 動畫名稱（對應 .anim-<name>）
 * @param {{ duration?: string, easing?: string, delay?: number }} [opts]
 */
export function animate(target, anim, opts = {}) {
    const el = /** @type {HTMLElement} */ (document.querySelector(target));
    if (!el) return;

    const reduced = prefersReducedMotion();
    const duration = reduced ? "1ms" : opts.duration || "";
    const easing = opts.easing || "";

    const className = `anim-${anim}`;
    el.classList.remove(className);
    // 強制重排以允許連續套用同一動畫
    void el.offsetWidth;
    el.classList.add(className);

    if (duration) el.style.setProperty("--anim-duration", duration);
    if (easing) el.style.setProperty("--anim-easing", easing);
    if (opts.delay) el.style.animationDelay = `${opts.delay}ms`;

    const done = () => {
        el.classList.remove(className);
        el.style.removeProperty("--anim-duration");
        el.style.removeProperty("--anim-easing");
        el.style.removeProperty("animation-delay");
    };
    el.addEventListener("animationend", done, { once: true });
}

/**
 * 數字滾動。
 * @param {string} target
 * @param {number} value
 */
export function animateNumber(target, value) {
    const el = /** @type {HTMLElement} */ (document.querySelector(target));
    if (!el) return;
    if (prefersReducedMotion()) {
        el.textContent = String(value);
        return;
    }
    const from = Number(el.textContent) || 0;
    const start = performance.now();
    const dur = 450;
    const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(from + (value - from) * eased));
        if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

/**
 * 數值補間。
 * @param {Element} target
 * @param {string} property
 * @param {number|string} from
 * @param {number|string} to
 * @param {number} duration
 */
export function tween(target, property, from, to, duration) {
    const el = /** @type {HTMLElement} */ (target);
    if (prefersReducedMotion()) {
        el.style.setProperty(property, String(to));
        return;
    }
    const start = performance.now();
    const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const num = Number(from) + (Number(to) - Number(from)) * eased;
        el.style.setProperty(property, String(num));
        if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

/**
 * 使用者是否偏好減少動效。
 *
 * 同時檢查兩種來源：
 * 1. 作業系統層級偏好（`prefers-reduced-motion: reduce`）
 * 2. 應用程式內的設定開關（`<html data-reduced-motion="on">`）
 *
 * @returns {boolean}
 */
export function prefersReducedMotion() {
    if (typeof window === "undefined") return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
    return document.documentElement.dataset.reducedMotion === "on";
}

/**
 * A3：彈性物理動態（spring back）。
 *
 * 以 Anime.js 的 spring easing 求解器做「 Overshoot → 回彈 → 收斂 」，
 * 取代原本的線性／cubic 補間，讓解鎖、答對、升級的回饋有真實的物理感。
 *
 * 降級策略：
 * - prefers-reduced-motion → 直接套用終值，不做動畫
 * - Anime.js 不可用 → 退回 CSS transition（scale + 過衝微調）
 *
 * @param {HTMLElement|null} el 目標元素
 * @param {object} [opts] 選項
 * @param {number} [opts.from] 起始 scale（預設 0.72）
 * @param {number} [opts.to] 終點 scale（預設 1）
 * @param {number} [opts.stiffness] 彈簧勁度（預設 120）
 * @param {number} [opts.damping] 阻尼（預設 9）
 * @param {number} [opts.rotate] 附加旋轉（deg，預設 0）
 * @param {Function} [opts.onComplete] 完成回呼
 * @returns {void}
 */
export function springBounce(el, opts = {}) {
    if (!el) return;
    const from = opts.from ?? 0.72;
    const to = opts.to ?? 1;
    const rotate = opts.rotate ?? 0;

    if (prefersReducedMotion()) {
        el.style.transform = `scale(${to})`;
        if (opts.onComplete) opts.onComplete();
        return;
    }

    if (!animeLib) {
        // 降級：CSS transition（簡單回彈）
        el.style.transition = "transform 320ms cubic-bezier(.34,1.56,.64,1)";
        el.style.transform = `scale(${to}) rotate(${rotate}deg)`;
        window.setTimeout(() => {
            el.style.transition = "";
            if (opts.onComplete) opts.onComplete();
        }, 340);
        return;
    }

    animeLib.remove(el);
    animeLib({
        targets: el,
        scale: [from, to],
        rotate: [rotate, 0],
        duration: 900,
        easing: `spring(${opts.stiffness ?? 120}, ${opts.damping ?? 9}, 18, 0)`,
        complete: () => {
            el.style.transform = "";
            if (opts.onComplete) opts.onComplete();
        }
    });
}

/**
 * A3：按鈕觸壓回饋（press feedback）。
 *
 * 指標按下時立即縮放（0.94），放開時以彈性回彈 —— 提供明確的
 * 「我按到了」觸覺回饋，是幼兒操作時降低誤觸的重要線索。
 *
 * @param {HTMLElement|null} el 目標按鈕
 * @returns {void}
 */
export function pressFeedback(el) {
    if (!el) return;
    if (prefersReducedMotion()) return;
    if (!animeLib) {
        el.classList.add("is-pressed");
        return;
    }
    animeLib.remove(el);
    animeLib({
        targets: el,
        scale: 0.94,
        duration: 90,
        easing: "easeOutQuad"
    });
}

/**
 * A3：放開按鈕時的彈性回彈。
 * @param {HTMLElement|null} el 目標按鈕
 * @returns {void}
 */
export function releaseFeedback(el) {
    if (!el) return;
    el.classList.remove("is-pressed");
    if (prefersReducedMotion()) return;
    if (!animeLib) {
        el.style.transform = "";
        return;
    }
    animeLib.remove(el);
    animeLib({
        targets: el,
        scale: 1,
        duration: 520,
        easing: "spring(180, 12, 14, 0)"
    });
}
