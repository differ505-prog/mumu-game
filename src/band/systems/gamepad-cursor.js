/**
 * `gamepad-cursor` —— Steam Deck／手把星星游標。
 *
 * 匯出契約：`createGamepadCursor(options)` → `{ start(), stop(), isConnected(), destroy() }`
 *
 * - 輪詢 `navigator.getGamepads()`（無手把時整輪零開銷，不建立任何 DOM）。
 * - 左搖桿／十字鍵移動螢幕上大顆暖金發光星星游標。
 * - `A` 鍵完整拖曳閉環：按下派發 `pointerdown`、按住並移動游標時連派 `pointermove`、
 *   放開派發 `pointerup`（可抓起恐龍／營火／軟糖並拖放）。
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
    /** A 鍵拖曳中：抓取的目標元素與最後派發座標。 */
    /** @type {HTMLElement|null} */
    let dragTarget = null;
    let dragLastX = 0;
    let dragLastY = 0;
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
     * 派發指標事件到指定元素。
     * @param {HTMLElement|null} target
     * @param {string} type
     * @returns {void}
     */
    function firePointer(target, type) {
        if (!target || typeof document === "undefined") return;
        const buttons = type === "pointerup" || type === "click" ? 0 : 1;
        const opts = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons };
        try {
            const Ctor = type.startsWith("pointer") && typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
            target.dispatchEvent(new Ctor(type, opts));
        } catch {
            try { target.dispatchEvent(new MouseEvent(type, opts)); } catch { /* 忽略 */ }
        }
    }

    /**
     * A 鍵按下：抓起游標下元素並開始拖曳。
     * @returns {void}
     */
    function beginDrag() {
        if (typeof document === "undefined") return;
        dragTarget = /** @type {HTMLElement|null} */ (document.elementFromPoint(x, y));
        dragLastX = x;
        dragLastY = y;
        firePointer(dragTarget, "pointerdown");
    }

    /**
     * 拖曳中：游標移動時連續派發 pointermove。
     * @returns {void}
     */
    function moveDrag() {
        if (!dragTarget) return;
        if (Math.abs(x - dragLastX) < 1 && Math.abs(y - dragLastY) < 1) return;
        dragLastX = x;
        dragLastY = y;
        firePointer(dragTarget, "pointermove");
    }

    /**
     * A 鍵放開：結束拖曳並派發 pointerup／click。
     * @returns {void}
     */
    function endDrag() {
        if (!dragTarget) return;
        firePointer(dragTarget, "pointerup");
        firePointer(dragTarget, "click");
        dragTarget = null;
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
                beginDrag();
                if (typeof opts.onA === "function") opts.onA();
            } else if (a && prevA) {
                moveDrag();
            } else if (!a && prevA) {
                endDrag();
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
