/**
 * 木木的桌角恐龍合奏團 — 核心設定與常數。
 *
 * 本檔為「資料契約唯一事實來源」：
 * - 調性（BPM / 步進網格 / 音階）
 * - 聲部色彩（對齊 `docs/DESIGN_SYSTEM.md` 10% 聲部色彩編碼）
 * - 3 生態主題 / 3 天氣 / 4 營地道具
 *
 * 純 ESM 模組，零 DOM 依賴（可在 Node 直接 import 做驗證）。
 */

/** 預設節拍速度（BPM）。 */
export const BPM_DEFAULT = 90;

/** 最低可調節拍速度（BPM）。 */
export const BPM_MIN = 75;

/** 最高可調節拍速度（BPM）。 */
export const BPM_MAX = 110;

/** 每小節步進數（4/4 拍，每拍 2 個八分音符）。 */
export const STEPS_PER_BAR = 4;

/** 每循環小節數。 */
export const BARS_PER_LOOP = 4;

/** 循環總步數（16 步 = 4 小節）。 */
export const TOTAL_STEPS = 16;

/** 舞台演奏席位數量。 */
export const STAGE_SLOTS = 6;

/**
 * C 大調五聲音階（高八度）主旋律音集合。
 * @type {readonly string[]}
 */
export const SCALE_NOTES = Object.freeze(["C5", "D5", "E5", "G5", "A5", "C6"]);

/**
 * 低音八度音集合。
 * @type {readonly string[]}
 */
export const BASS_NOTES = Object.freeze(["C3", "D3", "E3", "G3", "A3"]);

/**
 * 5 聲部色碼（對齊 DESIGN_SYSTEM.md §2）。
 * @type {Readonly<Record<string, number>>}
 */
export const ROLE_COLORS = Object.freeze({
    beat: 0xff7b72,
    bass: 0x4ade80,
    melody: 0xffd166,
    harmony: 0x38bdf8,
    sparkle: 0xc084fc
});

/**
 * 聲部鍵（固定順序，供 UI 篩選與色條使用）。
 * @type {readonly string[]}
 */
export const ROLE_KEYS = Object.freeze(["beat", "bass", "melody", "harmony", "sparkle"]);

/**
 * 生態主題定義。
 *
 * `background` 指向本地 `assets/scenes/` 素材；`palette` 為該生態的主／次／點綴色。
 *
 * @type {Readonly<Record<string, { id: string, nameKey: string, background: string, palette: { primary: number, secondary: number, accent: number, ground: number } }>>}
 */
export const THEMES = Object.freeze({
    "snow-night": Object.freeze({
        id: "snow-night",
        nameKey: "theme.snowNight",
        background: "assets/scenes/christmas.webp",
        palette: Object.freeze({ primary: 0x0c1c3e, secondary: 0x5eead4, accent: 0xe8f1fb, ground: 0xf3f8ff })
    }),
    "dino-valley": Object.freeze({
        id: "dino-valley",
        nameKey: "theme.dinoValley",
        background: "assets/scenes/valley.webp",
        palette: Object.freeze({ primary: 0x243b2e, secondary: 0xa7f3d0, accent: 0x3f624d, ground: 0xd8e6c4 })
    }),
    "crystal-bay": Object.freeze({
        id: "crystal-bay",
        nameKey: "theme.crystalBay",
        background: "assets/scenes/ice-age.webp",
        palette: Object.freeze({ primary: 0x102046, secondary: 0xc084fc, accent: 0xbae6fd, ground: 0xd9f2ff })
    })
});

/**
 * 天氣類型定義。
 * @type {Readonly<Record<string, { id: string, nameKey: string, color: number }>>}
 */
export const WEATHERS = Object.freeze({
    snow: Object.freeze({ id: "snow", nameKey: "weather.snow", color: 0xffffff }),
    aurora: Object.freeze({ id: "aurora", nameKey: "weather.aurora", color: 0x7dd3fc }),
    starfall: Object.freeze({ id: "starfall", nameKey: "weather.starfall", color: 0xfff3b0 })
});

/**
 * 營地道具定義。
 * @type {Readonly<Record<string, { id: string, nameKey: string, color: number }>>}
 */
export const PROPS = Object.freeze({
    campfire: Object.freeze({ id: "campfire", nameKey: "prop.campfire", color: 0xff9f45 }),
    "star-tree": Object.freeze({ id: "star-tree", nameKey: "prop.starTree", color: 0x8be9fd }),
    "dino-egg": Object.freeze({ id: "dino-egg", nameKey: "prop.dinoEgg", color: 0xfff0c2 }),
    lantern: Object.freeze({ id: "lantern", nameKey: "prop.lantern", color: 0xffd166 })
});

/**
 * 樂器類型（對應 24 隻恐龍的 `instrument` 欄位）。
 * @type {readonly string[]}
 */
export const INSTRUMENTS = Object.freeze(["wood-drum", "soft-bass", "marimba", "harp", "music_box"]);

/**
 * 體型類型（對應 24 隻恐龍的 `bodyType` 欄位）。
 * @type {readonly string[]}
 */
export const BODY_TYPES = Object.freeze([
    "mumu", "triceratops", "stego", "brachio", "rex", "ptera", "penguin", "seal", "mushroom", "cloud"
]);

/**
 * 稀有度排序（用於食譜引誘時挑選最稀有目標）。
 * @type {Readonly<Record<string, number>>}
 */
export const RARITY_WEIGHT = Object.freeze({ common: 1, rare: 2, legendary: 3 });

/**
 * 角色身體描邊色（統一繪本風）。
 */
export const INK_COLOR = 0x2d1e15;

/**
 * 把 BPM 夾在合法區間內。
 * @param {number} bpm
 * @returns {number}
 */
export function clampBpm(bpm) {
    const n = Number(bpm);
    if (!Number.isFinite(n)) return BPM_DEFAULT;
    return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n)));
}

/**
 * 取得生態主題定義，未知 id 回退預設主題。
 * @param {string} themeId
 * @returns {{ id: string, nameKey: string, background: string, palette: { primary: number, secondary: number, accent: number, ground: number } }}
 */
export function getTheme(themeId) {
    return THEMES[themeId] || THEMES["snow-night"];
}

/**
 * 取得天氣定義，未知 id 回退降雪。
 * @param {string} weatherId
 * @returns {{ id: string, nameKey: string, color: number }}
 */
export function getWeather(weatherId) {
    return WEATHERS[weatherId] || WEATHERS.snow;
}

/**
 * 取得道具定義，未知 id 回退營火。
 * @param {string} propId
 * @returns {{ id: string, nameKey: string, color: number }}
 */
export function getProp(propId) {
    return PROPS[propId] || PROPS.campfire;
}
