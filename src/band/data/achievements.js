/**
 * 木木的桌角恐龍合奏團 — 兒童向 Steam 成就清單。
 *
 * 匯出契約：
 * - `ACHIEVEMENTS`：長度嚴格為 28 的唯讀陣列。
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

/** 28 項純兒童成就（故事節點、收集、軟糖、變裝與派對里程碑）。 */
export const ACHIEVEMENTS = Object.freeze([
    make("first-dong", "ach.first-dong.title", "ach.first-dong.desc", "note", (s) => num(s, "notesPlayed") >= 1),
    make("first-note", "ach.first-note.title", "ach.first-note.desc", "note", (s) => num(s, "notesPlayed") >= 16),
    make("full-band", "ach.full-band.title", "ach.full-band.desc", "band", (s) => num(s, "maxBandSize") >= 4),
    make("little-spotlight", "ach.little-spotlight.title", "ach.little-spotlight.desc", "solo", (s) => num(s, "soloCount") >= 1),
    make("combo-10", "ach.combo-10.title", "ach.combo-10.desc", "combo", (s) => num(s, "bestCombo") >= 10),
    make("perfect-10", "ach.perfect-10.title", "ach.perfect-10.desc", "star", (s) => num(s, "perfectHits") >= 10),
    make("theme-explorer", "ach.theme-explorer.title", "ach.theme-explorer.desc", "theme", (s) => num(s, "themesUsed") >= 3),
    make("weather-watcher", "ach.weather-watcher.title", "ach.weather-watcher.desc", "weather", (s) => num(s, "weathersUsed") >= 3),
    make("prop-keeper", "ach.prop-keeper.title", "ach.prop-keeper.desc", "prop", (s) => num(s, "propsUsed") >= 4),
    make("campfire-jam-6", "ach.campfire-jam-6.title", "ach.campfire-jam-6.desc", "fire", (s) => num(s, "unlockedCount") >= 6),
    make("aurora-float-12", "ach.aurora-float-12.title", "ach.aurora-float-12.desc", "aurora", (s) => num(s, "unlockedCount") >= 12),
    make("spotlight-relay-18", "ach.spotlight-relay-18.title", "ach.spotlight-relay-18.desc", "solo", (s) => num(s, "unlockedCount") >= 18),
    make("aurora-chorus-24", "ach.aurora-chorus-24.title", "ach.aurora-chorus-24.desc", "band", (s) => num(s, "unlockedCount") >= 24),
    make("codex-3", "ach.codex-3.title", "ach.codex-3.desc", "dino", (s) => num(s, "unlockedCount") >= 3),
    make("codex-10", "ach.codex-10.title", "ach.codex-10.desc", "dino", (s) => num(s, "unlockedCount") >= 10),
    make("rare-hatch", "ach.rare-hatch.title", "ach.rare-hatch.desc", "egg", (s) => num(s, "rareHatches") >= 1),
    make("legendary-hatch", "ach.legendary-hatch.title", "ach.legendary-hatch.desc", "egg", (s) => num(s, "legendaryHatches") >= 1),
    make("first-candy", "ach.first-candy.title", "ach.first-candy.desc", "candy", (s) => num(s, "candiesFed") >= 1),
    make("star-patissier-10", "ach.star-patissier-10.title", "ach.star-patissier-10.desc", "candy", (s) => num(s, "candiesFed") >= 10),
    make("magic-eight", "ach.magic-eight.title", "ach.magic-eight.desc", "sparkle", (s) => num(s, "magicBars") >= 8),
    make("hat-stylist-6", "ach.hat-stylist-6.title", "ach.hat-stylist-6.desc", "hat", (s) => num(s, "hatsChanged") >= 6),
    make("first-hat", "ach.first-hat.title", "ach.first-hat.desc", "hat", (s) => num(s, "hatsChanged") >= 1),
    make("campfire-keeper", "ach.campfire-keeper.title", "ach.campfire-keeper.desc", "fire", (s) => num(s, "campfireMinutes") >= 5),
    make("aurora-listener", "ach.aurora-listener.title", "ach.aurora-listener.desc", "aurora", (s) => num(s, "auroraMinutes") >= 5),
    make("egg-watcher", "ach.egg-watcher.title", "ach.egg-watcher.desc", "egg", (s) => num(s, "eggMinutes") >= 5),
    make("encore", "ach.encore.title", "ach.encore.desc", "band", (s) => num(s, "encoreCount") >= 1),
    make("shuffle-master", "ach.shuffle-master.title", "ach.shuffle-master.desc", "shuffle", (s) => num(s, "shuffleCount") >= 5),
    make("night-owl", "ach.night-owl.title", "ach.night-owl.desc", "moon", (s) => num(s, "nightMinutes") >= 10)
]);

/**
 * 依 id 取得成就。
 * @param {string} id
 * @returns {any|null}
 */
export function getAchievementById(id) {
    return ACHIEVEMENTS.find((a) => a.id === id) || null;
}
