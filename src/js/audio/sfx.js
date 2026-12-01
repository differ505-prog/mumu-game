/**
 * 音效系統 — 44 個材質音效，全部由 Web Audio 合成（無外部音檔依賴）。
 *
 * 為何合成而非取樣：
 * - 零資產體積（離線快取小）
 * - 音高與包絡可依語速調整（對聽覺辨識遊戲尤其重要）
 * - 不需處理音檔授權
 *
 * B1：導入 ZzFX（`src/vendor/zzfx.js`）提供**多層質感合成**：
 * - `content/sfx-map.json` 的音效定義若帶有 `zzfx` 參數陣列，
 *   即改以 ZzFX 合成（具備噪音包絡／顫音／FM 泛音／濾波质感），
 *   並輸出到 `bus("sfx")`。
 * - `zzfx` 可為單一參數陣列 `[...20]`（單層），
 *   或多層參數陣列 `[[...], [...]]`（泛音堆疊，音色更厚實）。
 * - 沒有 `zzfx` 欄位時維持原有單振盪器路徑（向後相容 fallback）。
 */

import { bus, context, ensureAudio } from "./mixer.js";
import { ZZFX } from "../../vendor/zzfx.js";

/** @type {Record<string, any>} */
let sfxMap = {};

/**
 * 載入音效定義。
 * @param {any} data
 */
export function setSfxMap(data) {
    sfxMap = data || {};
}

/**
 * 音效分類清單。
 * @param {string} category
 * @returns {string[]}
 */
export function sfxIdsByCategory(category) {
    return Object.keys(sfxMap).filter((id) => sfxMap[id].category === category);
}

/**
 * 以確定性隨機取變體（同一 seed 結果一致）。
 * @param {string[]} variants
 * @param {number} seed
 */
function pickVariant(variants, seed) {
    if (!variants.length) return null;
    const idx = Math.abs(Math.floor(seed)) % variants.length;
    return variants[idx];
}

/**
 * 播放音效。
 *
 * 優先路徑：ZzFX 多層質感合成（有 `zzfx` 參數時）。
 * 降級路徑：原生單振盪器 + BiquadFilter（無 `zzfx` 參數時）。
 *
 * @param {string} id
 * @param {{ seed?: number, rate?: number }} [opts]
 * @returns {void}
 */
export function playSfx(id, opts = {}) {
    const def = sfxMap[id];
    if (!def) return;

    const ctx = context() || ensureAudio();
    if (!ctx) return;

    const dest = bus("sfx");
    if (!dest) return;

    const variant = /** @type {any} */ (pickVariant(def.variants || [], opts.seed ?? Math.floor(Math.random() * 1000)));
    if (!variant) return;

    // B1：ZzFX 質感路徑
    if (Array.isArray(def.zzfx) && def.zzfx.length) {
        if (playZzfx(def.zzfx, dest, opts)) return;
        // ZzFX 失敗 → 落到下方原生路徑
    }

    const now = ctx.currentTime;
    const dur = (def.durationMs || 120) / 1000;
    const rate = opts.rate ?? 1;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = def.wave || "sine";
    const baseFreq = (variant.freq ?? def.freq ?? 440) * rate;
    const endFreq = variant.freqEnd ?? def.freqEnd ?? baseFreq;
    osc.frequency.setValueAtTime(baseFreq, now);
    if (endFreq !== baseFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }

    filter.type = variant.filterType || def.filterType || "lowpass";
    filter.frequency.value = variant.filterFreq ?? def.filterFreq ?? 8000;

    const peak = Math.pow(10, (def.gainDb ?? -6) / 20);
    const attack = variant.attack ?? 0.005;
    const release = variant.release ?? dur * 0.8;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + release);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(now);
    osc.stop(now + attack + release + 0.05);
}

/**
 * 以 ZzFX 合成並播放質感音效。
 *
 * `params` 格式：
 * - `number[]` → 單層（ZzFX 的 20 個參數）
 * - `number[][]` → 多層泛音堆疊（每層各自合成後混合）
 *
 * 音量換算：ZzFX 的 volume 為 0~1 線性值，此處依 `gainDb` 換算為峰值比例，
 * 再乘上 ZzFX 全域 volume（0.3）避免刺耳。
 *
 * @param {number[]|number[][]} params ZzFX 參數
 * @param {AudioNode} dest 目標 bus
 * @param {{ rate?: number }} [opts]
 * @returns {boolean} 是否成功播放
 */
function playZzfx(params, dest, opts) {
    try {
        const layers = /** @type {number[][]} */ (Array.isArray(params[0]) ? params : [params]);
        const ctx = context();
        if (!ctx) return false;

        // 將 mixer 的 bus 設為 ZzFX 的輸出目標（取代 ctx.destination）
        ZZFX.destination = dest;
        ZZFX.audioContext = ctx;
        // 依 rate 調整音高（playSamples 的 rate 參數）
        const rate = opts?.rate ?? 1;
        for (const layer of layers) {
            if (!Array.isArray(layer) || !layer.length) continue;
            ZZFX.playSamples([ZZFX.buildSamples(...layer)], 1, rate, 0, false);
        }
        return true;
    } catch (err) {
        // ZzFX 不可用（無 Web Audio／語法異常）→ 靜默降級
        void err;
        return false;
    }
}

