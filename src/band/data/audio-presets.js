/**
 * 音樂、音色包絡與擬音配方純資料模組（零 DOM／零 WebAudio 依賴）。
 *
 * 供 `sampler.js`、`toy-sfx.js`、`ambience.js` 讀取；
 * Node 單測可直接 `import` 檢驗，不需瀏覽器環境。
 *
 * 匯出：
 * - `INSTRUMENT_PRESETS`：5 種樂器＋魔法音色的 ADSR／濾波參數
 * - `SFX_PRESETS`：15 種玩具擬音的音高／包絡配方
 * - `AMBIENCE_MIX`：3 生態 × 3 天氣的火／雪／雨混音增益表
 */

/**
 * 樂器音色預設。
 * `attack`／`decay`／`sustain`／`release` 單位為秒；
 * `filterHz` 為低通截止；`detune` 為微調音分。
 * @type {Readonly<Record<string, Readonly<Record<string, number>>>>}
 */
export const INSTRUMENT_PRESETS = Object.freeze({
    "wood-drum": Object.freeze({ attack: 0.004, decay: 0.1, sustain: 0.02, release: 0.14, filterHz: 2400, detune: 0, gain: 0.95 }),
    "soft-bass": Object.freeze({ attack: 0.02, decay: 0.18, sustain: 0.35, release: 0.22, filterHz: 820, detune: 0, gain: 0.85 }),
    marimba: Object.freeze({ attack: 0.006, decay: 0.22, sustain: 0.04, release: 0.3, filterHz: 3200, detune: 0, gain: 0.9 }),
    harp: Object.freeze({ attack: 0.012, decay: 0.3, sustain: 0.1, release: 0.45, filterHz: 4200, detune: 0, gain: 0.8 }),
    music_box: Object.freeze({ attack: 0.004, decay: 0.26, sustain: 0.02, release: 0.38, filterHz: 5200, detune: 6, gain: 0.72 }),
    magic: Object.freeze({ attack: 0.02, decay: 0.3, sustain: 0.16, release: 0.5, filterHz: 4800, detune: 0, gain: 0.7 })
});

/**
 * 擬音配方：`notes` 為 `[頻率, 起始偏移秒, 長度秒, 波形, 峰值]`，
 * `noise` 為 `[起始偏移秒, 長度秒, 帶通中心頻率, 峰值]`。
 * @type {Readonly<Record<string, Readonly<any>>>}
 */
export const SFX_PRESETS = Object.freeze({
    giggle: Object.freeze({ notes: Object.freeze([[660, 0.01, 0.09, "sine", 0.16], [760, 0.1, 0.09, "sine", 0.14], [700, 0.19, 0.12, "triangle", 0.12]]) }),
    boing: Object.freeze({ notes: Object.freeze([[220, 0.01, 0.22, "triangle", 0.2], [330, 0.05, 0.18, "sine", 0.1]]) }),
    hatPop: Object.freeze({ notes: Object.freeze([[880, 0.005, 0.12, "sine", 0.18]]), noise: Object.freeze([[0.005, 0.05, 2400, 0.16]]) }),
    eggCrack: Object.freeze({ notes: Object.freeze([[720, 0.025, 0.1, "triangle", 0.08]]), noise: Object.freeze([[0.005, 0.04, 3200, 0.2], [0.065, 0.05, 2600, 0.16], [0.135, 0.06, 2000, 0.12]]) }),
    hatchFanfare: Object.freeze({ chord: Object.freeze([261.63, 329.63, 392.0, 440.0, 523.25]), step: 0.07, noteLen: 0.32, peak: 0.12 }),
    starDing: Object.freeze({ peak: 0.16, overtone: 0.06, len: 0.24 }),
    propChime: Object.freeze({ campfire: 392, tree: 1046.5, egg: 587.33, lantern: 880, sky: 1046.5, len: 0.18 }),
    whirlwind: Object.freeze({ fromHz: 400, toHz: 2600, len: 1.05, peak: 0.22 }),
    heartbeat: Object.freeze({ notes: Object.freeze([[72, 0.01, 0.18, "sine", 0.3], [68, 0.29, 0.16, "sine", 0.24], [72, 0.86, 0.18, "sine", 0.28]]) }),
    slideWhistle: Object.freeze({ low: 340, high: 980, len: 0.32, peak: 0.12 }),
    thump: Object.freeze({ notes: Object.freeze([[150, 0.005, 0.2, "sine", 0.28]]), noise: Object.freeze([[0.005, 0.05, 500, 0.08]]) }),
    shiver: Object.freeze({ bursts: 6, gap: 0.07, len: 0.03, centerHz: 3200, peak: 0.1 }),
    snore: Object.freeze({ notes: Object.freeze([[180, 0.01, 0.35, "triangle", 0.1], [165, 0.46, 0.3, "triangle", 0.08]]) }),
    gulp: Object.freeze({ low: Object.freeze([261.63, 293.66, 329.63, 392.0]), high: Object.freeze([523.25, 587.33, 659.25, 783.99]), len: 0.14, peak: 0.16 }),
    fireworkPop: Object.freeze({ notes: Object.freeze([[523.25, 0.055, 0.3, "sine", 0.12], [783.99, 0.125, 0.35, "sine", 0.1], [329.63, 0.205, 0.4, "triangle", 0.08]]), noise: Object.freeze([[0.005, 0.12, 1800, 0.14]]) })
});

/**
 * 環境音混音表：`[fire, snow, rain]` 相對增益。
 * 依 3 生態 × 3 天氣給出不同氛圍權重。
 * @type {Readonly<Record<string, Readonly<Record<string, ReadonlyArray<number>>>>>}
 */
export const AMBIENCE_MIX = Object.freeze({
    "snow-night": Object.freeze({
        snow: Object.freeze([0.5, 0.4, 0.3]),
        aurora: Object.freeze([0.45, 0.25, 0.25]),
        starfall: Object.freeze([0.4, 0.35, 0.2])
    }),
    "dino-valley": Object.freeze({
        snow: Object.freeze([0.55, 0.15, 0.35]),
        aurora: Object.freeze([0.6, 0.1, 0.25]),
        starfall: Object.freeze([0.5, 0.2, 0.25])
    }),
    "crystal-bay": Object.freeze({
        snow: Object.freeze([0.3, 0.35, 0.5]),
        aurora: Object.freeze([0.35, 0.2, 0.45]),
        starfall: Object.freeze([0.3, 0.3, 0.4])
    })
});

/**
 * 取得指定場景／天氣的三通道音量。
 * @param {string} themeId
 * @param {string} weatherId
 * @returns {{ fire: number, snow: number, rain: number }}
 */
export function getAmbienceMix(themeId, weatherId) {
    const theme = AMBIENCE_MIX[themeId] || AMBIENCE_MIX["snow-night"];
    const mix = theme[weatherId] || theme.snow;
    return { fire: mix[0], snow: mix[1], rain: mix[2] };
}
