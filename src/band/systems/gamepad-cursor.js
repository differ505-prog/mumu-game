/**
 * `gamepad-cursor` —— Steam Deck / Xbox / Switch Pro 手把發光星星游標。
 *
 * 匯出契約：`createGamepadCursor(options)` → `{ start(), stop(), isConnected(), destroy() }`
 *
 * - 無手把連線時零視覺元素、低頻休眠（不耗電）。
 * - 左搖桿／十字鍵移動螢幕上大顆暖金發光星星游標。
 * - `A`（button 0）：模擬點擊游標下方的按鈕或舞台位置。
 * - `X`（button 2）：隨機好聽合奏。
 * - `Y`（button 3）：召喚大流星雨。
 */

/** 游標速度（px / frame）。 */
const SPEED = 11;
/** 搖桿死區。 */
const DEADZONE = 0.22;

const CURSOR_SVG =
    '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M24 4l5.8 12.2L43 18l-9.5 9.2 2.3 13.2L24 34l-11.8 6.4 2.3-13.2L5 18l13.2-1.8z" ' +
    'fill="#ffd166" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="23" r="4" fill="#fff9ed"/>' +
    "</svg>";

/**
 * 建立手把星星游標。
 *
 * @param {{ onShuffle?: () => void, onMeteor?: () => void, onActionAt?: (x: number, y: number) => void }} [options]
 * @returns {any}
 */
export function createGamepadCursor(options) {
    let running = false;
    let destroyed = false;
    let connected = false;
    /** @type {any} */
    let rafId = 0;
    let x = typeof window !== "undefined" ? Math.round(window.innerWidth / 2) : 640;
    let y = typeof window !== "undefined" ? Math.round(window.innerHeight / 2) : 360;

    /** @type {boolean[]} */
    const prevButtons = [false, false, false, false];
    /** @type {HTMLElement|null} */
    let el = null;

    /**
     * 確保游標 DOM 存在。
     * @returns {void}
     */
    function ensureEl() {
        if (el || typeof document === "undefined" || !document.body) return;
        el = document.createElement("div");
        el.className = "gamepad-cursor";
        el.innerHTML = CURSOR_SVG;
        el.hidden = true;
        document.body.append(el);
    }

    /**
     * 模擬在游標處點擊。
     * @returns {void}
     */
    function triggerClickAt() {
        if (typeof document !== "undefined" && typeof document.elementFromPoint === "function") {
            const target = /** @type {any} */ (document.elementFromPoint(x, y));
            if (target && typeof target.click === "function") {
                target.click();
            }
        }
        if (typeof options?.onActionAt === "function") {
            try {
                options.onActionAt(x, y);
            } catch {
                // 忽略
            }
        }
    }

    /**
     * 取得第一個已連線的手把。
     * @returns {any|null}
     */
    function readPad() {
        if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
        try {
            const pads = navigator.getGamepads();
            if (!pads) return null;
            for (const p of pads) {
                if (p && p.connected) return p;
            }
        } catch {
            return null;
        }
        return null;
    }

    /**
     * 單幀輪詢。
     * @returns {void}
     */
    function step() {
        if (!running || destroyed) return;
        const pad = readPad();
        connected = Boolean(pad);

        if (pad) {
            ensureEl();
            const ax = pad.axes && pad.axes.length > 0 ? pad.axes[0] : 0;
            const ay = pad.axes && pad.axes.length > 1 ? pad.axes[1] : 0;
            const dLeft = pad.buttons?.[14]?.pressed ? -1 : 0;
            const dRight = pad.buttons?.[15]?.pressed ? 1 : 0;
            const dUp = pad.buttons?.[12]?.pressed ? -1 : 0;
            const dDown = pad.buttons?.[13]?.pressed ? 1 : 0;

            const dx = Math.abs(ax) > DEADZONE ? ax : dLeft + dRight;
            const dy = Math.abs(ay) > DEADZONE ? ay : dUp + dDown;

            const maxW = typeof window !== "undefined" ? window.innerWidth : 1280;
            const maxH = typeof window !== "undefined" ? window.innerHeight : 720;
            x = Math.max(16, Math.min(maxW - 16, x + dx * SPEED));
            y = Math.max(16, Math.min(maxH - 16, y + dy * SPEED));

            if (el) {
                el.hidden = false;
                el.style.left = Math.round(x) + "px";
                el.style.top = Math.round(y) + "px";
            }

            const bA = Boolean(pad.buttons?.[0]?.pressed);
            const bX = Boolean(pad.buttons?.[2]?.pressed);
            const bY = Boolean(pad.buttons?.[3]?.pressed);

            if (bA && !prevButtons[0]) triggerClickAt();
            if (bX && !prevButtons[2] && typeof options?.onShuffle === "function") options.onShuffle();
            if (bY && !prevButtons[3] && typeof options?.onMeteor === "function") options.onMeteor();

            prevButtons[0] = bA;
            prevButtons[2] = bX;
            prevButtons[3] = bY;
        } else if (el) {
            el.hidden = true;
        }

        if (typeof requestAnimationFrame === "function") {
            rafId = requestAnimationFrame(step);
        }
    }

    /** @returns {void} */
    function start() {
        if (running || destroyed) return;
        running = true;
        if (typeof requestAnimationFrame === "function") {
            rafId = requestAnimationFrame(step);
        }
    }

    /** @returns {void} */
    function stop() {
        running = false;
        if (rafId && typeof cancelAnimationFrame === "function") {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        if (el) el.hidden = true;
    }

    return {
        start,
        stop,
        /** @returns {boolean} */
        isConnected: () => connected,
        /** @returns {void} */
        destroy: () => {
            destroyed = true;
            stop();
            if (el && el.parentNode) el.parentNode.removeChild(el);
            el = null;
        }
    };
}
