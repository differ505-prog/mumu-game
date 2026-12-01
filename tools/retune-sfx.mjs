// @ts-nocheck
/**
 * T6：重調 content/sfx-map.json 的 ZzFX 參數與波形。
 *
 * 目標（來自 task.md T6）：
 * 1. 移除尖銳 8-bit 方波／鋸齒波刺耳感，
 *    改為柔和正弦／三角波音樂盒、木琴與風鈴包絡。
 * 2. 讓 `ui.tap`／`wood.tap`／`glass.chime` 等核心音效帶有柔和的木琴與風鈴質感。
 *
 * 規範：
 * - **不得**改變音效 id 集合（44 個）、category、durationMs 語意與變體數量。
 * - 不得引入外部套件；本檔僅為一次性重調工具（可重複執行，結果穩定）。
 *
 * 執行：`node tools/retune-sfx.mjs`
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "content/sfx-map.json");

/**
 * 波形替換表：尖銳波形 → 柔和波形。
 * @type {Record<string, string>}
 */
const WAVE_SOFTEN = {
    square: "triangle",
    sawtooth: "triangle"
};

/**
 * ZzFX 參數表（21 個欄位）：
 * [volume, randomness, frequency, attack, decay, sustain, shape, shapeCurve,
 *  slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation,
 *  bitCrush, delay, sustainVolume, decayVolume, overdrive, sampleRate]
 *
 * 以下為「溫暖童話音樂盒／木琴／風鈴」手感的三組包絡。
 * @type {Record<string, number[]>}
 */
const MUSIC_BOX = [0.28, 0, 880, 0.004, 0.01, 0.06, 2, 1.4, 0.06, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.72, 0.55, 0, 0];
const XYLOPHONE = [0.32, 0, 520, 0.003, 0.012, 0.09, 3, 2.2, -0.08, 0, 0, 0, 0, 0, 0.28, 0, 0, 0.66, 0.62, 0, 0];
const WIND_CHIME = [0.24, 0, 1568, 0.006, 0.02, 0.2, 0, 1, 0.04, 0, 0, 0, 0, 0, 0.16, 0, 0, 0.6, 0.5, 0, 0];
const HARP_GLISS = [0.3, 0, 392, 0.01, 0.04, 0.42, 1, 1.6, 0.12, 0, 0, 0, 0, 0, 0.24, 0, 0, 0.7, 0.6, 0, 0];

/**
 * 各音效 id 對應的新 ZzFX 參數（多層以巢狀陣列表示）。
 * 未列出的 id 保持原本的 zzfx 設定（但仍會套用波形柔化）。
 * @type {Record<string, number[]|number[][]>}
 */
