/**
 * Round 1 視覺／互動改造驗收（T1–T7）。
 *
 * 目的：在瀏覽器實機截圖複驗之前，先以專案既有的 JSDOM harness
 * 針對本輪七項改造逐條做**可驗證的 DOM／樣式斷言**。
 *
 * 執行：`node --experimental-vm-modules tools/verify-round1.mjs`
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
    createGameEnv,
    bootGame,
    clickStart,
    closePrologue,
    closeChapterScene,
    advanceTutorial,
    pickCharacter,
    startLevel,
    loadExtraModule,
    flush,
    disposeEnv
} from "./test-harness.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 讀取專案檔案。 */
function readSrc(rel) {
    try {
        return readFileSync(join(ROOT, rel), "utf8");
    } catch {
        return "";
    }
}

/** 24 種動物 id（與 content/items.json 一致）。 */
const ANIMAL_IDS = [
    "crab", "fish", "bird", "cat", "dog", "rabbit", "panda", "frog",
    "elephant", "lion", "tiger", "monkey", "pig", "cow", "sheep", "horse",
    "duck", "chicken", "goat", "sheep2", "horse2", "fox", "owl", "bear"
];

/** @type {{id:string, ok:boolean, detail:string}[]} */
const RESULTS = [];

/**
 * 記錄一條檢查結果。
 * @param {string} id
 * @param {boolean} ok
 * @param {string} detail
 */
function record(id, ok, detail) {
    RESULTS.push({ id, ok, detail });
}

/**
 * 建立一個已導航至「關卡進行中」的環境。
 * @returns {Promise<any>}
 */
async function inGameEnv() {
    const env = createGameEnv({ locale: "zh-TW" });
    await bootGame(env);
    await clickStart(env);
    await env.clock.advance(500);
    await closePrologue(env);
    await env.clock.advance(300);
    await advanceTutorial(env);
    await pickCharacter(env, "santa");
    await startLevel(env, 1);
    await closeChapterScene(env);
    await env.clock.advance(3000);
    return env;
}

/* ------------------------------------------------------------------ *
 * T1：手繪繪本場景背景
 * ------------------------------------------------------------------ */
