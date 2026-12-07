/**
 * 木木的桌角恐龍合奏團 — 30 項 Steam 成就清單。
 *
 * 匯出契約：
 * - `ACHIEVEMENTS`：長度嚴格為 30 的唯讀陣列。
 * - 每項成就格式：`{ id, titleKey, descKey, iconKind, check(stats) }`。
 * - `check(stats)` 為純函式，接收統計快照並回傳布林值。
 *
 * 統計欄位定義見 `src/band/systems/achievement-tracker.js`。
 */

/** @typedef {Record<string, number>} BandStats 成就統計快照。 */

/**
 * 取得統計數值（缺值視為 0）。
 * @param {BandStats} stats
 * @param {string} key
 * @returns {number}
 */
function num(stats, key) {
    const n = Number(stats ? stats[key] : 0);
    return Number.isFinite(n) ? n : 0;
}

/**
 * 建立成就物件。
 * @param {string} id
 * @param {string} titleKey
 * @param {string} descKey
 * @param {string} iconKind
 * @param {(stats: BandStats) => boolean} check
 * @returns {{ id: string, titleKey: string, descKey: string, iconKind: string, check: (stats: BandStats) => boolean }}
 */
function make(id, titleKey, descKey, iconKind, check) {
    return { id, titleKey, descKey, iconKind, check };
}

/** 30 項成就（涵蓋合奏、收集、番茄鐘、流星抓拍、分享碼、彩蛋與全圖鑑里程碑）。 */
export const ACHIEVEMENTS = Object.freeze([
    make("first-note", "ach.first-note.title", "ach.first-note.desc", "note", (s) => num(s, "notesPlayed") >= 1),
    make("full-band", "ach.full-band.title", "ach.full-band.desc", "band", (s) => num(s, "maxBandSize") >= 4),
    make("solo", "ach.solo.title", "ach.solo.desc", "solo", (s) => num(s, "soloCount") >= 1),
    make("thousand-stardust", "ach.thousand-stardust.title", "ach.thousand-stardust.desc", "dust", (s) => num(s, "stardust") >= 1000),
    make("ten-pomodoros", "ach.ten-pomodoros.title", "ach.ten-pomodoros.desc", "timer", (s) => num(s, "pomodorosDone") >= 10),
    make("hour-focus", "ach.hour-focus.title", "ach.hour-focus.desc", "clock", (s) => num(s, "focusMinutes") >= 60),
    make("combo-10", "ach.combo-10.title", "ach.combo-10.desc", "combo", (s) => num(s, "bestCombo") >= 10),
    make("perfect-10", "ach.perfect-10.title", "ach.perfect-10.desc", "star", (s) => num(s, "perfectHits") >= 10),
    make("theme-explorer", "ach.theme-explorer.title", "ach.theme-explorer.desc", "theme", (s) => num(s, "themesUsed") >= 3),
    make("weather-watcher", "ach.weather-watcher.title", "ach.weather-watcher.desc", "weather", (s) => num(s, "weathersUsed") >= 3),
    make("prop-keeper", "ach.prop-keeper.title", "ach.prop-keeper.desc", "prop", (s) => num(s, "propsUsed") >= 4),
    make("half-codex", "ach.half-codex.title", "ach.half-codex.desc", "codex", (s) => num(s, "unlockedCount") >= 12),
    make("full-codex", "ach.full-codex.title", "ach.full-codex.desc", "codex", (s) => num(s, "unlockedCount") >= 24),
    make("share-first", "ach.share-first.title", "ach.share-first.desc", "share", (s) => num(s, "shareCount") >= 1),
    make("import-first", "ach.import-first.title", "ach.import-first.desc", "import", (s) => num(s, "importCount") >= 1),
    make("codex-3", "ach.codex-3.title", "ach.codex-3.desc", "dino", (s) => num(s, "unlockedCount") >= 3),
    make("codex-10", "ach.codex-10.title", "ach.codex-10.desc", "dino", (s) => num(s, "unlockedCount") >= 10),
    make("rare-hatch", "ach.rare-hatch.title", "ach.rare-hatch.desc", "egg", (s) => num(s, "rareHatches") >= 1),
    make("legendary-hatch", "ach.legendary-hatch.title", "ach.legendary-hatch.desc", "egg", (s) => num(s, "legendaryHatches") >= 1),
    make("egg-builder", "ach.egg-builder.title", "ach.egg-builder.desc", "egg", (s) => num(s, "eggBuilderCount") >= 1),
    make("tempo-mix", "ach.tempo-mix.title", "ach.tempo-mix.desc", "tempo", (s) => num(s, "bpmChangeCount") >= 10),
    make("night-owl", "ach.night-owl.title", "ach.night-owl.desc", "moon", (s) => num(s, "nightMinutes") >= 30),
    make("shuffle-master", "ach.shuffle-master.title", "ach.shuffle-master.desc", "shuffle", (s) => num(s, "shuffleCount") >= 25),
    make("campfire-keeper", "ach.campfire-keeper.title", "ach.campfire-keeper.desc", "fire", (s) => num(s, "campfireMinutes") >= 20),
    make("aurora-listener", "ach.aurora-listener.title", "ach.aurora-listener.desc", "aurora", (s) => num(s, "auroraMinutes") >= 20),
    make("egg-watcher", "ach.egg-watcher.title", "ach.egg-watcher.desc", "egg", (s) => num(s, "eggMinutes") >= 20),
    make("codex-18", "ach.codex-18.title", "ach.codex-18.desc", "dino", (s) => num(s, "unlockedCount") >= 18),
    make("codex-21", "ach.codex-21.title", "ach.codex-21.desc", "dino", (s) => num(s, "unlockedCount") >= 21),
    make("encore", "ach.encore.title", "ach.encore.desc", "band", (s) => num(s, "encoreCount") >= 1),
    make("stardust-5000", "ach.stardust-5000.title", "ach.stardust-5000.desc", "dust", (s) => num(s, "stardust") >= 5000)
]);

/**
 * 依 id 取得成就。
 * @param {string} id
 * @returns {any|null}
 */
export function getAchievementById(id) {
    return ACHIEVEMENTS.find((a) => a.id === id) || null;
}
