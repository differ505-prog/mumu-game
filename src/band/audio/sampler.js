/**
 * 真實採樣＋溫暖 Lo-Fi 合成樂器播放器（防破音主總線）。
 *
 * 主總線鏈路：
 * `musicGain -> lowpass(7200Hz) -> compressor(-14dB, ratio 4) -> masterGain -> destination`
 *
 * 單檔取樣載入失敗時，自動切換為「柔音正弦＋三角波包絡」後備聲部，絕不報錯。
 */

import { SCALE_NOTES } from "../data/config.js";
import { INSTRUMENT_PRESETS } from "../data/audio-presets.js";

/** 取樣檔路徑前綴。 */
const SAMPLE_BASE = "assets/audio/instruments";

/** 可採樣樂器（對應 assets/audio/instruments 既有素材）。 */
const SAMPLE_INSTRUMENTS = ["marimba", "music_box", "harp"];

/** 音符 → 頻率對照表（Hz）。 */
const NOTE_FREQ = {
    C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.0, A3: 220.0,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5
};

/**
 * 取得音符頻率。
 * @param {string} note
 * @returns {number}
 */
function freqOf(note) {
    return NOTE_FREQ[note] || 440;
}

/**
 * 建立樂器播放器。
 *
 * @param {any} audioCtx AudioContext（可為 null → 全後備合成模式）
 * @returns {any}
 */
