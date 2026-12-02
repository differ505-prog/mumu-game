/**
 * G2：真實樂器音訊引擎（Howler.js 驅動）。
 *
 * 設計原則：
 * - **只播放真實錄製樂器**（木琴 / 八音盒 / 豎琴），徹底告別 8-bit 嗶嗶聲
 *   與瀏覽器機械 TTS。
 * - **零拋錯**：任何音檔載入失敗一律靜默降級（該音符略過），
 *   絕不中斷遊戲流程。
 * - **首次互動解鎖**：Howler 的 AudioContext 需在使用者手勢後 resume，
 *   故提供 `unlock()`，於第一次點擊／鍵盤時呼叫。
 * - **單例**：以 `createSoundEngine()` 建立並由 Phaser registry 保存，
 *   避免多場景各自重建音訊圖。
 */

import { INSTRUMENTS, NOTES, instrumentSrc } from "../constants.js";

/**
 * 建立音訊引擎實例。
 * @returns {any}
 */
export function createSoundEngine() {
    /** @type {Record<string, any>} 樂器 → { notes: Record<string, any> } } */
    const banks = {};
    /** @type {boolean} */
    let unlocked = false;
    /** @type {boolean} */
    let muted = false;
    /** @type {any} */
    let ambientTimer = null;
    /** @type {string[]} */
    const missing = [];

    // ── 載入所有樂器音檔 ────────────────────────────────────
    for (const inst of INSTRUMENTS) {
        /** @type {Record<string, any>} */
        const notes = {};
        for (const note of NOTES) {
            try {
                notes[note] = new Howl({
                    src: [instrumentSrc(inst, note)],
                    preload: true,
                    html5: false,
                    volume: 0.9,
                    onloaderror: (_id, err) => {
                        missing.push(`${inst}/${note}:${err}`);
                    },
                    onplayerror: (_id, err) => {
                        missing.push(`${inst}/${note}:${err}`);
                    }
                });
            } catch {
                missing.push(`${inst}/${note}:construct-failed`);
            }
        }
        banks[inst] = { notes };
    }

    /**
     * 解鎖音訊（首次使用者手勢時呼叫）。
     * @returns {void}
     */
    function unlock() {
        if (unlocked) return;
        try {
            if (typeof Howler !== "undefined") {
                if (Howler.ctx && Howler.ctx.state === "suspended") {
                    Howler.ctx.resume();
                }
                Howler.mute(muted);
            }
        } catch {
            // 解鎖失敗不中斷遊戲
        }
        unlocked = true;
    }

    /**
     * 取得樂器某音符的 Howl 實例（載入失敗或不存在時回傳 null）。
     * @param {string} inst
     * @param {string} note
     * @returns {any}
     */
    function howlFor(inst, note) {
        const bank = banks[inst];
        if (!bank) return null;
        const howl = bank.notes[note];
        if (!howl) return null;
        // 尚未載入完成 → 略過（不得拋錯）
        if (typeof howl.state === "function" && howl.state() !== "loaded") return null;
        return howl;
    }

    /**
     * 播放單一樂器音符。
     * @param {string} inst 樂器名
     * @param {string} note 音符名
     * @param {number} [volume] 音量 0–1
     * @returns {boolean} 是否真的播放
     */
    function playNote(inst, note, volume = 1) {
        if (muted) return false;
        try {
            const howl = howlFor(inst, note);
            if (!howl) return false;
            const id = howl.play();
            if (typeof howl.volume === "function") {
                howl.volume(Math.max(0, Math.min(1, volume)), id);
            }
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 依序播放一段旋律（每個音符間隔 `gapMs`）。
     *
     * @param {string[]} notes 音符序列
     * @param {string} [inst] 樂器
     * @param {(step:number, note:string)=>void} [onStep] 每步回呼（用於視覺同步）
     * @param {number} [gapMs] 音符間隔
     * @returns {any} 可取消的計時器句柄
     */
    function playMelody(notes, inst = "marimba", onStep = null, gapMs = 420) {
        const list = Array.isArray(notes) ? notes : [];
        let index = 0;
        const timer = setInterval(() => {
            if (index >= list.length) {
                clearInterval(timer);
                return;
            }
            const note = list[index];
            playNote(inst, note, 0.95);
            if (typeof onStep === "function") {
                try {
                    onStep(index, note);
                } catch {
                    // 回呼失敗不影響音訊
                }
            }
            index += 1;
        }, Math.max(60, gapMs));
        return timer;
    }

    /**
     * 敲響鈴鐺（彩蛋回饋）。
     * @returns {boolean}
     */
    function playBell() {
        return playNote("music_box", "C6", 1);
    }

    /**
     * 泡泡破裂音（俏皮回饋）。
     * @returns {boolean}
     */
    function playBubblePop() {
        if (muted) return false;
        try {
            // 以八音盒最高音快速下滑模擬破裂感
            const howl = howlFor("music_box", "C6");
            if (!howl) return false;
            const id = howl.play();
            if (typeof howl.rate === "function") howl.rate(1.9, id);
            if (typeof howl.fade === "function") {
                howl.fade(0.9, 0, 220, id);
            }
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 過關豎琴琶音（溫暖上行）。
     * @returns {any}
     */
    function playVictoryFanfare() {
        const fanfare = ["C5", "E5", "G5", "A5", "C6"];
        return playMelody(fanfare, "harp", null, 230);
    }

    /**
     * 啟動環境搖籃曲（真實 music_box + harp 慢速隨機五聲音階）。
     *
     * 設計：以「隨機挑音 + 慢速」營造柔和雪夜童話配樂，
     * 不使用任何重複的循環音檔，避免機械感。
     *
     * @returns {void}
     */
    function startAmbientLullaby() {
        if (ambientTimer) return;
        const scale = ["C5", "D5", "E5", "G5", "A5"];
        const tick = () => {
            if (muted) return;
            const inst = Math.random() < 0.6 ? "music_box" : "harp";
            const note = scale[Math.floor(Math.random() * scale.length)];
            try {
                const howl = howlFor(inst, note);
                if (howl) {
                    const id = howl.play();
                    if (typeof howl.volume === "function") howl.volume(0.32, id);
                    if (typeof howl.rate === "function") howl.rate(0.94 + Math.random() * 0.12, id);
                }
            } catch {
                // 環境音失敗不影響遊戲
            }
            const delay = 2600 + Math.random() * 3200;
            ambientTimer = setTimeout(tick, delay);
        };
        ambientTimer = setTimeout(tick, 1800);
    }

    /**
     * 停止環境搖籃曲。
     * @returns {void}
     */
    function stopAmbientLullaby() {
        if (ambientTimer) {
            clearTimeout(ambientTimer);
            ambientTimer = null;
        }
    }

    /**
     * 切換靜音（即時生效）。
     * @returns {boolean} 切換後是否為靜音
     */
    function toggleMute() {
        muted = !muted;
        try {
            if (typeof Howler !== "undefined") Howler.mute(muted);
        } catch {
            // 靜音失敗不影響遊戲
        }
        return muted;
    }

    /**
     * 目前是否靜音。
     * @returns {boolean}
     */
    function isMuted() {
        return muted;
    }

    /**
     * 設定靜音狀態（由 HUD 初始化時同步）。
     * @param {boolean} value
     * @returns {void}
     */
    function setMuted(value) {
        muted = Boolean(value);
        try {
            if (typeof Howler !== "undefined") Howler.mute(muted);
        } catch {
            // 忽略
        }
    }

    /**
     * 診斷資訊（供開發期檢查；非 console 輸出）。
     * @returns {{ unlocked: boolean, muted: boolean, missing: string[], ambient: boolean }}
     */
    function diagnostics() {
        return {
            unlocked,
            muted,
            missing: [...missing],
            ambient: Boolean(ambientTimer)
        };
    }

    return {
        unlock,
        playNote,
        playMelody,
        playBell,
        playBubblePop,
        playVictoryFanfare,
        startAmbientLullaby,
        stopAmbientLullaby,
        toggleMute,
        setMuted,
        isMuted,
        diagnostics
    };
}
