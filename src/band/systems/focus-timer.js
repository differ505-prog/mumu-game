/**
 * 番茄鐘專注計時與星塵掛機收益系統。
 *
 * 匯出：`createFocusTimer(options)` →
 * `{ start(minutes?), pause(), reset(), setPreset(workMin, breakMin), getState(), onTick(cb), onComplete(cb), destroy() }`
 *
 * 提供 3 組快捷預設（15/3、25/5、45/10）與 1 分鐘快速試玩選項。
 */

/** 快捷預設（工作分鐘／休息分鐘）。 */
export const PRESETS = Object.freeze([
    { id: "p15", work: 15, break: 3, labelKey: "pomo.preset" },
    { id: "p25", work: 25, break: 5, labelKey: "pomo.preset" },
    { id: "p45", work: 45, break: 10, labelKey: "pomo.preset" },
    { id: "trial", work: 1, break: 1, labelKey: "pomo.quickTry" }
]);

/** 完成一次番茄鐘的額外星塵獎勵。 */
export const COMPLETE_BONUS = 120;

/** 每隻演奏中恐龍的星塵加成（百分比）。 */
export const PER_DINO_BONUS = 0.2;

/**
 * 建立專注計時器。
 *
 * @param {{ workMinutes?: number, breakMinutes?: number, onTick?: (state: any) => void, onComplete?: (result: any) => void, isMusicPlaying?: () => boolean, getActiveCount?: () => number }} [options]
 * @returns {any}
 */
export function createFocusTimer(options) {
    let workMinutes = options?.workMinutes || 25;
    let breakMinutes = options?.breakMinutes || 5;
    let phase = "idle";
    let remaining = workMinutes * 60;
    let elapsed = 0;
    /** @type {any} */
    let timer = 0;
    let destroyed = false;
    let stardust = 0;

    /** @type {Array<(state: any) => void>} */
    const tickListeners = [];
    /** @type {Array<(result: any) => void>} */
    const completeListeners = [];

    /**
     * 目前狀態快照。
     * @returns {any}
     */
    function getState() {
        return {
            phase,
            workMinutes,
            breakMinutes,
            remaining,
            elapsed,
            totalSeconds: workMinutes * 60,
            stardust,
            progress: workMinutes * 60 > 0 ? elapsed / (workMinutes * 60) : 0
        };
    }

    /**
     * 通知監聽器。
     * @returns {void}
     */
    function emitTick() {
        const state = getState();
        for (const cb of tickListeners) {
            try {
                cb(state);
            } catch {
                // 忽略
            }
        }
    }

    /**
     * 完成一個週期。
     * @returns {void}
     */
    function completePhase() {
        stopTimer();
        const wasWork = phase === "work";
        phase = "idle";
        remaining = workMinutes * 60;
        elapsed = 0;
        if (wasWork) {
            const bonus = COMPLETE_BONUS;
            stardust += bonus;
            const result = { type: "work-complete", bonus, stardust, minutes: workMinutes };
            for (const cb of completeListeners) {
                try {
                    cb(result);
                } catch {
                    // 忽略
                }
            }
        }
        emitTick();
    }

    /**
     * 內部計時器。
     * @returns {void}
     */
    function tick() {
        if (destroyed) return;
        elapsed += 1;
        remaining = Math.max(0, workMinutes * 60 - elapsed);

        // 星塵掛機收益：音樂播放中，每秒依樂手數累積
        const isPlaying = typeof options?.isMusicPlaying === "function" ? options.isMusicPlaying() : false;
        if (isPlaying && phase === "work") {
            const activeCount = typeof options?.getActiveCount === "function" ? options.getActiveCount() : 0;
            const rate = 1 * (1 + activeCount * PER_DINO_BONUS);
            stardust += rate;
        }

        if (elapsed >= workMinutes * 60) {
            completePhase();
            return;
        }
        emitTick();
    }

    /**
     * 啟動內部計時器。
     * @returns {void}
     */
    function startTimer() {
        stopTimer();
        if (typeof setInterval !== "function") return;
        timer = setInterval(tick, 1000);
    }

    /**
     * 停止內部計時器。
     * @returns {void}
     */
    function stopTimer() {
        if (timer) {
            clearInterval(timer);
            timer = 0;
        }
    }

    return {
        /**
         * 開始一段專注。
         * @param {number} [minutes]
         * @returns {any}
         */
        start: (minutes) => {
            if (destroyed) return getState();
            if (typeof minutes === "number" && Number.isFinite(minutes) && minutes > 0) {
                workMinutes = Math.min(180, Math.max(1, Math.round(minutes)));
                remaining = workMinutes * 60;
                elapsed = 0;
            }
            phase = "work";
            startTimer();
            emitTick();
            return getState();
        },
        /**
         * 暫停。
         * @returns {any}
         */
        pause: () => {
            stopTimer();
            phase = "paused";
            emitTick();
            return getState();
        },
        /**
         * 重設。
         * @returns {any}
         */
        reset: () => {
            stopTimer();
            phase = "idle";
            elapsed = 0;
            remaining = workMinutes * 60;
            emitTick();
            return getState();
        },
        /**
         * 設定預設時長。
         * @param {number} workMin
         * @param {number} breakMin
         * @returns {any}
         */
        setPreset: (workMin, breakMin) => {
            const w = Number(workMin);
            const b = Number(breakMin);
            if (Number.isFinite(w) && w > 0) workMinutes = Math.min(180, Math.round(w));
            if (Number.isFinite(b) && b > 0) breakMinutes = Math.min(60, Math.round(b));
            if (phase === "idle") {
                remaining = workMinutes * 60;
                elapsed = 0;
            }
            emitTick();
            return getState();
        },
        getState,
        /**
         * @param {(state: any) => void} cb
         * @returns {() => void}
         */
        onTick: (cb) => {
            tickListeners.push(cb);
            return () => {
                const i = tickListeners.indexOf(cb);
                if (i >= 0) tickListeners.splice(i, 1);
            };
        },
        /**
         * @param {(result: any) => void} cb
         * @returns {() => void}
         */
        onComplete: (cb) => {
            completeListeners.push(cb);
            return () => {
                const i = completeListeners.indexOf(cb);
                if (i >= 0) completeListeners.splice(i, 1);
            };
        },
        /**
         * 累計星塵（供外部事件注入，例如流星抓拍）。
         * @param {number} amount
         * @returns {number}
         */
        addStardust: (amount) => {
            const n = Number(amount);
            if (!Number.isFinite(n)) return stardust;
            stardust = Math.max(0, stardust + n);
            emitTick();
            return stardust;
        },
        /** @returns {number} */
        getStardust: () => stardust,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            stopTimer();
            tickListeners.length = 0;
            completeListeners.length = 0;
        }
    };
}
