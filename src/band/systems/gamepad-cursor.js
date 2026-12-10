/**
 * `gamepad-cursor` —— Steam Deck／手把星星游標。
 *
 * 匯出契約：`createGamepadCursor(options)` → `{ start(), stop(), isConnected(), destroy() }`
 *
 * - 輪詢 `navigator.getGamepads()`（無手把時整輪零開銷，不建立任何 DOM）。
 * - 左搖桿／十字鍵移動螢幕上大顆暖金發光星星游標。
 * - `A` 鍵模擬點擊（對游標下的元素派發 pointerdown/pointerup/click）。
 * - `X` 鍵隨機合奏、`Y` 鍵召喚流星雨（由 `options` 回呼轉接 app 行為）。
 */

/** 游標移動速度（px／frame，60fps 基準）。 */
const SPEED = 7;
/** 搖桿死區。 */
const DEAD_ZONE = 0.25;
/** 星星游標 SVG。 */
const CURSOR_SVG =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M24 4l6 13.8 15 1.9-11 10.2 2.9 14.8L24 37.6 11.1 44.7 14 29.9 3 19.7l15-1.9z" ' +
    'fill="#ffd166" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/></svg>';

/**
 * 建立手把游標控制器。
 *
 * @param {{ onA?: () => void, onX?: () => void, onY?: () => void }} [options]
 * @returns {any}
 */
export function createGamepadCursor(options) {
    const opts = options || {};
    let running = false;
    let destroyed = false;
    let connected = false;
    let rafId = 0;
    let x = 0;
    let y = 0;
    let prevA = false;
    let prevX = false;
    let prevY = false;
    /** @type {HTMLElement|null} */
    let cursorEl = null;

    /**
     * 取得第一支已連線手把。
     * @returns {any|null}
     */
    function firstPad() {
        if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
        try {
            const pads = navigator.getGamepads();
            for (const pad of pads) {
                if (pad && pad.connected) return pad;
            }
        } catch {
            // 某些環境禁止讀取手把
        }
        return null;
    }

    /**
     * 確保星星游標 DOM 存在。
     * @returns {void}
     */
    function ensureCursor() {
        if (cursorEl || typeof document === "undefined") return;
        cursorEl = document.createElement("div");
        cursorEl.className = "gamepad-cursor";
        cursorEl.setAttribute("aria-hidden", "true");
        cursorEl.innerHTML = CURSOR_SVG;
        cursorEl.style.opacity = "0";
        document.body.append(cursorEl);
        x = window.innerWidth / 2;
        y = window.innerHeight / 2;
    }

    /**
     * 將游標移到目前座標。
     * @returns {void}
     */
    function placeCursor() {
        if (!cursorEl) return;
        const maxX = window.innerWidth;
        const maxY = window.innerHeight;
        x = Math.min(maxX, Math.max(0, x));
        y = Math.min(maxY, Math.max(0, y));
        cursorEl.style.transform = "translate(" + Math.round(x) + "px, " + Math.round(y) + "px) translate(-50%, -50%)";
    }

    /**
     * 在游標座標模擬一次點擊。
     * @returns {void}
     */
    function clickAtCursor() {
        if (typeof document === "undefined") return;
        const target = /** @type {HTMLElement|null} */ (document.elementFromPoint(x, y));
        if (!target) return;
        const init = { bubbles: true, cancelable: true, clientX: x, clientY: y };
        try {
            target.dispatchEvent(new MouseEvent("pointerdown", init));
            target.dispatchEvent(new MouseEvent("pointerup", init));
            target.dispatchEvent(new MouseEvent("click", init));
        } catch {
            // 忽略不支援的環境
        }
    }

    /**
     * 按鈕是否按住（相容 pressed 與 value 兩種 API）。
     * @param {any} pad
     * @param {number} index
     * @returns {boolean}
     */
    function pressed(pad, index) {
        const button = pad && pad.buttons ? pad.buttons[index] : null;
        if (!button) return false;
        return button.pressed === true || Number(button.value) > 0.5;
    }

    /**
     * 每幀輪詢。
     * @returns {void}
     */
    function frame() {
        if (!running || destroyed) return;
        const pad = firstPad();
        const nowConnected = Boolean(pad);
        if (nowConnected !== connected) {
            connected = nowConnected;
            if (connected) {
                ensureCursor();
                if (cursorEl) cursorEl.style.opacity = "1";
            } else if (cursorEl) {
                cursorEl.style.opacity = "0";
            }
        }

        if (pad) {
            const axes = pad.axes || [];
            const ax = Number(axes[0]) || 0;
            const ay = Number(axes[1]) || 0;
            if (Math.abs(ax) > DEAD_ZONE) x += ax * SPEED;
            if (Math.abs(ay) > DEAD_ZONE) y += ay * SPEED;
            if (pressed(pad, 12)) x -= SPEED;
            if (pressed(pad, 13)) y += SPEED;
            if (pressed(pad, 14)) x += SPEED;
            if (pressed(pad, 15)) y -= SPEED;
            placeCursor();

            const a = pressed(pad, 0);
            if (a && !prevA) {
                clickAtCursor();
                if (typeof opts.onA === "function") opts.onA();
            }
            prevA = a;

            const xBtn = pressed(pad, 2);
            if (xBtn && !prevX && typeof opts.onX === "function") opts.onX();
            prevX = xBtn;

            const yBtn = pressed(pad, 3);
            if (yBtn && !prevY && typeof opts.onY === "function") opts.onY();
            prevY = yBtn;
        }

        rafId = requestAnimationFrame(frame);
    }

    return {
        /**
         * 開始輪詢。
         * @returns {void}
         */
        start: () => {
            if (running || destroyed) return;
            running = true;
            rafId = requestAnimationFrame(frame);
        },
        /**
         * 停止輪詢。
         * @returns {void}
         */
        stop: () => {
            running = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
        },
        /**
         * 目前是否有手把連線。
         * @returns {boolean}
         */
        isConnected: () => Boolean(firstPad()),
        /**
         * 釋放資源。
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            running = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
            if (cursorEl && cursorEl.parentNode) cursorEl.parentNode.removeChild(cursorEl);
            cursorEl = null;
        }
    };
}