export function createInstrumentSampler(audioCtx) {
    /** @type {Map<string, any>} */
    const buffers = new Map();
    /** @type {Map<string, boolean>} */
    const loading = new Map();
    let destroyed = false;

    let musicGain = null;
    let masterGain = null;
    let compressor = null;
    let lowpass = null;
    let muted = false;
    let masterVolume = 0.8;
    let musicVolume = 0.85;

    /**
     * 建立總線鏈路。
     * @returns {void}
     */
    function buildBus() {
        if (!audioCtx || destroyed) return;
        try {
            musicGain = audioCtx.createGain();
            musicGain.gain.value = musicVolume;

            lowpass = audioCtx.createBiquadFilter();
            lowpass.type = "lowpass";
            lowpass.frequency.value = 7200;
            lowpass.Q.value = 0.6;

            compressor = audioCtx.createDynamicsCompressor();
            compressor.threshold.value = -14;
            compressor.knee.value = 12;
            compressor.ratio.value = 4;
            compressor.attack.value = 0.004;
            compressor.release.value = 0.22;

            masterGain = audioCtx.createGain();
            masterGain.gain.value = muted ? 0 : masterVolume;

            musicGain.connect(lowpass);
            lowpass.connect(compressor);
            compressor.connect(masterGain);
            masterGain.connect(audioCtx.destination);
        } catch {
            // 建立失敗 → 退回無聲模式（後備合成亦不可用時靜默）
            musicGain = null;
            masterGain = null;
        }
    }

    buildBus();

    /**
     * 取得單檔取樣（若未載入則發起載入並回傳 null）。
     * @param {string} instrument
     * @param {string} note
     * @returns {any|null}
     */
    function getBuffer(instrument, note) {
        const key = instrument + ":" + note;
        if (buffers.has(key)) return buffers.get(key);
        if (loading.get(key)) return null;
        if (!audioCtx || !SAMPLE_INSTRUMENTS.includes(instrument)) return null;
        if (!SCALE_NOTES.includes(note)) return null;

        loading.set(key, true);
        const url = `${SAMPLE_BASE}/${instrument}/${note}.mp3`;
        fetch(url)
            .then((res) => {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.arrayBuffer();
            })
            .then((buf) => audioCtx.decodeAudioData(buf))
            .then((decoded) => {
                buffers.set(key, decoded);
                loading.set(key, false);
            })
            .catch(() => {
                // 單檔失敗 → 後備合成聲部（不報錯、不中斷）
                loading.set(key, false);
                buffers.set(key, null);
            });
        return null;
    }

    /**
     * 後備合成聲部：柔音正弦＋三角波包絡。
     * @param {string} note
     * @param {number} time
     * @param {number} velocity
     * @param {number} duration
     * @param {{ detune?: number, filterHz?: number }} [tone] 音色微調
     * @returns {void}
     */
    function synthFallback(note, time, velocity, duration, tone) {
        if (!audioCtx || !musicGain) return;
        try {
            const freq = freqOf(note);
            const osc = audioCtx.createOscillator();
            const osc2 = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const filter = audioCtx.createBiquadFilter();

            osc.type = "sine";
            osc.frequency.value = freq;
            osc2.type = "triangle";
            osc2.frequency.value = freq * 2;
            if (tone && Number.isFinite(tone.detune)) { osc.detune.value = Number(tone.detune); osc2.detune.value = Number(tone.detune); }

            filter.type = "lowpass";
            filter.frequency.value = tone && Number.isFinite(tone.filterHz) ? Number(tone.filterHz) : 2600;

            const peak = 0.16 * velocity;
            gain.gain.setValueAtTime(0.0001, time);
            gain.gain.exponentialRampToValueAtTime(peak, time + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

            osc.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(musicGain);

            osc.start(time);
            osc2.start(time);
            osc.stop(time + duration + 0.02);
            osc2.stop(time + duration + 0.02);
        } catch {
            // 合成失敗 → 靜默忽略（音樂不中斷）
        }
    }

    /**
     * 木箱鼓／柔音貝斯的合成器。
     * @param {string} note
     * @param {number} time
     * @param {number} velocity
     * @param {number} duration
     * @param {{ detune?: number, filterHz?: number }} [tone] 音色微調
     * @returns {void}
     */
    function synthPercussion(note, time, velocity, duration, tone) {
        if (!audioCtx || !musicGain) return;
        try {
            const flow = tone && Number.isFinite(tone.filterHz) ? Math.min(1200, Number(tone.filterHz)) : 900;
            if (note === "kick") {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(150, time);
                osc.frequency.exponentialRampToValueAtTime(52, time + 0.12);
                gain.gain.setValueAtTime(0.0001, time);
                gain.gain.exponentialRampToValueAtTime(0.42 * velocity, time + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.26);
                osc.connect(gain);
                gain.connect(musicGain);
                osc.start(time);
                osc.stop(time + 0.3);
                return;
            }
            if (note === "snare") {
                const noise = makeNoiseBuffer(0.18, "white");
                const src = audioCtx.createBufferSource();
                src.buffer = noise;
                const filter = audioCtx.createBiquadFilter();
                filter.type = "bandpass";
                filter.frequency.value = 1500;
                filter.Q.value = 0.8;
                const gain = audioCtx.createGain();
                gain.gain.setValueAtTime(0.0001, time);
                gain.gain.exponentialRampToValueAtTime(0.16 * velocity, time + 0.006);
                gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
                src.connect(filter);
                filter.connect(gain);
                gain.connect(musicGain);
                src.start(time);
                src.stop(time + 0.22);
                return;
            }
            if (note === "hat") {
                const noise = makeNoiseBuffer(0.07, "white");
                const src = audioCtx.createBufferSource();
                src.buffer = noise;
                const filter = audioCtx.createBiquadFilter();
                filter.type = "highpass";
                filter.frequency.value = 5200;
                const gain = audioCtx.createGain();
                gain.gain.setValueAtTime(0.0001, time);
                gain.gain.exponentialRampToValueAtTime(0.09 * velocity, time + 0.004);
                gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
                src.connect(filter);
                filter.connect(gain);
                gain.connect(musicGain);
                src.start(time);
                src.stop(time + 0.1);
                return;
            }
            // soft-bass：暖低通圓潤貝斯
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const filter = audioCtx.createBiquadFilter();
            osc.type = "triangle";
            osc.frequency.value = freqOf(note);
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(flow, time);
            filter.frequency.exponentialRampToValueAtTime(Math.max(160, flow * 0.35), time + duration);
            filter.Q.value = 1.2;
            gain.gain.setValueAtTime(0.0001, time);
            gain.gain.exponentialRampToValueAtTime(0.26 * velocity, time + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(musicGain);
            osc.start(time);
            osc.stop(time + duration + 0.05);
        } catch {
            // 忽略單次合成失敗
        }
    }

    /**
     * 建立短噪音緩衝（供刷鼓／沙錘使用）。
     * @param {number} seconds
     * @param {"white"|"pink"} kind
     * @returns {any}
     */
    function makeNoiseBuffer(seconds, kind) {
        const rate = audioCtx.sampleRate || 44100;
        const len = Math.max(1, Math.floor(rate * seconds));
        const buffer = audioCtx.createBuffer(1, len, rate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            if (kind === "pink") {
                b0 = 0.99765 * b0 + white * 0.0990460;
                b1 = 0.96300 * b1 + white * 0.2965164;
                b2 = 0.57000 * b2 + white * 1.0526913;
                data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
            } else {
                data[i] = white * 0.4;
            }
        }
        return buffer;
    }

    /**
     * 預載全部取樣（不阻塞；失敗靜默降級）。
     * @returns {Promise<void>}
     */
    async function preload() {
        if (!audioCtx) return;
        const jobs = [];
        for (const instrument of SAMPLE_INSTRUMENTS) {
            for (const note of SCALE_NOTES) {
                const key = instrument + ":" + note;
                if (buffers.has(key)) continue;
                jobs.push(
                    fetch(`${SAMPLE_BASE}/${instrument}/${note}.mp3`)
                        .then((res) => {
                            if (!res.ok) throw new Error("HTTP " + res.status);
                            return res.arrayBuffer();
                        })
                        .then((buf) => audioCtx.decodeAudioData(buf))
                        .then((decoded) => buffers.set(key, decoded))
                        .catch(() => buffers.set(key, null))
                );
            }
        }
        await Promise.all(jobs);
    }


    /** 魔法變聲：太空合成器/水晶泛音合成（8 小節，由 mixer 控制開關）。 */
    function synthMagic(note, time, velocity, duration) {
        if (!audioCtx || !musicGain) return;
        try {
            const freq = freqOf(note);
            const type = Math.random() < 0.5 ? "sawtooth" : "triangle";
            for (const [mult, peak] of [[1, 0.14], [2, 0.07], [3, 0.035]]) {
                const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain(); const filter = audioCtx.createBiquadFilter();
                osc.type = type; osc.frequency.value = freq * mult;
                filter.type = "bandpass"; filter.frequency.value = Math.min(5200, freq * mult * 2); filter.Q.value = 2.2;
                gain.gain.setValueAtTime(0.0001, time);
                gain.gain.exponentialRampToValueAtTime(peak * velocity, time + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, time + duration * 1.15);
                osc.connect(filter); filter.connect(gain); gain.connect(musicGain);
                osc.start(time); osc.stop(time + duration * 1.2 + 0.03);
            }
        } catch { /* 靜默降級 */ }
    }

    /**
     * 觸發一個音符。
     *
     * @param {string} instrument 樂器類型
     * @param {string} note 音符或打擊音
     * @param {number} [time] 排程時間（AudioContext 時間軸）
     * @param {number} [velocity] 力度 0–1
     * @param {{ magic?: boolean, timbre?: { detuneCents?: number, filterHz?: number, octaveShift?: number } }} [opts] 額外選項（魔法變聲／每隻恐龍音色微調）
     * @returns {void}
     */
    function trigger(instrument, note, time, velocity, opts) {
        const magic = Boolean(opts && opts.magic);
        const timbre = opts && opts.timbre ? opts.timbre : null;
        if (destroyed) return;
        const v = typeof velocity === "number" ? Math.min(1, Math.max(0.05, velocity)) : 0.8;
        if (!audioCtx) return;
        const at = typeof time === "number" && Number.isFinite(time) ? time : audioCtx.currentTime;
        const isPerc = note === "kick" || note === "snare" || note === "hat";
        const duration = isPerc ? 0.22 : instrument === "soft-bass" ? 0.5 : 0.75;
        // 每隻恐龍的專屬音色：八度位移＋微調音分＋濾波亮度
        const shift = timbre && Number.isFinite(timbre.octaveShift) ? Number(timbre.octaveShift) : 0;
        const playNote = shift !== 0 && !isPerc ? shiftOctave(note, shift) : note;
        const preset = INSTRUMENT_PRESETS[magic ? "magic" : instrument] || INSTRUMENT_PRESETS.marimba;
        const detune = timbre && Number.isFinite(timbre.detuneCents) ? Number(timbre.detuneCents) : preset.detune;
        const filterHz = timbre && Number.isFinite(timbre.filterHz) ? Number(timbre.filterHz) : preset.filterHz;

        if (magic && !isPerc) { synthMagic(playNote, at, v, duration * 1.3); return; }
        if (isPerc || instrument === "soft-bass") {
            synthPercussion(playNote, at, v, duration, { detune, filterHz });
            return;
        }

        const buffer = getBuffer(instrument, playNote);
        if (buffer) {
            try {
                const src = audioCtx.createBufferSource();
                src.buffer = buffer;
                if (src.detune && detune) src.detune.value = detune;
                const gain = audioCtx.createGain();
                const tone = audioCtx.createBiquadFilter();
                tone.type = "lowpass";
                tone.frequency.value = filterHz;
                gain.gain.setValueAtTime(v, at);
                src.connect(tone);
                tone.connect(gain);
                gain.connect(musicGain);
                src.start(at);
            } catch {
                synthFallback(playNote, at, v, duration, { detune, filterHz });
            }
            return;
        }
        synthFallback(playNote, at, v, duration, { detune, filterHz });
    }

    /**
     * 音符八度位移（如 C5 → C6）。
     * @param {string} note
     * @param {number} shift
     * @returns {string}
     */
    function shiftOctave(note, shift) {
        const m = /^([A-G])(\d)$/.exec(note);
        if (!m) return note;
        const oct = Math.max(1, Math.min(7, Number(m[2]) + shift));
        return m[1] + oct;
    }

    /**
     * 取得共用動態壓縮前置節點（供 toy-sfx 接入同一顆壓縮器）。
     * @returns {any} 壓縮器輸入節點（不可用時降級 masterGain 或 null）
     */
    function getCompressorInput() {
        if (compressor) return compressor;
        if (masterGain) return masterGain;
        return null;
    }

    /**
     * 平滑設定主音量。
     * @param {number} v 0–1
     * @returns {void}
     */
    function setMasterVolume(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return;
        masterVolume = Math.min(1, Math.max(0, n));
        if (masterGain && audioCtx) {
            masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, audioCtx.currentTime, 0.05);
        }
    }

    /**
     * 平滑設定樂團音量。
     * @param {number} v 0–1
     * @returns {void}
     */
    function setMusicVolume(v) {
        const n = Number(v);
        if (!Number.isFinite(n)) return;
        musicVolume = Math.min(1, Math.max(0, n));
        if (musicGain && audioCtx) {
            musicGain.gain.setTargetAtTime(musicVolume, audioCtx.currentTime, 0.05);
        }
    }

    return {
        preload,
        trigger,
        getCompressorInput,
        setMasterVolume,
        setMusicVolume,
        /**
         * @param {boolean} flag
         * @returns {void}
         */
        setMuted: (flag) => {
            muted = flag === true;
            if (masterGain && audioCtx) {
                masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, audioCtx.currentTime, 0.05);
            }
        },
        /** @returns {any} */
        getMasterNode: () => masterGain,
        /** @returns {void} */
        destroy: () => {
            destroyed = true;
            buffers.clear();
            loading.clear();
            try {
                if (musicGain) musicGain.disconnect();
                if (lowpass) lowpass.disconnect();
                if (compressor) compressor.disconnect();
                if (masterGain) masterGain.disconnect();
            } catch {
                // 忽略
            }
            musicGain = null;
            masterGain = null;
            compressor = null;
            lowpass = null;
        }
    };
}