/**
 * 播放恐龍吼聲，依音色參數選擇對應音效。
 * @param {string} roar deep | loud | soft | sharp | mid | warm
 */
export function playDinoRoar(roar = "mid") {
    playSfx(`dino.roar.${roar}`, { seed: roar.length });
}

/**
 * 播放多諧波鈴聲。
 * @param {number[]} freqs
 * @param {number} dur
 * @param {number} gainDb
 */
export function playChord(freqs, dur = 0.6, gainDb = -8) {
    const ctx = context() || ensureAudio();
    const dest = bus("sfx");
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const peak = Math.pow(10, gainDb / 20);

    for (const f of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.05);
    }
}

/**
 * 播放純音（音高辨識玩法用）。
 * @param {number} hz
 * @param {number} durationMs
 * @param {number} [gainDb]
 */
export function playTone(hz, durationMs = 400, gainDb = -6) {
    const ctx = context() || ensureAudio();
    const dest = bus("sfx");
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const dur = durationMs / 1000;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = hz;
    const peak = Math.pow(10, gainDb / 20);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    gain.gain.setValueAtTime(peak, now + dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);
}

/**
 * 播放節拍（節奏玩法用）。
 * @param {number} [durationMs]
 */
export function playBeat(durationMs = 120) {
    playSfx("ui.tap", { seed: Math.floor(Math.random() * 1000), rate: 0.9 });
    playTone(160, durationMs, -12);
}

/**
 * T6：溫暖五聲音階（木琴質感）—— 選項索引 0..4 對應 C5 / D5 / E5 / G5 / A5。
 *
 * 幼兒點擊答案鈕時即刻回饋一個柔和木琴音，
 * 讓「按鈕位置」與「音高」建立 1:1 對應，輔助聽覺辨識。
 *
 * 設計約束：
 * - 純粹以 Web Audio 合成（不依賴 sfx-map，離線可用、零資產）。
 * - 柔和正弦＋三角泛音包絡（指數衰減），無尖銳起音。
 * - 音階超出 0..4 時以模 5 取值，確保任何索引都有合法音高。
 *
 * @param {number} index 選項索引（0..4）
 * @returns {void}
 */
export function playNoteTap(index = 0) {
    const ctx = context() || ensureAudio();
    const dest = bus("sfx");
    if (!ctx || !dest) return;

    // 溫暖五聲音階（C5 大調五聲）：C5 D5 E5 G5 A5
    const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0];
    const idx = Number.isFinite(index) ? Math.abs(Math.trunc(index)) % PENTATONIC.length : 0;
    const hz = PENTATONIC[idx];

    const now = ctx.currentTime;
    const dur = 0.42;
    const peak = Math.pow(10, -12 / 20);

    // 主音（正弦，木琴基音）
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    // 木琴感：快速起音、緩慢指數衰減
    gain.gain.exponentialRampToValueAtTime(peak * 0.42, now + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 5200;
    filter.Q.value = 0.6;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);

    // 泛音層（三角波，音量極低 → 只帶一點「琴弦」光澤）
    const harm = ctx.createOscillator();
    const harmGain = ctx.createGain();
    harm.type = "triangle";
    harm.frequency.setValueAtTime(hz * 2, now);
    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.exponentialRampToValueAtTime(peak * 0.16, now + 0.006);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.5);
    harm.connect(harmGain);
    harmGain.connect(dest);
    harm.start(now);
    harm.stop(now + dur * 0.5 + 0.05);
}

/**
 * T6：過關暖心豎琴琶音（warm fanfare）。
 *
 * 以 C 大調琶音（C5 E5 G5 C6）疊加柔和高音鋸齒（實為三角波近似），
 * 每音相隔 110ms，形成向上攀升的暖心感；最後一音加上輕微光澤泛音。
 *
 * 降級：無 Web Audio 環境時靜默返回（不得拋錯）。
 *
 * @returns {void}
 */
export function playWarmFanfare() {
    const ctx = context() || ensureAudio();
    const dest = bus("sfx");
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    // C5 E5 G5 C6 —— 豎琴琶音
    const ARP = [523.25, 659.25, 783.99, 1046.5];
    const step = 0.11;
    const peak = Math.pow(10, -13 / 20);

    for (let i = 0; i < ARP.length; i += 1) {
        const start = now + i * step;
        const dur = i === ARP.length - 1 ? 0.9 : 0.42;
        const hz = ARP[i];

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(hz, start);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(3400, start);
        filter.frequency.exponentialRampToValueAtTime(6200, start + 0.12);
        filter.Q.value = 0.5;

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(peak * 0.4, start + dur * 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        osc.start(start);
        osc.stop(start + dur + 0.05);
    }
}