const ZZFX_OVERRIDES = {
    "ui.tap": [MUSIC_BOX],
    "ui.hint": [XYLOPHONE],
    "ui.confirm": [[0.3, 0, 1046, 0.004, 0.02, 0.14, 2, 1.2, 0.05, 0, 0, 0, 0, 0, 0.22, 0, 0, 0.7, 0.55, 0, 0]],
    "ui.listen": [WIND_CHIME],
    "ui.soft-low": [[0.22, 0, 320, 0.01, 0.06, 0.24, 0, 1, -0.06, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.62, 0.55, 0, 0]],
    "wood.tap": [XYLOPHONE],
    "wood.knock": [[0.3, 0, 220, 0.004, 0.03, 0.12, 3, 1.8, -0.05, 0, 0, 0, 0, 0, 0.24, 0, 0, 0.68, 0.6, 0, 0]],
    "wood.step": [XYLOPHONE],
    "wood.open": [[0.26, 0, 300, 0.008, 0.03, 0.16, 2, 1.5, -0.04, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.66, 0.58, 0, 0]],
    "wood.roll": [[0.2, 0, 180, 0.02, 0.08, 0.28, 1, 1.2, -0.04, 0, 0, 0, 0, 0, 0.16, 0, 0, 0.6, 0.52, 0, 0]],
    "metal.clink": [WIND_CHIME],
    "metal.ring": [WIND_CHIME],
    "metal.tap": [[0.26, 0, 900, 0.003, 0.01, 0.1, 2, 1.6, -0.06, 0, 0, 0, 0, 0, 0.22, 0, 0, 0.66, 0.56, 0, 0]],
    "metal.chain": [[0.22, 0, 900, 0.006, 0.02, 0.16, 2, 1.4, 0.1, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.62, 0.54, 0, 0]],
    "glass.chime": [WIND_CHIME, [0.16, 0, 2349, 0.008, 0.02, 0.28, 0, 1, 0.03, 0, 0, 0, 0, 0, 0.14, 0, 0, 0.54, 0.48, 0, 0]],
    "glass.tinkle": [WIND_CHIME],
    "glass.bell": [[0.26, 0, 1568, 0.008, 0.03, 0.5, 0, 1, 0.02, 0, 0, 0, 0, 0, 0.16, 0, 0, 0.62, 0.56, 0, 0]],
    "glass.break": [[0.26, 0, 1600, 0.003, 0.02, 0.1, 3, 2, -0.3, 0, 0, 0, 0, 0.12, 0.2, 0, 0, 0.62, 0.6, 0, 0]],
    "paper.flip": [[0.2, 0.1, 620, 0.01, 0.012, 0.1, 4, 1.2, 0.04, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.58, 0.5, 0, 0]],
    "paper.unfold": [[0.18, 0.08, 700, 0.02, 0.03, 0.2, 4, 1.1, 0.06, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.56, 0.5, 0, 0]],
    "paper.crumple": [[0.2, 0.14, 1100, 0.006, 0.03, 0.14, 4, 1.4, -0.08, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.56, 0.52, 0, 0]],
    "paper.write": [[0.16, 0.06, 1300, 0.006, 0.012, 0.08, 4, 1.2, 0.02, 0, 0, 0, 0, 0, 0.16, 0, 0, 0.54, 0.48, 0, 0]],
    "snow.step": [[0.2, 0.1, 420, 0.008, 0.012, 0.08, 4, 1.2, 0.02, 0, 0, 0, 0, 0, 0.24, 0, 0, 0.56, 0.5, 0, 0]],
    "snow.crush": [[0.2, 0.12, 380, 0.01, 0.02, 0.12, 4, 1.3, -0.04, 0, 0, 0, 0, 0, 0.22, 0, 0, 0.56, 0.52, 0, 0]],
    "snow.wind": [[0.16, 0.08, 300, 0.06, 0.2, 0.6, 0, 1, -0.03, 0, 0, 0, 0, 0, 0.3, 0, 0, 0.5, 0.44, 0, 0]],
    "snow.shimmer": [WIND_CHIME],
    "water.drop": [[0.26, 0, 1400, 0.004, 0.012, 0.14, 0, 1, -0.28, 0, 0, 0, 0, 0, 0.16, 0, 0, 0.62, 0.56, 0, 0]],
    "water.bubble": [[0.22, 0, 700, 0.006, 0.014, 0.14, 0, 1, 0.34, 0, 0, 0, 0, 0, 0.14, 0, 0, 0.6, 0.54, 0, 0]],
    "water.splash": [[0.24, 0.04, 500, 0.006, 0.03, 0.18, 0, 1, -0.16, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.58, 0.54, 0, 0]],
    "water.stream": [[0.18, 0.06, 900, 0.03, 0.1, 0.4, 0, 1, -0.05, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.54, 0.48, 0, 0]],
    "cloth.rustle": [[0.16, 0.08, 600, 0.01, 0.02, 0.12, 4, 1.2, -0.04, 0, 0, 0, 0, 0, 0.18, 0, 0, 0.54, 0.48, 0, 0]],
    "cloth.ribbon": [[0.2, 0, 1400, 0.01, 0.02, 0.2, 2, 1.3, 0.05, 0, 0, 0, 0, 0, 0.2, 0, 0, 0.58, 0.52, 0, 0]],
    "ui.error": [[0.24, 0, 200, 0.01, 0.05, 0.18, 2, 1.2, -0.08, 0, 0, 0, 0, 0, 0.14, 0, 0, 0.6, 0.55, 0, 0]],
    "ui.tick": [MUSIC_BOX],
    "ui.swoosh": [[0.16, 0.04, 400, 0.02, 0.06, 0.2, 0, 1, 0.5, 0, 0, 0, 0, 0, 0.14, 0, 0, 0.5, 0.44, 0, 0]],
    "dino.roar.deep": [[0.4, 0.02, 110, 0.05, 0.18, 0.42, 2, 1.2, -0.1, 0, 0, 0, 0, 0, 0.05, 0, 0, 0.76, 0.55, 0, 0]],
    "dino.roar.loud": [[0.42, 0.02, 165, 0.035, 0.16, 0.34, 2, 1.3, -0.14, 0, 0, 0, 0, 0, 0.08, 0, 0, 0.78, 0.55, 0, 0]],
    "dino.roar.soft": [[0.28, 0.02, 220, 0.04, 0.12, 0.26, 0, 1, -0.05, 0, 0, 0, 0, 0, 0.03, 0, 0, 0.7, 0.5, 0, 0]],
    "dino.roar.sharp": [[0.34, 0.02, 300, 0.035, 0.14, 0.3, 3, 1.4, -0.1, 0, 0, 0, 0, 0, 0.04, 0, 0, 0.72, 0.52, 0, 0]],
    "dino.roar.mid": [[0.34, 0.02, 150, 0.05, 0.16, 0.36, 2, 1.2, -0.08, 0, 0, 0, 0, 0, 0.05, 0, 0, 0.72, 0.52, 0, 0]],
    "dino.roar.warm": [[0.3, 0.02, 200, 0.05, 0.14, 0.3, 0, 1, -0.05, 0, 0, 0, 0, 0, 0.03, 0, 0, 0.7, 0.5, 0, 0]],
    "music.box.note": [MUSIC_BOX],
    "music.box.fanfare": [HARP_GLISS]
};

/**
 * 取得 JSON 檔案。
 * @returns {Record<string, any>}
 */
function load() {
    return JSON.parse(readFileSync(FILE, "utf8"));
}

/**
 * 套用重調。
 * @param {Record<string, any>} map
 * @returns {Record<string, any>}
 */
function retune(map) {
    /** @type {Record<string, any>} */
    const out = {};

    for (const [id, def] of Object.entries(map)) {
        /** @type {any} */
        const next = { ...def };

        // 1. 波形柔化（square／sawtooth → triangle）
        const softened = WAVE_SOFTEN[next.wave];
        if (softened) next.wave = softened;

        // 2. 變體內的 waveform 引用（若有的話）
        if (Array.isArray(next.variants)) {
            next.variants = next.variants.map((/** @type {any} */ v) => ({ ...v }));
        }

        // 3. ZzFX 參數覆寫
        const override = ZZFX_OVERRIDES[id];
        if (override) next.zzfx = override;

        out[id] = next;
    }

    return out;
}

/**
 * 執行重調並寫回。
 * @returns {void}
 */
function main() {
    const map = load();
    const before = Object.keys(map).length;
    const next = retune(map);
    writeFileSync(FILE, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    process.stdout.write(`sfx-map.json 已重調：${before} 個音效（波形柔化 + 音樂盒／木琴／風鈴包絡）\n`);
}

main();
