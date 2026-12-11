/**
 * 6 槽位合奏控制器（Quantize-to-Next-Bar 排隊對拍進場）。
 *
 * 職責：
 * - 串接節拍時鐘、樂器播放器與環境混音器。
 * - 槽位排隊：音樂播放中新增的樂手先進 `queued`，等下一小節才 `active`。
 * - Solo / Mute 邏輯、隨機好聽合奏、視覺回呼。
 */

import { createBeatClock } from "./clock.js";
import { createInstrumentSampler } from "./sampler.js";
import { createAmbienceMixer } from "./ambience.js";
import { getDinoById } from "../data/dinos.js";
import { BPM_DEFAULT, STAGE_SLOTS, TOTAL_STEPS, clampBpm } from "../data/config.js";

/** 中央聚光燈獨奏位索引。 */
const SPOTLIGHT_SLOT_INDEX = 2;

/** 聚光燈獨奏：側邊席位柔順倍率（+3 dB 約 1.41× 由 BASE_LEVEL/SPOTLIGHT_LEVEL 拉開）。 */
const SIDE_SOFTEN = 0.79;
const BASE_VELOCITY = 0.85;
/** 一般席位基礎音量（中央獨奏 0.96 / 一般 0.68，真實拉開 +3 dB）。 */
const BASE_LEVEL = 0.68;
const SPOTLIGHT_LEVEL = 0.96;

/**
 * 建立合奏控制器。
 *
 * @param {{ audioCtx?: any, bpm?: number, masterVolume?: number, musicVolume?: number }} [options]
 * @returns {any}
 */
