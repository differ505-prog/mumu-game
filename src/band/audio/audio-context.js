/**
 * AudioContext 建立器（瀏覽器／Node 雙環境安全）。
 *
 * 瀏覽器：建立 `AudioContext`（或 `webkitAudioContext`）並在首次互動時 `resume()`。
 * Node／無 Web Audio 環境：回傳 `null`，所有音訊模組皆支援無聲降級。
 */

/**
 * 建立 AudioContext。
 * @returns {any|null}
 */
export function createAudioContext() {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!Ctor) return null;
    try {
        const ctx = new Ctor();
        const resume = () => {
            if (ctx.state === "suspended" && typeof ctx.resume === "function") {
                ctx.resume().catch(() => {
                    // 使用者尚未互動 → 忽略
                });
            }
        };
        window.addEventListener("pointerdown", resume, { once: true });
        window.addEventListener("keydown", resume, { once: true });
        return ctx;
    } catch {
        return null;
    }
}
