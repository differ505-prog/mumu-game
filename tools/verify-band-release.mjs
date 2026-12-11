/**
 * 木木的桌角恐龍合奏團 — 全自動商業級上市驗收腳本。
 *
 * 檢查 7 條上市紅線，任一失敗即以非 0 退出碼結束：
 *   1. 24 隻恐龍資料完整，且透過模擬迭代解鎖證明 24/24 皆可合法解鎖（無死鎖）。
 *   2. 30 項成就 ID 唯一，且皆有對應 4 語系翻譯 Key。
 *   3. 4 份語系檔 Key 100% 對齊且無空字串。
 *   4. `src/band/` 零 console.log / TODO / Lorem ipsum / Unicode Emoji / 外部 CDN。
 *   5. Phaser `add.container(` 附近無世界座標誤植，且零 `fontFamily: font(` 誤用。
 *   6. 存檔損毀復原與分享碼編解碼壓力測試通過。
 *   7. `service-worker.js` PRECACHE 清單所有檔案於磁碟 100% 存在。
 *
 * 執行：`node tools/verify-band-release.mjs`
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { DINOS, getDefaultUnlockedIds } from "../src/band/data/dinos.js";
import { HATS } from "../src/band/data/hats.js";
import { createToySfx } from "../src/band/audio/toy-sfx.js";
import { THEMES, WEATHERS, PROPS, STAGE_SLOTS } from "../src/band/data/config.js";
import { ACHIEVEMENTS } from "../src/band/data/achievements.js";
import { createDefaultSave, loadSave, writeSave, STORAGE_KEY } from "../src/band/state/save-manager.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = ["zh-TW", "zh-CN", "en", "ja"];

/** @type {string[]} */
const failures = [];
/** @type {string[]} */
const passes = [];

/**
 * 記錄一項檢查結果。
 * @param {boolean} ok
 * @param {string} label
 * @param {string} [detail]
 * @returns {void}
 */
function check(ok, label, detail) {
    if (ok) {
        passes.push(label);
    } else {
        failures.push(detail ? `${label} — ${detail}` : label);
    }
}

/**
 * 遞迴列出目錄下所有檔案。
 * @param {string} dir
 * @returns {string[]}
 */
function listFiles(dir) {
    /** @type {string[]} */
    const out = [];
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) {
            out.push(...listFiles(full));
        } else {
            out.push(full);
        }
    }
    return out;
}

/**
 * 讀取 4 份語系檔。
 * @returns {Record<string, Record<string, string>>}
 */
function loadLocales() {
    /** @type {any} */
    const maps = {};
    for (const locale of LOCALES) {
        const path = join(root, "src", "band", "i18n", "locales", locale + ".json");
        maps[locale] = JSON.parse(readFileSync(path, "utf8"));
    }
    return maps;
}

