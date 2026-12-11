/**
 * 24 隻星聲恐龍圖鑑資料庫。
 *
 * 每隻恐龍的 `pattern` 長度嚴格為 16（對齊 `TOTAL_STEPS`），
 * 元素為 `null`（休止）或合法音符／打擊音名稱。
 *
 * `recipe` 為「食譜式引誘」條件；所有配方皆可由
 * 3 生態 × 3 天氣 × 4 道具 × 5 聲部的既有組合達成，無死鎖。
 */

import { TOTAL_STEPS } from "./config.js";

/**
 * 建立 16 步 pattern 陣列。
 * @param {Array<[number, string]>} pairs
 * @returns {(string|null)[]}
 */
function steps(pairs) {
    /** @type {(string|null)[]} */
    const arr = new Array(TOTAL_STEPS).fill(null);
    for (const [s, n] of pairs) {
        arr[s] = n;
    }
    return arr;
}

/**
 * 恐龍定義規格表（供 builder 展開為完整資料物件）。
 * @type {ReadonlyArray<any>}
 */
const SPECS = [
    // ── 預設解鎖 3 隻新手龍（melody / beat / bass）──
    {
        id: "mumu-marimba", role: "melody", instrument: "marimba", bodyType: "mumu",
        pattern: steps([[0, "C5"], [2, "E5"], [4, "G5"], [6, "A5"], [8, "G5"], [10, "E5"], [12, "D5"], [14, "C5"]]),
        palette: { primary: 0x8fd3f4, secondary: 0x4a9d5f, accent: 0xffd166, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: true, recipe: null
    },
    {
        id: "mumu-drum", role: "beat", instrument: "wood-drum", bodyType: "mumu",
        pattern: steps([[0, "kick"], [4, "kick"], [8, "kick"], [12, "kick"], [2, "hat"], [6, "hat"], [10, "hat"], [14, "hat"]]),
        palette: { primary: 0x8fd3f4, secondary: 0x4a9d5f, accent: 0xff7b72, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: true, recipe: null
    },
    {
        id: "pocket-bass", role: "bass", instrument: "soft-bass", bodyType: "mumu",
        pattern: steps([[0, "C3"], [6, "E3"], [8, "G3"], [14, "C3"]]),
        palette: { primary: 0xa9d6e5, secondary: 0x5a6b7a, accent: 0x4ade80, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: true, recipe: null
    },
    {
        id: "cloud-harp", role: "harmony", instrument: "harp", bodyType: "cloud",
        pattern: steps([[0, "C5"], [3, "G5"], [6, "E5"], [8, "A5"], [11, "G5"], [14, "C6"]]),
        palette: { primary: 0xdfe9fb, secondary: 0x8be9fd, accent: 0x38bdf8, belly: 0xffffff },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "snow", prop: "campfire", requiredRoles: ["melody"], minSlots: 1 }
    },
    {
        id: "star-bell", role: "sparkle", instrument: "music_box", bodyType: "penguin",
        pattern: steps([[5, "C6"], [9, "A5"], [13, "G5"]]),
        palette: { primary: 0x2d3b55, secondary: 0xfffaf0, accent: 0xc084fc, belly: 0xffffff },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "aurora", prop: null, requiredRoles: ["melody", "beat"], minSlots: 2 }
    },
    {
        id: "frosty-marimba", role: "melody", instrument: "marimba", bodyType: "penguin",
        pattern: steps([[0, "D5"], [3, "E5"], [6, "G5"], [9, "A5"], [12, "G5"], [15, "D5"]]),
        palette: { primary: 0xbae6fd, secondary: 0x38bdf8, accent: 0xffffff, belly: 0xffffff },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "snow", prop: "dino-egg", requiredRoles: ["melody", "harmony"], minSlots: 2 }
    },

    // ── 其餘 18 隻（需透過食譜引誘解鎖）──
    {
        id: "ember-bell", role: "sparkle", instrument: "music_box", bodyType: "seal",
        pattern: steps([[3, "E5"], [7, "A5"], [11, "C6"], [15, "G5"]]),
        palette: { primary: 0xf6c89a, secondary: 0xffd166, accent: 0xff9f45, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "snow", prop: "campfire", requiredRoles: ["sparkle"], minSlots: 1 }
    },
    {
        id: "bamboo-beat", role: "beat", instrument: "wood-drum", bodyType: "mumu",
        pattern: steps([[0, "kick"], [3, "snare"], [6, "kick"], [8, "kick"], [11, "snare"], [14, "hat"]]),
        palette: { primary: 0x9ad3a0, secondary: 0x3f624d, accent: 0xff7b72, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "dino-valley", weather: null, prop: null, requiredRoles: ["beat"], minSlots: 1 }
    },
    {
        id: "moss-bass", role: "bass", instrument: "soft-bass", bodyType: "stego",
        pattern: steps([[0, "D3"], [4, "A3"], [8, "D3"], [12, "E3"]]),
        palette: { primary: 0x7fb685, secondary: 0x3f624d, accent: 0x4ade80, belly: 0xd8e6c4 },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "dino-valley", weather: "aurora", prop: "star-tree", requiredRoles: ["bass"], minSlots: 1 }
    },
    {
        id: "mist-harp", role: "harmony", instrument: "harp", bodyType: "mushroom",
        pattern: steps([[0, "E5"], [4, "A5"], [8, "C6"], [12, "A5"]]),
        palette: { primary: 0xd7b8e8, secondary: 0x8be9fd, accent: 0xc084fc, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "aurora", prop: null, requiredRoles: ["harmony"], minSlots: 1 }
    },
    {
        id: "heron-marimba", role: "melody", instrument: "marimba", bodyType: "ptera",
        pattern: steps([[0, "A5"], [2, "G5"], [4, "E5"], [6, "D5"], [8, "C5"], [10, "D5"], [12, "E5"], [14, "G5"]]),
        palette: { primary: 0xa8dadc, secondary: 0x457b9d, accent: 0xffd166, belly: 0xfffaf0 },
        rarity: "common", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "aurora", prop: null, requiredRoles: ["melody", "harmony"], minSlots: 2 }
    },
    {
        id: "reef-bass", role: "bass", instrument: "soft-bass", bodyType: "seal",
        pattern: steps([[0, "E3"], [5, "C3"], [8, "G3"], [13, "E3"]]),
        palette: { primary: 0x8ecae6, secondary: 0x023047, accent: 0x4ade80, belly: 0xfffaf0 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "starfall", prop: "lantern", requiredRoles: ["bass", "sparkle"], minSlots: 2 }
    },
    {
        id: "aurora-harp", role: "harmony", instrument: "harp", bodyType: "cloud",
        pattern: steps([[0, "C5"], [3, "E5"], [6, "G5"], [9, "C6"], [12, "A5"], [15, "G5"]]),
        palette: { primary: 0xbae6fd, secondary: 0x7dd3fc, accent: 0xc084fc, belly: 0xffffff },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "aurora", prop: "star-tree", requiredRoles: ["harmony", "melody"], minSlots: 2 }
    },
    {
        id: "thunder-rex", role: "beat", instrument: "wood-drum", bodyType: "rex",
        pattern: steps([[0, "kick"], [2, "snare"], [4, "kick"], [6, "snare"], [8, "kick"], [10, "snare"], [12, "kick"], [14, "snare"]]),
        palette: { primary: 0x7f9c6d, secondary: 0x4a5d3a, accent: 0xff7b72, belly: 0xd8e6c4 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "dino-valley", weather: "snow", prop: "campfire", requiredRoles: ["beat", "bass"], minSlots: 2 }
    },
    {
        id: "longneck-harp", role: "harmony", instrument: "harp", bodyType: "brachio",
        pattern: steps([[0, "G5"], [6, "E5"], [8, "C5"], [12, "A5"]]),
        palette: { primary: 0xa5c9a5, secondary: 0x4a6b52, accent: 0x38bdf8, belly: 0xfffaf0 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "dino-valley", weather: "aurora", prop: "dino-egg", requiredRoles: ["harmony", "melody"], minSlots: 2 }
    },
    {
        id: "moonbox", role: "sparkle", instrument: "music_box", bodyType: "mushroom",
        pattern: steps([[1, "G5"], [5, "C6"], [9, "E5"], [13, "A5"]]),
        palette: { primary: 0x3b3b6b, secondary: 0xfff3b0, accent: 0xc084fc, belly: 0xfffaf0 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "starfall", prop: "star-tree", requiredRoles: ["sparkle", "harmony"], minSlots: 2 }
    },
    {
        id: "ember-bass", role: "bass", instrument: "soft-bass", bodyType: "triceratops",
        pattern: steps([[0, "C3"], [4, "C3"], [8, "E3"], [12, "G3"]]),
        palette: { primary: 0xe0a06a, secondary: 0x8c4a2f, accent: 0xff9f45, belly: 0xfffaf0 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "snow", prop: "campfire", requiredRoles: ["bass", "beat"], minSlots: 2 }
    },
    {
        id: "glacier-bell", role: "sparkle", instrument: "music_box", bodyType: "penguin",
        pattern: steps([[0, "C6"], [4, "A5"], [8, "G5"], [12, "E5"]]),
        palette: { primary: 0xcaf0f8, secondary: 0x03045e, accent: 0xbae6fd, belly: 0xffffff },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "snow", prop: "dino-egg", requiredRoles: ["sparkle", "melody"], minSlots: 2 }
    },
    {
        id: "stego-marimba", role: "melody", instrument: "marimba", bodyType: "stego",
        pattern: steps([[0, "C5"], [4, "E5"], [8, "A5"], [12, "G5"]]),
        palette: { primary: 0x9fbf8f, secondary: 0x3f624d, accent: 0xffd166, belly: 0xd8e6c4 },
        rarity: "rare", unlockedByDefault: false,
        recipe: { theme: "dino-valley", weather: "snow", prop: "lantern", requiredRoles: ["melody", "harmony"], minSlots: 2 }
    },
    {
        id: "starfall-drum", role: "beat", instrument: "wood-drum", bodyType: "stego",
        pattern: steps([[0, "kick"], [2, "hat"], [4, "snare"], [6, "hat"], [8, "kick"], [10, "hat"], [12, "snare"], [14, "hat"]]),
        palette: { primary: 0x6b7f9e, secondary: 0x2f3b52, accent: 0xfff3b0, belly: 0xfffaf0 },
        rarity: "legendary", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "starfall", prop: "lantern", requiredRoles: ["beat", "sparkle"], minSlots: 3 }
    },
    {
        id: "crystal-rex", role: "melody", instrument: "marimba", bodyType: "rex",
        pattern: steps([[0, "C5"], [2, "G5"], [4, "C6"], [6, "A5"], [8, "G5"], [10, "E5"], [12, "D5"], [14, "C5"]]),
        palette: { primary: 0x9bd8f5, secondary: 0x5fa8d3, accent: 0xbae6fd, belly: 0xffffff },
        rarity: "legendary", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "aurora", prop: "campfire", requiredRoles: ["melody", "bass", "beat"], minSlots: 3 }
    },
    {
        id: "aurora-cloud", role: "harmony", instrument: "harp", bodyType: "cloud",
        pattern: steps([[0, "C5"], [4, "E5"], [8, "G5"], [12, "C6"]]),
        palette: { primary: 0xe9d5ff, secondary: 0x5eead4, accent: 0xc084fc, belly: 0xffffff },
        rarity: "legendary", unlockedByDefault: false,
        recipe: { theme: "crystal-bay", weather: "aurora", prop: "star-tree", requiredRoles: ["harmony", "melody", "bass"], minSlots: 3 }
    },
    {
        id: "mumu-conductor", role: "beat", instrument: "wood-drum", bodyType: "mumu",
        pattern: steps([[0, "kick"], [4, "kick"], [8, "kick"], [12, "kick"], [2, "snare"], [6, "snare"], [10, "snare"], [14, "snare"]]),
        palette: { primary: 0x8fd3f4, secondary: 0x4a9d5f, accent: 0xffd166, belly: 0xfffaf0 },
        rarity: "legendary", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "snow", prop: "campfire", requiredRoles: ["beat", "bass", "melody", "harmony"], minSlots: 4 }
    },
    {
        id: "starborn-egg", role: "sparkle", instrument: "music_box", bodyType: "mushroom",
        pattern: steps([[0, "C5"], [3, "E5"], [6, "G5"], [9, "C6"], [12, "G5"], [15, "E5"]]),
        palette: { primary: 0xfff3b0, secondary: 0xc084fc, accent: 0xffd166, belly: 0xfffaf0 },
        rarity: "legendary", unlockedByDefault: false,
        recipe: { theme: "snow-night", weather: "starfall", prop: "dino-egg", requiredRoles: ["sparkle", "harmony", "melody", "bass"], minSlots: 4 }
    }
];

