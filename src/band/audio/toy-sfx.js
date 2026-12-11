/**
 * 學齡前趣味擬聲庫（`toy-sfx`）。
 *
 * 全部以純 Web Audio 即時合成：滑音咯咯笑、彈簧啵啵聲、戴帽波啵聲、
 * 清脆蛋裂、五聲歡呼和弦、接星閃耀音與營火／搖樹叮噹聲。
 *
 * 契約：`createToySfx(audioCtx, destinationNode?)` →
 * `{ giggle(), boing(), hatPop(), eggCrack(), hatchFanfare(), starDing(combo?), propChime(kind), whirlwind(), heartbeat(), slideWhistle(up?), thump(), shiver(), snore(), gulp(step), fireworkPop(), setMuted(bool) }`
 *
 * 若 `audioCtx` 為 `null`（Node 測試或瀏覽器不支援 Web Audio），
 * 所有方法皆安全靜默、絕不拋錯。
 *
 * 防爆音保護：每個音效有 60–140 ms 冷卻，且全體同時發聲上限 `MAX_VOICES = 6`。
 */

/** C 大調五聲音階（Hz，高八度）。 */
const PENTA_HIGH = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

/** C 大調五聲音階（Hz，中音域）。 */
const PENTA_MID = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

/** 同時發聲上限（幼兒狂連點保護）。 */
const MAX_VOICES = 6;

/** 各音效冷卻毫秒（未列出者用預設 80ms）。 */
const SFX_COOLDOWN_MS = {
    giggle: 110,
    boing: 90,
    hatPop: 70,
    eggCrack: 120,
    hatchFanfare: 140,
    starDing: 60,
    propChime: 80,
    whirlwind: 140,
    heartbeat: 140,
    slideWhistle: 100,
    thump: 90,
    shiver: 100,
    snore: 140,
    gulp: 80,
    fireworkPop: 140
};

/**
 * 建立玩具音效庫。
 *
 * @param {any} audioCtx AudioContext（可為 null）
 * @param {any} [destinationNode] 輸出節點（預設接到 audioCtx.destination）
 * @returns {any}
 */