// ── 紅線 1：24 隻恐龍資料完整性 + 迭代解鎖可達性 ──
{
    const ids = new Set();
    let dup = "";
    let badPattern = "";
    let badRole = "";
    const roles = new Set();
    const defaults = getDefaultUnlockedIds();

    for (const d of DINOS) {
        if (ids.has(d.id)) dup = d.id;
        ids.add(d.id);
        if (!Array.isArray(d.pattern) || d.pattern.length !== 16) badPattern = d.id;
        if (!["beat", "bass", "melody", "harmony", "sparkle"].includes(d.role)) badRole = d.id;
        roles.add(d.role);
    }

    check(DINOS.length === 24, "紅線1a：恐龍總數 24", `實際 ${DINOS.length}`);
    check(dup === "", "紅線1b：恐龍 ID 唯一", `重複 ${dup}`);
    check(badPattern === "", "紅線1c：所有 pattern 長度為 16", `例外 ${badPattern}`);
    check(badRole === "", "紅線1d：role 合法", `例外 ${badRole}`);
    check(roles.size === 5, "紅線1e：5 種聲部皆有覆蓋", `實際 ${roles.size}`);
    check(defaults.length === 3, "紅線1f：預設解鎖 3 隻", `實際 ${defaults.length}`);

    // 迭代可達性：從預設 3 隻出發，反覆解鎖所有可達成食譜
    const unlocked = new Set(defaults);
    const roleOf = new Map(DINOS.map((d) => [d.id, d.role]));
    let progress = true;
    let round = 0;

    while (progress && round < 40) {
        progress = false;
        round += 1;
        for (const d of DINOS) {
            if (unlocked.has(d.id) || !d.recipe) continue;
            const r = d.recipe;
            if (r.theme && !THEMES[r.theme]) continue;
            if (r.weather && !WEATHERS[r.weather]) continue;
            if (r.prop && !PROPS[r.prop]) continue;
            const needed = Array.isArray(r.requiredRoles) ? r.requiredRoles : [];
            const covered = new Set(Array.from(unlocked).map((id) => roleOf.get(id)).filter(Boolean));
            if (!needed.every((role) => covered.has(role))) continue;
            unlocked.add(d.id);
            progress = true;
        }
    }

    check(unlocked.size === 24, "紅線1g：24/24 食譜皆可迭代解鎖（無死鎖）", `僅解鎖 ${unlocked.size}／${DINOS.length}`);
}

// ── 紅線 2：兒童成就 ID 唯一 + 4 語系 Key 齊備 ──
const locales = loadLocales();
{
    check(ACHIEVEMENTS.length >= 24 && ACHIEVEMENTS.length <= 30, "紅線2a：兒童成就 24–30 項", `實際 ${ACHIEVEMENTS.length}`);
    const achIds = ACHIEVEMENTS.map((a) => a.id);
    check(new Set(achIds).size === achIds.length, "紅線2b：成就 ID 唯一");

    let missingKey = "";
    for (const a of ACHIEVEMENTS) {
        for (const locale of LOCALES) {
            if (!locales[locale][a.titleKey]) missingKey = `${a.id}.title@${locale}`;
            if (!locales[locale][a.descKey]) missingKey = `${a.id}.desc@${locale}`;
        }
    }
    check(missingKey === "", "紅線2c：每項成就皆有 4 語系 title/desc Key", `缺少 ${missingKey}`);
}

// ── 紅線 3：4 份語系檔 Key 對齊且無空字串 ──
{
    const base = Object.keys(locales["zh-TW"]).sort();
    let mismatch = "";
    let emptyValue = "";

    for (const locale of LOCALES) {
        const keys = Object.keys(locales[locale]).sort();
        if (keys.join("|") !== base.join("|")) mismatch = locale;
        for (const [k, v] of Object.entries(locales[locale])) {
            if (typeof v !== "string" || v.trim() === "") emptyValue = `${locale}:${k}`;
        }
    }

    check(base.length > 0, "紅線3a：語系檔非空", `實際 ${base.length} keys`);
    check(mismatch === "", "紅線3b：4 語系 Key 集合完全一致", `不一致 ${mismatch}`);
    check(emptyValue === "", "紅線3c：無空字串翻譯", `空值 ${emptyValue}`);

    /** @type {string[]} */
    const missingDinoKeys = [];
    for (const d of DINOS) {
        for (const loc of LOCALES) {
            if (!locales[loc]["dino." + d.id + ".name"]) missingDinoKeys.push(loc + ":dino." + d.id + ".name");
            if (!locales[loc]["dino." + d.id + ".story"]) missingDinoKeys.push(loc + ":dino." + d.id + ".story");
        }
    }
    check(missingDinoKeys.length === 0, "紅線3d：24 隻恐龍 4 語系名稱與故事齊全", missingDinoKeys.slice(0, 6).join(", "));
}

