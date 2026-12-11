/**
 * 3 軌環境白噪音混音器（營火／柔雪風／夜雨）。
 *
 * 使用預生成 3 秒循環噪音 AudioBuffer + 不同 BiquadFilter：
 * - fire：低頻暖轟（lowpass 320Hz）＋隨機輕微高頻噼啪脈衝
 * - snow：緩慢 LFO 調變的柔風帶通（bandpass 480Hz）
 * - rain：溫柔細雨濾波（bandpass 1600Hz + highshelf -6dB）
 *
 * 所有音量變更皆用 `gain.setTargetAtTime(v, now, 0.08)` 平滑淡變，零爆音卡嗒。
 * `setEnvironment(themeId, weatherId)` 依 `audio-presets.js` 權重表以 0.6s 交叉淡化。
 */

import { getAmbienceMix } from "../data/audio-presets.js";

/** 噪音緩衝長度（秒）。 */
const NOISE_SECONDS = 3;

/** 平滑時間常數（秒）。 */
const RAMP = 0.08;

/**
 * 建立環境混音器。
 *
 * @param {any} audioCtx
 * @param {any} destinationNode 目標節點（masterGain）
 * @returns {any}
 */
export function createAmbienceMixer(audioCtx, destinationNode) {
    /** @type {Record<string, any>} */
    const gains = { fire: null, snow: null, rain: null };
    /** @type {Record<string, any>} */
    const sources = { fire: null, snow: null, rain: null };
    /** @type {Record<string, number>} */
    const volumes = { fire: 0.5, snow: 0.4, rain: 0.35 };
    let running = false;
    let muted = false;
    let destroyed = false;
    /** @type {any[]} */
    const extras = [];

    /**
     * 建立循環噪音緩衝。
     * @param {"pink"|"brown"|"white"} kind
     * @returns {any|null}
     */
    function makeNoise(kind) {
        if (!audioCtx) return null;
        try {
            const rate = audioCtx.sampleRate || 44100;
            const len = Math.floor(rate * NOISE_SECONDS);
            const buffer = audioCtx.createBuffer(1, len, rate);
            const data = buffer.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < len; i++) {
                const white = Math.random() * 2 - 1;
                if (kind === "brown") {
                    b0 = 0.02 * white + 0.98 * b0;
                    data[i] = b0 * 3.2;
                } else if (kind === "white") {
                    data[i] = white * 0.5;
                } else {
                    b0 = 0.99886 * b0 + white * 0.0555179;
                    b1 = 0.99332 * b1 + white * 0.0750759;
                    b2 = 0.96900 * b2 + white * 0.1538520;
                    b3 = 0.86650 * b3 + white * 0.3104856;
                    b4 = 0.55000 * b4 + white * 0.5329522;
                    b5 = -0.7616 * b5 - white * 0.0168980;
                    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
                    b6 = white * 0.115926;
                }
            }
            // 首尾交叉淡化，確保循環無爆音
            const fade = Math.floor(rate * 0.05);
            for (let i = 0; i < fade; i++) {
                const k = i / fade;
                data[i] = data[i] * k + data[len - fade + i] * (1 - k);
            }
            return buffer;
        } catch {
            return null;
        }
    }

    /**
     * 建立單一通道鏈路。
     * @param {"fire"|"snow"|"rain"} channel
     * @returns {void}
     */
    function buildChannel(channel) {
        if (!audioCtx || !destinationNode) return;
        try {
            const gain = audioCtx.createGain();
            gain.gain.value = 0;
            gain.connect(destinationNode);
            gains[channel] = gain;

            const kind = channel === "fire" ? "brown" : channel === "rain" ? "white" : "pink";
            const buffer = makeNoise(kind);
            if (!buffer) return;
            const src = audioCtx.createBufferSource();
            src.buffer = buffer;
            src.loop = true;
            sources[channel] = src;

            if (channel === "fire") {
                const lp = audioCtx.createBiquadFilter();
                lp.type = "lowpass";
                lp.frequency.value = 320;
                lp.Q.value = 0.7;
                src.connect(lp);
                lp.connect(gain);
                src.start();
                extras.push(lp);
                buildCrackle(gain);
                return;
            }

            if (channel === "snow") {
                const bp = audioCtx.createBiquadFilter();
                bp.type = "bandpass";
                bp.frequency.value = 480;
                bp.Q.value = 0.9;
                src.connect(bp);
                bp.connect(gain);
                src.start();

                // 緩慢 LFO 調變風勢
                const lfo = audioCtx.createOscillator();
                const lfoGain = audioCtx.createGain();
                lfo.type = "sine";
                lfo.frequency.value = 0.07;
                lfoGain.gain.value = 190;
                lfo.connect(lfoGain);
                lfoGain.connect(bp.frequency);
                lfo.start();
                extras.push(lfo, lfoGain, bp);
                return;
            }

            // rain
            const bp = audioCtx.createBiquadFilter();
            bp.type = "bandpass";
            bp.frequency.value = 1600;
            bp.Q.value = 0.5;
            const shelf = audioCtx.createBiquadFilter();
            shelf.type = "highshelf";
            shelf.frequency.value = 4200;
            shelf.gain.value = -6;
            src.connect(bp);
            bp.connect(shelf);
            shelf.connect(gain);
            src.start();
            extras.push(bp, shelf);
        } catch {
            // 建立失敗 → 該通道靜默（其餘通道仍可運作）
        }
    }

    /**
     * 營火噼啪脈衝（隨機高頻短脈衝）。
     * @param {any} target
     * @returns {void}
     */
    function buildCrackle(target) {
        if (!audioCtx) return;
        try {
            const buffer = makeNoise("white");
            if (!buffer) return;
            const play = () => {
                if (destroyed || !running) return;
                try {
                    const src = audioCtx.createBufferSource();
                    src.buffer = buffer;
                    src.loop = true;
                    const hp = audioCtx.createBiquadFilter();
                    hp.type = "highpass";
                    hp.frequency.value = 2600;
                    const g = audioCtx.createGain();
                    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
                    g.gain.exponentialRampToValueAtTime(0.05, audioCtx.currentTime + 0.004);
                    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.05);
                    src.connect(hp);
                    hp.connect(g);
                    g.connect(target);
                    src.start();
                    src.stop(audioCtx.currentTime + 0.06);
                } catch {
                    // 忽略
                }
                const delay = 180 + Math.random() * 620;
                timer = setTimeout(play, delay);
            };
            /** @type {any} */
            let timer = 0;
            play();
            extras.push({ get timer() { return timer; }, set timer(v) { timer = v; } });
        } catch {
            // 忽略
        }
    }

    /**
     * 取得通道的實際目標音量。
     * @param {string} channel
     * @returns {number}
     */
    function targetVolume(channel) {
        if (muted) return 0;
        const v = volumes[channel];
        return typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
    }

    /**
     * 平滑套用所有通道音量。
     * @returns {void}
     */
    function applyVolumes() {
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        for (const key of ["fire", "snow", "rain"]) {
            const g = gains[key];
            if (g) g.gain.setTargetAtTime(targetVolume(key), now, RAMP);
        }
    }

    /**
     * 依場景／天氣交叉淡化環境音場（0.6 秒平滑過渡）。
     * @param {string} themeId
     * @param {string} weatherId
     * @returns {void}
     */
    function setEnvironment(themeId, weatherId) {
        const mix = getAmbienceMix(themeId, weatherId);
        volumes.fire = mix.fire;
        volumes.snow = mix.snow;
        volumes.rain = mix.rain;
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        for (const key of ["fire", "snow", "rain"]) {
            const g = gains[key];
            if (!g) continue;
            const target = targetVolume(key);
            try {
                g.gain.cancelScheduledValues(now);
                g.gain.setValueAtTime(g.gain.value, now);
                g.gain.linearRampToValueAtTime(target, now + 0.6);
            } catch {
                g.gain.setTargetAtTime(target, now, RAMP);
            }
        }
    }

    return {
        /**
         * 啟動環境音。
         * @returns {void}
         */
        start: () => {
            if (running || destroyed) return;
            running = true;
            buildChannel("fire");
            buildChannel("snow");
            buildChannel("rain");
            applyVolumes();
        },
        /**
         * 停止環境音。
         * @returns {void}
         */
        stop: () => {
            running = false;
            for (const key of ["fire", "snow", "rain"]) {
                const src = sources[key];
                if (src) {
                    try {
                        src.stop();
                    } catch {
                        // 已停止
                    }
                    sources[key] = null;
                }
            }
        },
        /**
         * 設定單一通道音量。
         * @param {string} channel
         * @param {number} value 0–1
         * @returns {void}
         */
        setChannelVolume: (channel, value) => {
            if (!Object.prototype.hasOwnProperty.call(volumes, channel)) return;
            const n = Number(value);
            if (!Number.isFinite(n)) return;
            volumes[channel] = Math.min(1, Math.max(0, n));
            applyVolumes();
        },
        /**
         * 取得所有通道音量。
         * @returns {Record<string, number>}
         */
        getVolumes: () => ({ ...volumes }),
        setEnvironment,
        /**
         * 全域靜音。
         * @param {boolean} flag
         * @returns {void}
         */
        setMuted: (flag) => {
            muted = flag === true;
            applyVolumes();
        },
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            running = false;
            for (const item of extras) {
                try {
                    if (typeof item.stop === "function") item.stop();
                    if (typeof item.disconnect === "function") item.disconnect();
                    if (item && typeof item.timer === "number" && item.timer) clearTimeout(item.timer);
                } catch {
                    // 忽略
                }
            }
            extras.length = 0;
            for (const key of ["fire", "snow", "rain"]) {
                const g = gains[key];
                if (g) {
                    try {
                        g.disconnect();
                    } catch {
                        // 忽略
                    }
                }
                gains[key] = null;
                sources[key] = null;
            }
        }
    };
}