/**
 * C 大調五聲鄰音（供獨奏 16 分音符裝飾）。
 */
const PENTA = ["C5", "D5", "E5", "G5", "A5"];

/**
 * 由主 pattern 產生 16 分音符獨奏變奏（每奇數步插入五聲鄰音，不變動原始資料）。
 * @param {(string|null)[]} pattern
 * @param {number} seed
 * @returns {(string|null)[]}
 */
function soloFrom(pattern, seed) {
    /** @type {(string|null)[]} */
    const out = pattern.slice();
    for (let s = 1; s < TOTAL_STEPS; s += 2) {
        if (out[s]) continue;
        const base = pattern[s - 1];
        if (!base || base === "kick" || base === "snare" || base === "hat") continue;
        out[s] = PENTA[(seed + s) % PENTA.length];
    }
    return out;
}

/**
 * 每隻恐龍的專屬音色微調（同聲部 5 隻聽感明顯不同）。
 * @param {number} index
 * @param {string} role
 * @returns {{ detuneCents: number, filterHz: number, octaveShift: number }}
 */
function timbreFor(index, role) {
    const base = role === "bass" ? 420 : role === "beat" ? 1100 : role === "harmony" ? 2100 : role === "sparkle" ? 3200 : 1600;
    return {
        detuneCents: ((index * 37) % 41) - 20,
        filterHz: base + ((index * 173) % 900),
        octaveShift: role === "sparkle" ? 1 : (index % 7 === 0 ? -1 : 0)
    };
}

/**
 * 24 隻星聲恐龍。
 * @type {ReadonlyArray<any>}
 */
export const DINOS = Object.freeze(
    SPECS.map((s, i) =>
        Object.freeze({
            id: s.id,
            role: s.role,
            instrument: s.instrument,
            pattern: Object.freeze(s.pattern),
            soloPattern: Object.freeze(soloFrom(s.pattern, i)),
            timbreVariant: Object.freeze(timbreFor(i, s.role)),
            bodyType: s.bodyType,
            palette: Object.freeze(s.palette),
            rarity: s.rarity,
            unlockedByDefault: s.unlockedByDefault,
            recipe: s.recipe ? Object.freeze(s.recipe) : null
        })
    )
);

/**
 * 依 id 取得恐龍資料。
 * @param {string} id
 * @returns {any|null}
 */
export function getDinoById(id) {
    return DINOS.find((d) => d.id === id) || null;
}

/**
 * 取得預設解鎖的 3 隻新手恐龍 id。
 * @returns {string[]}
 */
export function getDefaultUnlockedIds() {
    return DINOS.filter((d) => d.unlockedByDefault).map((d) => d.id);
}