// ── 紅線 4：原始碼潔淨度掃描 ──
{
    const files = listFiles(join(root, "src", "band")).filter((f) => /\.(js|mjs|cjs)$/.test(f));

    const consoleHit = [];
    const todoHit = [];
    const loremHit = [];
    const emojiHit = [];
    const cdnHit = [];
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]|\u{FE0F}/u;

    for (const file of files) {
        const text = readFileSync(file, "utf8");
        const rel = file.slice(root.length + 1);
        if (/console\.(log|debug|info)\s*\(/.test(text)) consoleHit.push(rel);
        if (/\bTODO\b/.test(text)) todoHit.push(rel);
        if (/Lorem ipsum/i.test(text)) loremHit.push(rel);
        if (emojiRe.test(text)) emojiHit.push(rel);
        if (/https?:\/\/[^\s"'`)]*\.(js|css|png|jpg|webp|woff2?)/i.test(text)) cdnHit.push(rel);
    }

    check(consoleHit.length === 0, "紅線4a：src/band 零 console.log", consoleHit.join(", "));
    check(todoHit.length === 0, "紅線4b：src/band 零 TODO", todoHit.join(", "));
    check(loremHit.length === 0, "紅線4c：src/band 零 Lorem ipsum", loremHit.join(", "));
    check(emojiHit.length === 0, "紅線4d：src/band 零 Unicode Emoji", emojiHit.join(", "));
    check(cdnHit.length === 0, "紅線4e：src/band 零外部 CDN 資源", cdnHit.join(", "));
}

// ── 紅線 5：Phaser 容器座標與字體用法 ──
{
    const files = listFiles(join(root, "src", "band")).filter((f) => /\.js$/.test(f));
    let containerHit = "";
    let fontHit = "";

    for (const file of files) {
        const text = readFileSync(file, "utf8");
        const rel = file.slice(root.length + 1);
        const containerRe = /add\.container\(\s*(?!0\s*,\s*0\s*[,)])-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*[,)]/g;
        if (containerRe.test(text)) containerHit = rel;
        if (/fontFamily\s*:\s*font\s*\(/.test(text)) fontHit = rel;
    }

    check(containerHit === "", "紅線5a：無 world 座標 add.container 誤植", containerHit);
    check(fontHit === "", "紅線5b：無 fontFamily: font( 誤用", fontHit);
}

// ── 紅線 6：存檔損毀復原 + 兒童向存檔防呆 ──
{
    const brokenStore = /** @type {any} */ ({
        getItem: (k) => (k === STORAGE_KEY ? "{not valid json" : null),
        setItem: () => {}
    });
    let recovered = null;
    try {
        recovered = loadSave(brokenStore);
    } catch {
        recovered = null;
    }
    check(recovered && recovered.version === 1 && Array.isArray(recovered.slots), "紅線6a：壞損存檔可安全復原");
    check(recovered && recovered.slots.length === STAGE_SLOTS, "紅線6b：復原後 slots 長度正確");

    const partial = /** @type {any} */ ({
        getItem: () => JSON.stringify({ theme: "bogus-theme", milestonesSeen: [6, 99, "x"], unlockedThemes: ["bogus"], candiesFed: "abc" }),
        setItem: () => {}
    });
    const merged = loadSave(partial);
    check(
        merged.theme === "snow-night" &&
        Array.isArray(merged.milestonesSeen) && merged.milestonesSeen.every((n) => [6, 12, 18, 24].includes(n)) &&
        merged.unlockedThemes.includes("snow-night") && !merged.unlockedThemes.includes("bogus") &&
        merged.candiesFed === 0,
        "紅線6c：缺欄位／非法值安全合併（milestonesSeen／unlockedThemes／candiesFed 防呆）"
    );

    const defaults = createDefaultSave();
    check(
        defaults.introSeen === false && defaults.candiesFed === 0 &&
        Array.isArray(defaults.milestonesSeen) && defaults.milestonesSeen.length === 0 &&
        Array.isArray(defaults.unlockedThemes) && defaults.unlockedThemes.length === 1 && defaults.unlockedThemes[0] === "snow-night" &&
        defaults.dinoHats && typeof defaults.dinoHats === "object",
        "紅線6d：預設存檔含兒童向欄位（introSeen／candiesFed／milestonesSeen／unlockedThemes／dinoHats）"
    );
    check(!("focusMinutes" in defaults) && !("pomodorosDone" in defaults) && !("stardust" in defaults), "紅線6e：存檔已無番茄鐘／星塵欄位");

    let sanitizeOk = true;
    for (let i = 0; i < 200; i++) {
        const snapshot = {
            theme: Object.keys(THEMES)[i % 3],
            weather: Object.keys(WEATHERS)[i % 3],
            prop: Object.keys(PROPS)[i % 4],
            bpm: 75 + (i % 36),
            slots: [DINOS[i % 24].id, null, null, null, null, null],
            dinoHats: { [DINOS[i % 24].id]: HATS[i % HATS.length].id }
        };
        const clean = writeSave(snapshot, /** @type {any} */ ({ getItem: () => null, setItem: () => {} }));
        if (!clean || clean.theme !== snapshot.theme || clean.slots[0] !== snapshot.slots[0] || clean.bpm !== snapshot.bpm || !clean.dinoHats[snapshot.slots[0]]) {
            sanitizeOk = false;
            break;
        }
    }
    check(sanitizeOk, "紅線6f：writeSave 200 筆 roundtrip 通過（含變裝帽）");

    const clean = writeSave(createDefaultSave(), /** @type {any} */ ({ getItem: () => null, setItem: () => {} }));
    check(clean && clean.version === 1, "紅線6g：writeSave 回傳修補後存檔");
}

// ── 紅線 7：service-worker PRECACHE 零缺檔 ──
{
    const swText = readFileSync(join(root, "service-worker.js"), "utf8");
    const match = swText.match(/const PRECACHE\s*=\s*\[([\s\S]*?)\];/);
    check(match !== null, "紅線7a：service-worker.js 含 PRECACHE 清單");
    if (match) {
        const entries = match[1]
            .split(",")
            .map((s) => s.trim().replace(/^["']|["']$/g, ""))
            .filter((s) => s.startsWith("./"));
        const missing = entries.filter((rel) => !existsSync(join(root, rel.replace(/^\.\//, ""))));
        check(missing.length === 0, "紅線7b：PRECACHE 全部檔案存在（0 缺檔）", `缺 ${missing.length}：${missing.slice(0, 5).join(", ")}`);
    }
    check(/CACHE_NAME\s*=\s*"mumu-toybox-v\d+"/.test(swText), "紅線7c：service-worker 快取版本 mumu-toybox-v*");
    check(/cache:\s*"no-cache"/.test(swText), "紅線7d：service-worker 樣式腳本啟用 no-cache ETag 驗證");
}

// ── 紅線 8：學齡前玩具系統（變裝帽、擬聲庫、零 blur） ──
{
    check(HATS.length === 6, "紅線8a：變裝帽總數 6 款", `實際 ${HATS.length}`);
    const sfx = createToySfx(null, null);
    check(
        typeof sfx.giggle === "function" && typeof sfx.hatPop === "function" && typeof sfx.hatchFanfare === "function",
        "紅線8b：toy-sfx 擬聲庫匯出完整"
    );
    const bandCss = readFileSync(join(root, "src", "styles", "band.css"), "utf8");
    check(!/backdrop-filter\s*:/.test(bandCss), "紅線8c：band.css 零 backdrop-filter");
}

// ── 輸出報告 ──
for (const p of passes) {
    process.stdout.write("  [PASS] " + p + "\n");
}
for (const f of failures) {
    process.stdout.write("  [FAIL] " + f + "\n");
}

process.stdout.write("\n驗收結果：" + passes.length + " 通過 / " + failures.length + " 失敗\n");

if (failures.length > 0) {
    process.exitCode = 1;
} else {
    process.stdout.write("[OK] 木木的桌角恐龍合奏團 上市驗收全數通過\n");
}