async function checkT1(env) {
    const scene = env.document.getElementById("scene");

    /*
     * JSDOM 的 getComputedStyle **不會**解析 `background-image` 內的 `var()`，
     * 因此不能以 computed style 判斷；改為直接檢查 scene 根節點上的
     * 行內自訂屬性 `--scene-art`（由 parallax.js 的 applyTheme() 注入）。
     */
    const sceneArt = scene?.style.getPropertyValue("--scene-art") || "";
    const hasHandDrawn = /assets\/scenes\/[a-z-]+\.webp/.test(sceneArt);

    // 必須為**同源絕對路徑**（T1 退回修正：相對路徑在 src/styles 會 404）
    const isAbsolute = /^url\(["']?https?:\/\/[^/]+\/assets\/scenes\/[a-z-]+\.webp["']?\)$/
        .test(sceneArt.trim());
    const isSameOrigin = (() => {
        const m = /url\(["']?([^"')]+)["']?\)/.exec(sceneArt);
        if (!m) return false;
        try {
            return new URL(m[1], env.window.location.href).origin === env.window.location.origin;
        } catch {
            return false;
        }
    })();

    // 五層視差必須齊備
    const layers = Array.from(scene?.querySelectorAll("[data-layer]") || [])
        .map((el) => el.getAttribute("data-layer"));
    const fiveLayers = ["sky", "ridge", "midground", "character", "foreground"]
        .every((l) => layers.includes(l));

    // 幾何三角形／大橢圓 clip-path 不得殘留
    const css = readSrc("src/styles/base.css");
    const vectors = readSrc("src/js/ui/scene-vectors.js");
    const noHardPolygon = !/clip-path:\s*polygon\(/i.test(css);
    const noBigEllipse = !/ellipse\(\s*(6|7|8)0%/i.test(vectors);

    // T1 退回修正：CSS 內不得殘留會解析到 src/styles/assets 的相對路徑
    const noBadRelPath = !/url\(\s*["']?\.\/assets\//.test(css);
    // base.css 必須提供正確相對路徑的預設聖誕夜背景
    const hasFallback = /var\(--scene-art,\s*url\("\.\.\/\.\.\/assets\/scenes\/christmas\.webp"\)\)/.test(css);

    record(
        "T1-scene-art",
        hasHandDrawn && fiveLayers,
        `--scene-art=${sceneArt.slice(0, 70)}；手繪=${hasHandDrawn}；五層=${fiveLayers}`
    );
    record("T1-absolute-path", isAbsolute && isSameOrigin && noBadRelPath && hasFallback,
        `絕對路徑=${isAbsolute} 同源=${isSameOrigin} CSS無壞路徑=${noBadRelPath} 預設背景=${hasFallback}`);
    record("T1-no-hard-geometry", noHardPolygon && noBigEllipse,
        `clip-path polygon=${!noHardPolygon}；大橢圓=${!noBigEllipse}`);
}

/* ------------------------------------------------------------------ *
 * T2：3D 動物立體卡牌
 * ------------------------------------------------------------------ */
async function checkT2(env) {
    const controls = env.document.getElementById("controls-view");
    const btns = Array.from(controls?.querySelectorAll("[data-item]") || []);
    const arts = btns.map((b) => b.querySelector("img.option-art")).filter(Boolean);

    // 選項卡必須有真實 3D 動物圖
    const allHaveArt = btns.length > 0 && arts.length === btns.length;
    /*
     * 不得再有空心幾何「動物圖」；但序號徽章本身是設計過的 SVG
     * （.option-badge__shape），屬允許的裝飾，不得誤判為幾何 fallback。
     */
    const noGlyph = btns.every((b) => {
        const stray = Array.from(b.querySelectorAll("svg"))
            .filter((s) => !s.closest(".option-badge"));
        return stray.length === 0 && !b.querySelector(".option-btn__fallback");
    });
    // 動物圖必須真的指向本地 webp 素材
    const allLocalWebp = arts.every((img) => {
        const src = img.getAttribute("src") || "";
        return /^\.\/assets\/items\/animals\/[a-z0-9-]+\.webp$/.test(src);
    });
    // 序號徽章
    const hasBadge = btns.every((b) => b.querySelector(".option-badge"));
    // 卡片 class
    const isCard = btns.every((b) => b.classList.contains("option-btn--card"));

    record("T2-animal-art", allHaveArt && noGlyph && allLocalWebp,
        `選項=${btns.length} 圖=${arts.length} 無幾何=${noGlyph} 本地webp=${allLocalWebp}`);
    record("T2-card-style", hasBadge && isCard,
        `序號徽章=${hasBadge} 立體卡=${isCard}`);

    // 24 種動物 id 皆能對應到素材檔
    const opt = await loadExtraModule(env, "src/js/ui/option-visual.js");
    const mapped = ANIMAL_IDS.filter((id) => {
        const views = opt.describeOptions([{ id, label: id }]);
        return views[0]?.image === `./assets/items/animals/${id}.webp`;
    });
    record("T2-all-24-mapped", mapped.length === ANIMAL_IDS.length,
        `${mapped.length}/${ANIMAL_IDS.length} 種動物自動對應到 webp`);
}

/* ------------------------------------------------------------------ *
 * T3：繪本肖像主角
 * ------------------------------------------------------------------ */
async function checkT3(env) {
    // 進關後主角
    const charArt = env.document.querySelector("#santa-container .char__art");
    const charSrc = charArt?.getAttribute("src") || "";
    const charClass = charArt?.getAttribute("class") || "";
    record("T3-in-game-hero",
        charSrc === "./assets/art/heroes/santa.webp" && charClass.includes("char__art--medallion"),
        `主角 src=${charSrc} class 含 medallion=${charClass.includes("char__art--medallion")}`);

    // T3 退回修正：CSS 不得殘留會 404 的相對路徑，且圓框必須為正圓
    const comp = readSrc("src/styles/components.css");
    const noBadRelPath = !/url\(\s*["']?\.\/assets\//.test(comp);
    const startOverlayOk = /url\("\.\.\/\.\.\/assets\/scenes\/christmas\.webp"\)\s*center bottom\s*\/\s*cover no-repeat/
        .test(comp);
    const medallion = /\.char__art--medallion\s*\{([^}]*)\}/.exec(comp)?.[1] || "";
    const hasAspect = /aspect-ratio:\s*1\s*\/\s*1/.test(medallion);
    const heightAuto = /height:\s*auto/.test(medallion);
    record("T3-css-fixes", noBadRelPath && startOverlayOk && hasAspect && heightAuto,
        `無壞路徑=${noBadRelPath} 開始畫面=${startOverlayOk} 正圓=${hasAspect} height:auto=${heightAuto}`);
}

/* ------------------------------------------------------------------ *
 * T4：去重文案 / 漂浮灰字 / 彈窗免裁切
 * ------------------------------------------------------------------ */
async function checkT4(env) {
    const status = env.document.getElementById("status-text");
    const bubble = env.document.getElementById("bubble");
    const bubbleText = env.document.getElementById("bubble-content")?.textContent?.trim() || "";
    const statusText = status?.textContent?.trim() || "";

    // T4.1：頂部狀態不得與氣泡重複
    const noDuplicate = statusText !== bubbleText || !bubbleText;
    // 氣泡必須承載引導文案
    const bubbleHasPrompt = bubbleText.length > 0 && bubble?.classList.contains("show");

    record("T4.1-no-dup-text", noDuplicate && bubbleHasPrompt,
        `status="${statusText}" bubble="${bubbleText.slice(0, 30)}" 重複=${!noDuplicate}`);

    // T4.2：模式標籤有容器樣式（圓角半透明膠囊）
    const css = readSrc("src/styles/base.css");
    const modeBlock = /#mode-indicator\s*\{([^}]*)\}/.exec(css)?.[1] || "";
    const hasContainer = /border-radius/.test(modeBlock)
        && /background/.test(modeBlock)
        && /backdrop-filter|color-mix/.test(modeBlock);
    record("T4.2-mode-pill", hasContainer,
        `#mode-indicator 有圓角+底色+模糊=${hasContainer}`);

    // T4.3：信件／過場的高度與 flex 約束
    const comp = readSrc("src/styles/components.css");
    const letterBodyFlex = /\.letter__body\s*\{([^}]*)\}/.exec(comp)?.[1] || "";
    const hasFlexShrink = /flex:\s*1\s+1\s+auto/.test(letterBodyFlex);
    const sigFixed = /\.letter__signature\s*\{([^}]*)\}/.exec(comp)?.[1]?.includes("flex: 0 0 auto") || false;
    const modalMax = /\.story-modal\s*\{([^}]*)\}/.exec(comp)?.[1] || "";
    const usesDvh = /dvh/.test(modalMax);
    record("T4.3-modal-no-clip", hasFlexShrink && sigFixed && usesDvh,
        `信件彈性=${hasFlexShrink} 署名固定=${sigFixed} dvh=${usesDvh}`);

    // T4.4：視覺輔助卡為溫和半透明（非粗黃框）
    const a11y = readSrc("src/styles/a11y.css");
    const vfBlock = /\.visual-fallback\s*\{([^}]*)\}/.exec(a11y)?.[1] || "";
    const soft = /color-mix/.test(vfBlock) && !/border:\s*2px solid var\(--accent-warm\)/.test(vfBlock);
    record("T4.4-soft-fallback", soft,
        `半透明=${/color-mix/.test(vfBlock)} 已移除粗黃框=${!/border:\s*2px solid var\(--accent-warm\)/.test(vfBlock)}`);
}

/* ------------------------------------------------------------------ *
 * T5：canvas-confetti 慶祝演出
 * ------------------------------------------------------------------ */
async function checkT5(env) {
    const celeb = await loadExtraModule(env, "src/js/ui/celebration.js");

    // 模組必須可安全匯入且具備三個 API
    const hasApi = typeof celeb.celebrateAnswer === "function"
        && typeof celeb.celebrateLevel === "function"
        && typeof celeb.magicTrail === "function";

    /*
     * 韌性：無 canvas 環境時必須**靜默降級**（回傳 false，不拋錯）。
     * （test-harness 刻意 stub 了 getContext，故需手動置 null 才能驗證此路徑。）
     */
    const proto = env.window.HTMLCanvasElement.prototype;
    const origGetContext = proto.getContext;
    let degraded = false;
    try {
        proto.getContext = function getContext() { return null; };
        degraded = celeb.celebrateAnswer({ origin: { x: 0.5, y: 0.5 } }) === false
            && celeb.celebrateLevel() === false;
    } catch (err) {
        record("T5-confetti-safe", false, `拋錯：${String(err)}`);
        return;
    } finally {
        proto.getContext = origGetContext;
    }

    // 具備 canvas 時必須真的觸發彩帶（回傳 true）
    const triggered = celeb.celebrateAnswer() === true && celeb.celebrateLevel() === true;

    // reduced-motion 下必須完全停用
    const w = env.window;
    const orig = w.matchMedia;
    w.matchMedia = (q) => ({
        matches: String(q).includes("prefers-reduced-motion"),
        media: q, addEventListener() { }, removeEventListener() { }
    });
    const reducedDisabled = celeb.celebrateAnswer() === false
        && celeb.celebrateLevel() === false
        && celeb.magicTrail({ from: { x: 0, y: 0 }, to: { x: 100, y: 100 } }) === false;
    w.matchMedia = orig;

    record("T5-confetti-safe", hasApi && degraded && triggered && reducedDisabled,
        `API=${hasApi} 無canvas降級=${degraded} 有canvas觸發=${triggered} reduced-motion停用=${reducedDisabled}`);

    // T5 退回修正：CSS 不得殘留 rgba(var(--x, "...")) 的無效雙引號寫法
    const comp = readSrc("src/styles/components.css");
    const badQuote = /rgba\(\s*var\([^)]*,\s*["']/.test(comp);
    const goodTrail = /rgba\(\s*var\(--trail-color,\s*241,\s*196,\s*15\)/.test(comp);
    record("T5-trail-css-valid", !badQuote && goodTrail,
        `無效雙引號=${badQuote} 合法寫法=${goodTrail}`);

    // round-feedback 必須接上慶祝層
    const fbSrc = readSrc("src/js/ui/round-feedback.js");
    const wired = /celebrateAnswer/.test(fbSrc) && /magicTrail/.test(fbSrc) && /celebrateLevel/.test(fbSrc);

    const btn = env.document.querySelector(".control-btn");
    const mount = env.document.getElementById("santa-container");
    if (btn && mount) {
        // JSDOM 的 getBoundingClientRect 回傳全 0 → 端點無效，屬預期降級
        const endpoints = celeb.trailEndpoints(btn, mount);
        record("T5-magic-trail-wired", wired && endpoints === null,
            `round-feedback 已接線=${wired}（JSDOM 無版面 → 軌跡降級為 null）`);
    } else {
        record("T5-magic-trail-wired", wired, `round-feedback 已接線=${wired}`);
    }
}

/* ------------------------------------------------------------------ *
 * T6：音樂盒音效與五聲音階
 * ------------------------------------------------------------------ */
async function checkT6(env) {
    const sfx = await loadExtraModule(env, "src/js/audio/sfx.js");
    const hasNoteTap = typeof sfx.playNoteTap === "function";
    const hasFanfare = typeof sfx.playWarmFanfare === "function";

    // 無 Web Audio 時必須靜默降級（不得拋錯）
    let safe = true;
    try {
        sfx.playNoteTap(0);
        sfx.playNoteTap(4);
        sfx.playWarmFanfare();
    } catch (err) {
        safe = false;
        record("T6-sfx-safe", false, `拋錯：${String(err)}`);
    }
    if (safe) record("T6-sfx-safe", true, "無 Web Audio 環境下靜默降級，不拋錯");

    record("T6-api", hasNoteTap && hasFanfare,
        `playNoteTap=${hasNoteTap} playWarmFanfare=${hasFanfare}`);

    // sfx-map：不得殘留尖銳方波／鋸齒波
    const map = JSON.parse(readSrc("content/sfx-map.json") || "{}");
    const waves = new Set(Object.values(map).map((d) => d.wave));
    const noHarsh = !waves.has("square") && !waves.has("sawtooth");
    const hasMusicBox = Object.values(map).some((d) => Array.isArray(d.zzfx));

    record("T6-soft-waves", noHarsh && hasMusicBox,
        `波形=${[...waves].join("/")}（無方波鋸齒=${noHarsh}）ZzFX=${hasMusicBox}`);

    // main.js 必須在點擊答案鈕時呼叫 playNoteTap
    const main = readSrc("src/js/main.js");
    const wired = /playNoteTap\(/.test(main) && /playWarmFanfare\(/.test(main);
    record("T6-wired", wired, `main.js 已接線 playNoteTap/playWarmFanfare=${wired}`);
}

/* ------------------------------------------------------------------ *
 * T7：離線快取 mumu-v7
 * ------------------------------------------------------------------ */
async function checkT7() {
    const sw = readSrc("service-worker.js");
    const cacheName = /CACHE_NAME\s*=\s*["']([^"']+)["']/.exec(sw)?.[1] || "";

    const m = sw.match(/PRECACHE\s*=\s*\[([\s\S]*?)\];/);
    const list = m ? m[1]
        .split("\n").map((l) => l.trim())
        .filter((l) => l.startsWith('"'))
        .map((l) => l.replace(/^"|",?$/g, "")) : [];
    const set = new Set(list);

    const scenes = ["christmas", "valley", "forest", "ice-age", "ice-age-christmas", "north"];
    const sceneOk = scenes.every((s) => set.has(`./assets/scenes/${s}.webp`));
    const animalOk = ANIMAL_IDS.every((a) => set.has(`./assets/items/animals/${a}.webp`));
    const heroes = ["santa", "snowman", "reindeer", "dino-trex", "dino-brachiosaurus"];
    const heroOk = heroes.every((h) => set.has(`./assets/art/heroes/${h}.webp`));
    const confettiOk = set.has("./src/vendor/confetti.mjs");

    record("T7-cache-name", cacheName === "mumu-v7", `CACHE_NAME=${cacheName}`);
    record("T7-precache-assets", sceneOk && animalOk && heroOk && confettiOk,
        `場景=${sceneOk} 動物=${animalOk} 主角=${heroOk} confetti=${confettiOk}（共 ${list.length} 項）`);
}

/* ------------------------------------------------------------------ *
 * 主流程
 * ------------------------------------------------------------------ */
async function main() {
    const env = await inGameEnv();

    await checkT1(env);
    await checkT2(env);
    await checkT3(env);
    await checkT4(env);
    await checkT5(env);
    await checkT6(env);
    await checkT7();

    await flush(20);

    for (const r of RESULTS) {
        process.stdout.write(`[${r.ok ? "PASS" : "FAIL"}] ${r.id.padEnd(24)} ${r.detail}\n`);
    }
    const failed = RESULTS.filter((r) => !r.ok);
    process.stdout.write(`\n通過 ${RESULTS.length - failed.length}/${RESULTS.length}，失敗 ${failed.length}\n`);
    disposeEnv(env);
    process.exitCode = failed.length ? 1 : 0;
}

main();