export function createBandMixer(options) {
    const audioCtx = options?.audioCtx || null;
    let bpm = clampBpm(options?.bpm || BPM_DEFAULT);

    const clock = createBeatClock(audioCtx, { bpm });
    const sampler = createInstrumentSampler(audioCtx);
    const ambience = createAmbienceMixer(audioCtx, sampler.getMasterNode());

    /** @type {Array<{ dinoId: string|null, status: "empty"|"queued"|"active", muted: boolean }>} */
    let slots = [];
    for (let i = 0; i < STAGE_SLOTS; i++) {
        slots.push({ dinoId: null, status: "empty", muted: false });
    }

    /** @type {Array<(info: any) => void>} */
    const beatVisualListeners = [];
    /** @type {Array<(info: any) => void>} */
    const noteVisualListeners = [];
    /** @type {Array<(info: any) => void>} */
    const barListeners = [];

    let soloIndex = -1;
    /** @type {{ theme: string, weather: string }|null} */
    let currentEnvironment = null;
    const magicBarsLeft = new Array(STAGE_SLOTS).fill(0);
    let barsElapsed = 0;
    let unlocked = false;

    /**
     * 判斷槽位是否應發聲（處理 Solo）。
     * @param {number} index
     * @returns {boolean}
     */
    function shouldSound(index) {
        if (soloIndex >= 0) return index === soloIndex;
        return !slots[index].muted;
    }

    /**
     * 每一步的音符觸發。
     * @param {any} info
     * @returns {void}
     */
    function onStep(info) {
        for (const cb of beatVisualListeners) {
            try {
                cb(info);
            } catch {
                // 忽略
            }
        }
        // 中央聚光燈獨奏：Slot 2 演奏中且非靜音 → 主角增益、側邊席位柔順
        const sp = slots[SPOTLIGHT_SLOT_INDEX];
        const spotlightLive = Boolean(sp && sp.dinoId && sp.status === "active" && !sp.muted);
        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            if (slot.status !== "active" || !slot.dinoId) continue;
            if (!shouldSound(i)) continue;
            const dino = getDinoById(slot.dinoId);
            if (!dino) continue;
            const isSpotlightSlot = i === SPOTLIGHT_SLOT_INDEX && spotlightLive;
            // 聚光燈位優先演奏專屬 16 分音符 soloPattern，其餘用主 pattern
            const seq = isSpotlightSlot && Array.isArray(dino.soloPattern) && dino.soloPattern.length ? dino.soloPattern : dino.pattern;
            const note = seq[info.step % TOTAL_STEPS];
            if (!note) continue;
            const level = isSpotlightSlot ? SPOTLIGHT_LEVEL : BASE_LEVEL;
            const velocity = Math.min(1, BASE_VELOCITY * level * (spotlightLive && !isSpotlightSlot ? SIDE_SOFTEN : 1));
            const isMagic = magicBarsLeft[i] > 0;
            const timbre = dino.timbreVariant || null;
            sampler.trigger(dino.instrument, note, info.time, velocity, { magic: isMagic, timbre });
            if (isSpotlightSlot && !isMagic && info.step % 2 === 1) {
                const stepDur = typeof info.duration === "number" && info.duration > 0 ? info.duration : 0.33;
                const scale = ["C5", "D5", "E5", "G5", "A5", "C6"];
                const baseIdx = Math.max(0, scale.indexOf(String(note).replace(/\d/, "5").replace("C6", "C6")));
                const orn = scale[Math.min(scale.length - 1, Math.max(0, (baseIdx >= 0 ? baseIdx : 2) + 1))];
                try { sampler.trigger(dino.instrument, orn, info.time + stepDur / 2, Math.min(1, velocity * 0.72), { timbre }); } catch { /* 忽略 */ }
            }
            for (const cb of noteVisualListeners) {
                try {
                    cb({ slotIndex: i, dinoId: dino.id, note, step: info.step, time: info.time, role: dino.role });
                } catch {
                    // 忽略
                }
            }
        }
    }

    /**
     * 每小節起點：將排隊中的槽位轉為 active。
     * @param {any} info
     * @returns {void}
     */
    function onBar(info) {
        barsElapsed += 1;
        // 場景／天氣切換時，環境音場同步交叉淡化
        const env = currentEnvironment;
        if (env && ambience && typeof ambience.setEnvironment === "function") {
            ambience.setEnvironment(env.theme, env.weather);
        }
        for (let i = 0; i < magicBarsLeft.length; i++) if (magicBarsLeft[i] > 0) magicBarsLeft[i] -= 1;
        for (const slot of slots) {
            if (slot.status === "queued") slot.status = "active";
        }
        for (const cb of barListeners) {
            try {
                cb(info);
            } catch {
                // 忽略
            }
        }
    }

    clock.onStep(onStep);
    clock.onBar(onBar);

    return {
        /**
         * 解鎖音訊（首次使用者互動時呼叫）。
         * @returns {Promise<void>}
         */
        unlock: async () => {
            if (unlocked) return;
            unlocked = true;
            try {
                if (audioCtx && typeof audioCtx.resume === "function") {
                    await audioCtx.resume();
                }
            } catch {
                // 解鎖失敗 → 靜默降級
            }
            try {
                await sampler.preload();
            } catch {
                // 預載失敗 → 後備合成
            }
        },
        /**
         * 開始播放。
         * @returns {void}
         */
        start: () => {
            clock.start();
            ambience.start();
        },
        /**
         * 停止播放。
         * @returns {void}
         */
        stop: () => {
            clock.stop();
            ambience.stop();
        },
        /** @returns {boolean} */
        isPlaying: () => clock.isPlaying(),
        /**
         * @param {number} value
         * @returns {number}
         */
        setBpm: (value) => {
            bpm = clock.setBpm(value);
            return bpm;
        },
        /** @returns {number} */
        getBpm: () => clock.getBpm(),
        /**
         * 安排樂手上場（播放中則排隊至下一小節）。
         * @param {number} slotIndex
         * @param {string} dinoId
         * @returns {boolean}
         */
        assignSlot: (slotIndex, dinoId) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            const dino = getDinoById(dinoId);
            if (!dino) return false;
            const slot = slots[slotIndex];
            slot.dinoId = dino.id;
            slot.muted = false;
            slot.status = clock.isPlaying() ? "queued" : "active";
            if (soloIndex >= 0 && soloIndex !== slotIndex) soloIndex = -1;
            return true;
        },
        /**
         * 清空槽位。
         * @param {number} slotIndex
         * @returns {boolean}
         */
        clearSlot: (slotIndex) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            slots[slotIndex] = { dinoId: null, status: "empty", muted: false };
            if (soloIndex === slotIndex) soloIndex = -1;
            return true;
        },
        /**
         * 交換兩個槽位。
         * @param {number} a
         * @param {number} b
         * @returns {boolean}
         */
        swapSlots: (a, b) => {
            if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
            if (a < 0 || a >= STAGE_SLOTS || b < 0 || b >= STAGE_SLOTS) return false;
            const tmp = slots[a];
            slots[a] = slots[b];
            slots[b] = tmp;
            return true;
        },
        /**
         * 切換槽位靜音。
         * @param {number} slotIndex
         * @returns {boolean}
         */
        toggleMuteSlot: (slotIndex) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            const slot = slots[slotIndex];
            slot.muted = !slot.muted;
            if (slot.muted && soloIndex === slotIndex) soloIndex = -1;
            return slot.muted;
        },
        /**
         * 切換槽位 Solo。
         * @param {number} slotIndex
         * @returns {boolean}
         */
        toggleSoloSlot: (slotIndex) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            if (soloIndex === slotIndex) {
                soloIndex = -1;
                return false;
            }
            soloIndex = slotIndex;
            return true;
        },
        /**
         * 智慧隨機合奏：挑選 4–5 隻不同聲部（必含 beat / bass / melody）。
         * @param {string[]} unlockedIds
         * @returns {number[]} 被填入的槽位索引
         */
        shuffleBand: (unlockedIds) => {
            const ids = Array.isArray(unlockedIds) ? unlockedIds : [];
            /** @type {Record<string, any[]>} */
            const byRole = { beat: [], bass: [], melody: [], harmony: [], sparkle: [] };
            for (const id of ids) {
                const dino = getDinoById(id);
                if (dino && byRole[dino.role]) byRole[dino.role].push(dino);
            }
            /** @type {any[]} */
            const picked = [];
            const takeFrom = (role) => {
                const pool = byRole[role];
                while (pool.length) {
                    const d = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
                    if (!picked.some((p) => p.role === role)) {
                        picked.push(d);
                        return;
                    }
                }
            };
            takeFrom("beat");
            takeFrom("bass");
            takeFrom("melody");
            if (picked.length < 4) takeFrom("harmony");
            if (picked.length < 4) takeFrom("sparkle");
            // 填入槽位（保留既有排隊／播放狀態規則）
            for (let i = 0; i < STAGE_SLOTS; i++) {
                if (i < picked.length) {
                    const slot = slots[i];
                    slot.dinoId = picked[i].id;
                    slot.muted = false;
                    slot.status = clock.isPlaying() ? "queued" : "active";
                } else {
                    slots[i] = { dinoId: null, status: "empty", muted: false };
                }
            }
            soloIndex = -1;
            return picked.map((_, i) => i);
        },
        /**
         * 讓指定槽位進入魔法變聲期（預設 8 小節）。
         * @param {number} slotIndex
         * @param {number} [bars]
         * @returns {boolean}
         */
        setMagicSlot: (slotIndex, bars) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            const n = Number(bars); magicBarsLeft[slotIndex] = Number.isFinite(n) && n > 0 ? Math.ceil(n) : 8;
            return true;
        },
        /**
         * 開關指定槽位的魔法變聲彩虹外框。
         * @param {number} slotIndex
         * @param {boolean} enabled
         * @returns {boolean}
         */
        setMagicAura: (slotIndex, enabled) => {
            if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= STAGE_SLOTS) return false;
            magicBarsLeft[slotIndex] = enabled === true ? 8 : 0; return true;
        },
        getMagicBarsLeft: (slotIndex) => magicBarsLeft[slotIndex] || 0,
        getBarsElapsed: () => barsElapsed,
        /** @returns {any} 共用動態壓縮前置節點（供 toy-sfx 接入）。 */
        getCompressorInput: () => sampler.getCompressorInput(),
        /**
         * 設定目前場景／天氣（環境音場於下一小節平滑交叉淡化）。
         * @param {string} theme
         * @param {string} weather
         * @returns {void}
         */
        setEnvironment: (theme, weather) => {
            currentEnvironment = { theme: String(theme || "snow-night"), weather: String(weather || "snow") };
            if (ambience && typeof ambience.setEnvironment === "function") {
                ambience.setEnvironment(currentEnvironment.theme, currentEnvironment.weather);
            }
        },
        getSlotsState: () => slots.map((s, i) => ({ ...s, magicBarsLeft: magicBarsLeft[i] || 0 })),
        /** @returns {any} */
        getAmbience: () => ambience,
        /**
         * @param {number} v
         * @returns {void}
         */
        setMasterVolume: (v) => sampler.setMasterVolume(v),
        /**
         * @param {number} v
         * @returns {void}
         */
        setMusicVolume: (v) => sampler.setMusicVolume(v),
        /**
         * @param {(info: any) => void} cb
         * @returns {() => void}
         */
        onBeatVisual: (cb) => {
            beatVisualListeners.push(cb);
            return () => {
                const i = beatVisualListeners.indexOf(cb);
                if (i >= 0) beatVisualListeners.splice(i, 1);
            };
        },
        /**
         * @param {(info: any) => void} cb
         * @returns {() => void}
         */
        onNoteVisual: (cb) => {
            noteVisualListeners.push(cb);
            return () => {
                const i = noteVisualListeners.indexOf(cb);
                if (i >= 0) noteVisualListeners.splice(i, 1);
            };
        },
        /**
         * 註冊小節回呼（用於排隊進場動畫）。
         * @param {(info: any) => void} cb
         * @returns {() => void}
         */
        onBar: (cb) => {
            barListeners.push(cb);
            return () => {
                const i = barListeners.indexOf(cb);
                if (i >= 0) barListeners.splice(i, 1);
            };
        },
        /**
         * 取得目前節拍資訊（供視覺同步）。
         * @returns {{ step: number, bpm: number, playing: boolean, progress: number }}
         */
        getBeatInfo: () => ({
            step: clock.getCurrentStep(),
            bpm: clock.getBpm(),
            playing: clock.isPlaying(),
            progress: clock.getStepProgress()
        }),
        /**
         * @returns {void}
         */
        destroy: () => {
            clock.destroy();
            sampler.destroy();
            ambience.destroy();
            beatVisualListeners.length = 0;
            noteVisualListeners.length = 0;
            barListeners.length = 0;
        }
    };
}