export function createToySfx(audioCtx, destinationNode) {
    const ctx = audioCtx && typeof audioCtx.createGain === "function" ? audioCtx : null;
    /** @type {any} */
    let out = null;
    let muted = false;
    let destroyed = false;
    /** 每種音效上次觸發時間（ms）。 @type {Record<string, number>} */
    const lastPlayed = {};
    /** 目前同時發聲數。 */
    let voices = 0;

    /**
     * 是否允許此次觸發（冷卻＋複音上限）。
     * @param {string} name
     * @returns {boolean}
     */
    function allow(name) {
        if (!canPlay()) return false;
        if (voices >= MAX_VOICES) return false;
        const clock = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
        const gap = SFX_COOLDOWN_MS[name] || 80;
        if (lastPlayed[name] && clock - lastPlayed[name] < gap) return false;
        lastPlayed[name] = clock;
        return true;
    }

    /**
     * 借出一個發聲槽，時間到自動歸還。
     * @param {number} dur 持續秒數
     * @returns {boolean} 是否借到
     */
    function takeVoice(dur) {
        voices += 1;
        const ms = Math.max(60, (Number(dur) || 0.2) * 1000);
        setTimeout(() => { voices = Math.max(0, voices - 1); }, ms);
        return true;
    }

    if (ctx) {
        try {
            out = ctx.createGain();
            out.gain.value = 0.6;
            const dest = destinationNode && typeof destinationNode.connect === "function"
                ? destinationNode
                : ctx.destination;
            out.connect(dest);
        } catch {
            out = null;
        }
    }

    /**
     * 目前音訊時間（秒）。
     * @returns {number}
     */
    function now() {
        return ctx && typeof ctx.currentTime === "number" ? ctx.currentTime : 0;
    }

    /**
     * 是否可發聲。
     * @returns {boolean}
     */
    function canPlay() {
        return Boolean(ctx && out && !muted && !destroyed);
    }

    /**
     * 播放單一柔和音符。
     * @param {number} freq 頻率（Hz）
     * @param {number} at 起始時間（秒）
     * @param {number} dur 持續時間（秒）
     * @param {OscillatorType} type 波形
     * @param {number} peak 峰值音量
     * @param {number} [slideTo] 滑音終點頻率
     * @returns {void}
     */
    function tone(freq, at, dur, type, peak, slideTo) {
        if (!canPlay()) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, at);
            if (typeof slideTo === "number" && slideTo > 0) {
                osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
            }
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + Math.min(0.02, dur * 0.3));
            gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
            osc.connect(gain);
            gain.connect(out);
            osc.start(at);
            osc.stop(at + dur + 0.03);
        } catch {
            // 單一音符失敗 → 靜默忽略
        }
    }

    /**
     * 播放短促氣音（蛋裂、波啵）。
     * @param {number} at 起始時間（秒）
     * @param {number} dur 持續時間（秒）
     * @param {number} centerHz 帶通中心頻率
     * @param {number} peak 峰值音量
     * @returns {void}
     */
    function noiseBurst(at, dur, centerHz, peak) {
        if (!canPlay()) return;
        try {
            const rate = ctx.sampleRate || 44100;
            const len = Math.max(1, Math.floor(rate * dur));
            const buffer = ctx.createBuffer(1, len, rate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = "bandpass";
            filter.frequency.value = centerHz;
            filter.Q.value = 1.1;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(peak, at);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(out);
            src.start(at);
            src.stop(at + dur + 0.02);
        } catch {
            // 忽略
        }
    }

    const api = {
        /**
         * 恐龍咯咯笑（三連滑音）。
         * @returns {void}
         */
        giggle: () => {
            const t0 = now() + 0.01;
            tone(660, t0, 0.09, "sine", 0.16, 880);
            tone(760, t0 + 0.09, 0.09, "sine", 0.14, 990);
            tone(700, t0 + 0.18, 0.12, "triangle", 0.12, 1040);
        },

        /**
         * Q 彈啵啵跳。
         * @returns {void}
         */
        boing: () => {
            const t0 = now() + 0.01;
            tone(220, t0, 0.22, "triangle", 0.2, 520);
            tone(330, t0 + 0.04, 0.18, "sine", 0.1, 660);
        },

        /**
         * 戴帽子波啵聲。
         * @returns {void}
         */
        hatPop: () => {
            const t0 = now() + 0.005;
            noiseBurst(t0, 0.05, 2400, 0.16);
            tone(880, t0, 0.12, "sine", 0.18, 1320);
        },

        /**
         * 蛋殼喀嚓裂開。
         * @returns {void}
         */
        eggCrack: () => {
            const t0 = now() + 0.005;
            noiseBurst(t0, 0.04, 3200, 0.2);
            noiseBurst(t0 + 0.06, 0.05, 2600, 0.16);
            noiseBurst(t0 + 0.13, 0.06, 2000, 0.12);
            tone(720, t0 + 0.02, 0.1, "triangle", 0.08, 560);
        },

        /**
         * 孵化歡呼五聲和弦（上行琶音）。
         * @returns {void}
         */
        hatchFanfare: () => {
            const t0 = now() + 0.02;
            const chord = [PENTA_MID[0], PENTA_MID[2], PENTA_MID[3], PENTA_MID[4], PENTA_HIGH[0]];
            for (let i = 0; i < chord.length; i++) {
                tone(chord[i], t0 + i * 0.07, 0.32, "triangle", 0.12);
            }
            tone(PENTA_HIGH[2], t0 + 0.38, 0.5, "sine", 0.1);
        },

        /**
         * 接星閃耀音（連擊越高越亮）。
         * @param {number} [combo] 目前連擊數
         * @returns {void}
         */
        starDing: (combo) => {
            const n = Number(combo);
            const idx = Number.isFinite(n) ? Math.min(PENTA_HIGH.length - 1, Math.max(0, Math.floor(n) % PENTA_HIGH.length)) : 0;
            const t0 = now() + 0.005;
            tone(PENTA_HIGH[idx], t0, 0.24, "sine", 0.16);
            tone(PENTA_HIGH[idx] * 2, t0 + 0.02, 0.16, "sine", 0.06);
        },

        /**
         * 營地道具叮噹聲。
         * @param {string} kind 道具類型（campfire / tree / egg / lantern / sky）
         * @returns {void}
         */
        propChime: (kind) => {
            const t0 = now() + 0.005;
            if (kind === "campfire") {
                noiseBurst(t0, 0.12, 900, 0.08);
                tone(392, t0, 0.18, "triangle", 0.08, 330);
                return;
            }
            if (kind === "tree") {
                tone(1046.5, t0, 0.18, "sine", 0.1);
                tone(1318.5, t0 + 0.06, 0.18, "sine", 0.08);
                return;
            }
            if (kind === "egg") {
                tone(587.33, t0, 0.2, "triangle", 0.1, 783.99);
                return;
            }
            if (kind === "lantern") {
                tone(880, t0, 0.22, "sine", 0.1);
                tone(1108.7, t0 + 0.05, 0.2, "sine", 0.07);
                return;
            }
            // sky：柔和彩色氣泡
            tone(1046.5, t0, 0.16, "sine", 0.08, 1318.5);
            tone(783.99, t0 + 0.06, 0.18, "triangle", 0.06, 987.77);
        },


        /** 藍色旋風：白噪音濾波掃頻。 */
        whirlwind: () => {
            if (!canPlay()) return;
            const t0 = now() + 0.01;
            try {
                const rate = ctx.sampleRate || 44100;
                const len = Math.max(1, Math.floor(rate * 1.1));
                const buffer = ctx.createBuffer(1, len, rate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
                const src = ctx.createBufferSource(); src.buffer = buffer;
                const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.Q.value = 1.4;
                filter.frequency.setValueAtTime(400, t0);
                filter.frequency.exponentialRampToValueAtTime(2600, t0 + 0.7);
                filter.frequency.exponentialRampToValueAtTime(500, t0 + 1.05);
                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.0001, t0);
                gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.25);
                gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
                src.connect(filter); filter.connect(gain); gain.connect(out); src.start(t0); src.stop(t0 + 1.15);
            } catch { /* 靜默降級 */ }
        },
        /** 低沉心跳咚咚。 */
        heartbeat: () => {
            const t0 = now() + 0.01;
            tone(72, t0, 0.18, "sine", 0.3, 54);
            tone(68, t0 + 0.28, 0.16, "sine", 0.24, 50);
            tone(72, t0 + 0.85, 0.18, "sine", 0.28, 54);
        },
        /** 拎起滑稽滑哨（up 時上揚、否則下滑）。 */
        slideWhistle: (up) => {
            const t0 = now() + 0.01;
            if (up === false) tone(980, t0, 0.32, "sine", 0.12, 340);
            else tone(340, t0, 0.32, "sine", 0.12, 980);
        },
        /** 觸地軟膠低音鼓。 */
        thump: () => {
            const t0 = now() + 0.005;
            tone(150, t0, 0.2, "sine", 0.28, 58);
            noiseBurst(t0, 0.05, 500, 0.08);
        },
        /** 冷到發抖的牙齒喀喀聲。 */
        shiver: () => {
            const t0 = now() + 0.01;
            for (let i = 0; i < 6; i++) noiseBurst(t0 + i * 0.07, 0.03, 3200, 0.1);
        },
        /** 呼呼雙音呼嚕聲。 */
        snore: () => {
            const t0 = now() + 0.01;
            tone(180, t0, 0.35, "triangle", 0.1, 130);
            tone(165, t0 + 0.45, 0.3, "triangle", 0.08, 120);
        },
        /** 吃糖音階上揚吞嚥（step 越高越高）。 */
        gulp: (step) => {
            const s = Math.max(0, Math.min(3, Math.floor(Number(step) || 0)));
            const t0 = now() + 0.005;
            tone(PENTA_MID[s], t0, 0.14, "sine", 0.16, PENTA_HIGH[s]);
        },
        /** 煙火綻放叮咚。 */
        fireworkPop: () => {
            const t0 = now() + 0.005;
            noiseBurst(t0, 0.12, 1800, 0.14);
            tone(PENTA_HIGH[0], t0 + 0.05, 0.3, "sine", 0.12);
            tone(PENTA_HIGH[3], t0 + 0.12, 0.35, "sine", 0.1);
            tone(PENTA_MID[2], t0 + 0.2, 0.4, "triangle", 0.08);
        },

        /**
         * 靜音開關。
         * @param {boolean} flag
         * @returns {void}
         */
        setMuted: (flag) => {
            muted = flag === true;
        },

        /**
         * 釋放節點。
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            try {
                if (out) out.disconnect();
            } catch {
                // 忽略
            }
            out = null;
        }
    };

    // 為所有音效方法套上「冷卻＋複音上限」守門（控制方法除外）
    const GATED = Object.keys(SFX_COOLDOWN_MS);
    for (const name of GATED) {
        const original = api[name];
        if (typeof original !== "function") continue;
        api[name] = (...args) => {
            if (!allow(name)) return;
            takeVoice(0.25);
            return original(...args);
        };
    }
    return api;
}
