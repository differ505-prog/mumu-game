/**
 * 魔法慶祝演出（T5）—— `canvas-confetti` 安全封裝。
 *
 * 目標：
 * - 單題答對 → 輕量暖金／薄荷／珊瑚色**星芒**彩帶，
 *   並從點選按鈕位置向主角畫出一道短暫的**發光流星軌跡（magic trail）**。
 * - 過關 → 雙側柔和慶祝彩帶噴泉。
 *
 * 韌性規範：
 * - **零拋錯**：JSDOM 或無真實 canvas 環境（`getContext("2d")` 回傳 null、
 *   `createElement("canvas")` 不可用）時**靜默降級**，不得中斷遊戲流程。
 * - **雙源 reduced-motion**：系統 `prefers-reduced-motion: reduce`
 *   或應用內開關 `document.documentElement.dataset.reducedMotion === "on"`
 *   → 完全停用彩帶與軌跡。
 * - 匯入 `src/vendor/confetti.mjs` 為**靜態 import**（本地檔案，零 CDN）；
 *   但實際呼叫一律包在 try/catch 內，確保任何環境都不會炸掉回合。
 */

import confetti from "../../vendor/confetti.mjs";

/**
 * 判斷使用者是否要求減少動態效果（雙源）。
 * @returns {boolean}
 */
export function prefersReducedMotion() {
    if (typeof window === "undefined") return true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
    const root = document?.documentElement;
    return root?.dataset?.reducedMotion === "on";
}

/**
 * 判斷目前環境是否可用 canvas 2D（真實瀏覽器可用；JSDOM 通常不可用）。
 * @returns {boolean}
 */
function canRenderCanvas() {
    if (typeof document === "undefined") return false;
    try {
        const canvas = document.createElement("canvas");
        if (!canvas || typeof canvas.getContext !== "function") return false;
        return Boolean(canvas.getContext("2d"));
    } catch {
        return false;
    }
}

/**
 * 彩帶顏色盤（繪本暖色調：暖金／薄荷／珊瑚／蜜桃／奶油）。
 * @type {string[]}
 */
const WARM_PALETTE = ["#f1c40f", "#f6c445", "#2ecc71", "#58d68d", "#ff8a65", "#ff7043", "#ffd966"];

/**
 * 星芒形狀（canvas-confetti 內建 `star` shape）。
 * @type {string[]}
 */
const STAR_SHAPES = ["star", "circle"];

/**
 * 安全呼叫 confetti（任何例外都吞掉，不得影響遊戲流程）。
 * @param {Record<string, unknown>} options
 * @returns {void}
 */
function safeConfetti(options) {
    try {
        if (typeof confetti !== "function") return;
        /** @type {any} */ (confetti)(options);
    } catch {
        // 靜默降級：無 canvas 環境或 API 變更時直接略過彩帶
    }
}

/**
 * 單題答對的輕量慶祝彩帶（星芒）。
 *
 * @param {{ origin?: { x: number, y: number } }} [opts]
 * @returns {boolean} 是否真的觸發了彩帶（false 表示已降級）
 */
export function celebrateAnswer(opts = {}) {
    if (prefersReducedMotion()) return false;
    if (!canRenderCanvas()) return false;

    const origin = opts.origin || { x: 0.5, y: 0.72 };
    safeConfetti({
        particleCount: 26,
        spread: 62,
        startVelocity: 32,
        decay: 0.9,
        gravity: 0.9,
        ticks: 110,
        scalar: 0.9,
        origin,
        colors: WARM_PALETTE,
        shapes: STAR_SHAPES,
        disableForReducedMotion: true,
        zIndex: 120
    });
    return true;
}

/**
 * 過關的雙側柔和慶祝彩帶噴泉。
 *
 * @returns {boolean} 是否真的觸發了彩帶
 */
export function celebrateLevel() {
    if (prefersReducedMotion()) return false;
    if (!canRenderCanvas()) return false;

    const common = {
        particleCount: 46,
        spread: 58,
        startVelocity: 38,
        decay: 0.92,
        gravity: 0.85,
        ticks: 150,
        scalar: 1,
        colors: WARM_PALETTE,
        shapes: STAR_SHAPES,
        disableForReducedMotion: true,
        zIndex: 120
    };

    // 左側噴泉
    safeConfetti({ ...common, origin: { x: 0.14, y: 0.78 }, angle: 62 });
    // 右側噴泉
    safeConfetti({ ...common, origin: { x: 0.86, y: 0.78 }, angle: 118 });
    // 中央星芒雨
    safeConfetti({
        ...common,
        particleCount: 30,
        origin: { x: 0.5, y: 0.42 },
        angle: 90,
        spread: 78
    });
    return true;
}

/**
 * 從起點向終點畫出一道短暫的**發光流星軌跡（magic trail）**。
 *
 * 採用 DOM 層級的絕對定位光帶（比 canvas 更容易對齊任意兩點），
 * 以 CSS 動畫淡出；完成後自動移除節點（不洩漏 DOM）。
 *
 * @param {{ from: { x: number, y: number }, to: { x: number, y: number }, color?: string }} opts
 *   from／to 為**視窗座標**（px）。
 * @returns {boolean} 是否真的畫出了軌跡
 */
export function magicTrail(opts) {
    if (prefersReducedMotion()) return false;
    if (typeof document === "undefined" || !document.body) return false;

    const { from, to } = opts;
    if (!from || !to) return false;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (!Number.isFinite(length) || length < 8) return false;

    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const layer = document.createElement("div");
    layer.className = "magic-trail";
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--trail-x", `${from.x}px`);
    layer.style.setProperty("--trail-y", `${from.y}px`);
    layer.style.setProperty("--trail-len", `${length}px`);
    layer.style.setProperty("--trail-angle", `${angle}deg`);
    layer.style.setProperty("--trail-color", opts.color || "241, 196, 15");

    document.body.appendChild(layer);

    // 動畫結束後清理（不依賴 animationend，動畫被停用時仍會清理）
    window.setTimeout(() => {
        layer.remove();
    }, 760);
    return true;
}

/**
 * 依「被點選的按鈕」與「主角容器」計算兩者的視窗中心座標。
 *
 * @param {HTMLElement|null} btn 被點選的答案鈕
 * @param {HTMLElement|null} target 目標（通常是 #santa-container）
 * @returns {{ from: { x: number, y: number }, to: { x: number, y: number } }|null}
 */
export function trailEndpoints(btn, target) {
    if (!btn || !target || typeof btn.getBoundingClientRect !== "function") return null;
    const a = btn.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    if (!a || !b || (!a.width && !a.height)) return null;
    return {
        from: { x: a.left + a.width / 2, y: a.top + a.height / 2 },
        to: { x: b.left + b.width / 2, y: b.top + b.height * 0.45 }
    };
}
