/**
 * G1–G7 遊戲共用常數。
 *
 * 集中管理素材路徑、場景尺寸與色彩 token，確保：
 * - 素材路徑唯一來源（BootScene 預載與 Service Worker 預快取皆引用同一份）
 * - 全專案零 CDN、零外部字型
 */

/** 遊戲邏輯解析度基準（Phaser 以 RESIZE 模式實際佔滿視窗）。 */
export const VIEW = {
    /** 設計基準寬（桌機 1280）。 */
    DESIGN_WIDTH: 1280,
    /** 設計基準高（桌機 800）。 */
    DESIGN_HEIGHT: 800,
    /** 世界寬度（2400px 橫向冒險）。 */
    WORLD_WIDTH: 2400,
    /** 世界高度。 */
    WORLD_HEIGHT: 800,
    /** 雪地基準線（Y 軸），角色站立面。 */
    GROUND_Y: 620
};

/** 色彩 token（與 CSS `src/styles/game.css` 對應）。 */
export const COLOR = {
    NIGHT: 0x0a1a3c,
    DEEP_NIGHT: 0x050c1e,
    SKY: 0x16294f,
    SNOW: 0xf3f8ff,
    SNOW_SHADOW: 0xd8e6f7,
    WARM: 0xf1c40f,
    WARM_DEEP: 0xb8860b,
    INK: 0x1b2440,
    CREAM: 0xfdfaf2,
    AURORA_1: 0x5ce1a6,
    AURORA_2: 0x63b3ff,
    AURORA_3: 0xc77dff,
    STAR: 0xfff3b0,
    BELL: 0xffd75e
};

/** 系統圓體字型堆疊（Phaser 文字使用；零外部字型請求）。 */
export const FONT_STACK = '"PingFang TC", "Hiragino Sans TC", "Noto Sans TC", "Microsoft JhengHei", "Heiti TC", system-ui, sans-serif';

/**
 * Phaser Text style 字型字串（Phaser 只接受單一字型名或含空格的完整字型堆疊）。
 *
 * 註：文字顏色由 Phaser Text style 的 `color` 欄位另行指定，
 * 故本函式不接收顏色參數。
 *
 * @param {number} size 字級（px）
 * @param {"normal"|"bold"} [weight] 字重
 * @returns {string}
 */
export function font(size, weight = "bold") {
    return `${weight} ${size}px ${FONT_STACK}`;
}

/** 場景背景素材（手繪繪本，全本地）。 */
export const SCENE_ART = {
    christmas: "./assets/scenes/christmas.webp",
    valley: "./assets/scenes/valley.webp",
    "ice-age": "./assets/scenes/ice-age.webp"
};

/** 精靈素材（透明去背 PNG，全本地）。 */
export const SPRITES = {
    mumu: "./assets/game/sprites/mumu.png",
    triceratops: "./assets/game/sprites/triceratops.png",
    mushroom: "./assets/game/sprites/critter-mushroom.png",
    seal: "./assets/game/sprites/critter-seal.png",
    penguin: "./assets/game/sprites/critter-penguin.png",
    tree: "./assets/game/sprites/prop-tree.png",
    bell: "./assets/game/sprites/prop-bell.png",
    egg: "./assets/game/sprites/prop-egg.png",
    star: "./assets/game/sprites/prop-star.png",
    note: "./assets/game/sprites/prop-note.png"
};

/** 真實錄製樂器（Howler.js 播放）。 */
export const INSTRUMENTS = ["marimba", "music_box", "harp"];

/** 五聲音階音符（音名 → 對應音檔）。 */
export const NOTES = ["C5", "D5", "E5", "G5", "A5", "C6"];

/**
 * 樂器音檔路徑。
 * @param {string} inst 樂器（marimba / music_box / harp）
 * @param {string} note 音符（C5 / D5 / E5 / G5 / A5 / C6）
 * @returns {string}
 */
export function instrumentSrc(inst, note) {
    return `./assets/audio/instruments/${inst}/${note}.mp3`;
}
