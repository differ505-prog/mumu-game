/**
 * Web Audio 精準節拍排程時鐘（Lookahead Clock）。
 *
 * 採用 Chris Wilson 的經典 lookahead 演算法：
 * `setInterval(25ms)` 掃描未來 `scheduleAheadTime`（100ms）內所有步驟，
 * 以 `audioCtx.currentTime` 為基準排程，確保每一步永不漂移。
 *
 * 若傳入 `null` 的 `audioCtx`，則退化为「無聲降級」模式（Node 測試用），
 * 以 `Date.now()` 推算時間，一樣保持穩定步進。
 */

import { BPM_DEFAULT, BPM_MIN, BPM_MAX, STEPS_PER_BAR, TOTAL_STEPS } from "../data/config.js";

/** 排程前瞻時間（秒）。 */
const SCHEDULE_AHEAD = 0.1;

/** 掃描間隔（毫秒）。 */
const TICK_MS = 25;

/**
 * 建立節拍時鐘。
 *
 * @param {any} audioCtx AudioContext（可為 null，則無聲降級）
 * @param {{ bpm?: number }} [options]
 * @returns {any}
 */
export function createBeatClock(audioCtx, options) {
    let bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, Number(options?.bpm) || BPM_DEFAULT));
    let playing = false;
    let currentStep = 0;
    let nextNoteTime = 0;
    /** @type {any} */
    let timerId = 0;
    let destroyed = false;

    /** @type {Array<(info: any) => void>} */
    const stepListeners = [];
    /** @type {Array<(info: any) => void>} */
    const barListeners = [];

    /**
     * 取得目前音訊時間。
     * @returns {number}
     */
    function now() {
        if (audioCtx && typeof audioCtx.currentTime === "number") return audioCtx.currentTime;
        return Date.now() / 1000;
    }

    /**
     * 每一步的長度（八分音符網格）。
     * @returns {number}
     */
    function stepDuration() {
        return 60 / bpm / 2;
    }

    /**
     * 推進一個步驟並通知監聽器。
     * @param {number} step
     * @param {number} time
     * @param {number} duration
     * @returns {void}
     */
    function advance(step, time, duration) {
        currentStep = step;
        const info = { step, bar: Math.floor(step / STEPS_PER_BAR), time, duration, bpm };
        for (const cb of stepListeners) {
            try {
                cb(info);
            } catch {
                // 單一監聽器例外不得中斷節拍
            }
        }
        if (step % STEPS_PER_BAR === 0) {
            for (const cb of barListeners) {
                try {
                    cb(info);
                } catch {
                    // 忽略
                }
            }
        }
    }

    /**
     * 排程迴圈。
     * @returns {void}
     */
    function scheduler() {
        if (!playing || destroyed) return;
        const dur = stepDuration();
        const horizon = now() + SCHEDULE_AHEAD;
        let guard = 0;
        while (nextNoteTime < horizon && guard < 256) {
            advance(currentStep % TOTAL_STEPS, nextNoteTime, dur);
            nextNoteTime += dur;
            currentStep = (currentStep + 1) % TOTAL_STEPS;
            guard++;
        }
    }

    /**
     * 啟動時鐘。
     * @returns {void}
     */
    function start() {
        if (playing || destroyed) return;
        playing = true;
        currentStep = 0;
        nextNoteTime = now() + 0.06;
        if (typeof setInterval === "function") {
            timerId = setInterval(scheduler, TICK_MS);
        }
    }

    /**
     * 停止時鐘。
     * @returns {void}
     */
    function stop() {
        playing = false;
        if (timerId) {
            clearInterval(timerId);
            timerId = 0;
        }
    }

    /**
     * 設定 BPM（自動夾在 75–110）。
     * @param {number} value
     * @returns {number} 實際生效值
     */
    function setBpm(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return bpm;
        bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n)));
        return bpm;
    }

    return {
        start,
        stop,
        /** @returns {boolean} */
        isPlaying: () => playing,
        setBpm,
        /** @returns {number} */
        getBpm: () => bpm,
        /** @returns {number} */
        getCurrentStep: () => currentStep,
        /**
         * 目前步驟的進度（0–1）。
         * @returns {number}
         */
        getStepProgress: () => {
            const dur = stepDuration();
            if (dur <= 0) return 0;
            const elapsed = now() - (nextNoteTime - dur);
            const p = elapsed / dur;
            if (!Number.isFinite(p)) return 0;
            return Math.min(1, Math.max(0, p));
        },
        /**
         * @param {(info: any) => void} cb
         * @returns {() => void} 取消訂閱
         */
        onStep: (cb) => {
            stepListeners.push(cb);
            return () => {
                const i = stepListeners.indexOf(cb);
                if (i >= 0) stepListeners.splice(i, 1);
            };
        },
        /**
         * @param {(info: any) => void} cb
         * @returns {() => void} 取消訂閱
         */
        onBar: (cb) => {
            barListeners.push(cb);
            return () => {
                const i = barListeners.indexOf(cb);
                if (i >= 0) barListeners.splice(i, 1);
            };
        },
        /** @returns {void} */
        destroy: () => {
            destroyed = true;
            stop();
            stepListeners.length = 0;
            barListeners.length = 0;
        }
    };
}
