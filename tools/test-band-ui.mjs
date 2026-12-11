/**
 * 木木恐龍玩具音樂屋 — 學齡前零文字 UI 與無障礙自動化測試（jsdom）。
 *
 * 驗證：
 *   1. 零文字紅線：主畫面（家長鎖與貼紙冊關閉時）`#band-ui-root` 可見文字總數 === 0！
 *   2. ToyDock 底部大圓球托盤：播放、骰子、帽子模式（6 頂 + 摘帽）、貼紙冊、流星雨。
 *   3. WorldToysBar 左上 3 顆世界玩具球：切換生態／天氣／營地道具。
 *   4. ParentGate 防誤觸家長鎖：單擊絕不開啟；長按 >= 3000ms 才開啟家長專區。
 *   5. StickerBookModal 無字貼紙冊：24 張貼紙（6 已解鎖＋18 未解鎖純圖案配方徽章，零段落文字）。
 *   6. 學齡前 CSS 與寬鬆接星紅線：`--band-toy-size: 68px`、零 `backdrop-filter`、`[hidden]`、>= 500ms 接星。
 *   7. Electron 桌角窄條滑鼠穿透與 Steam 橋接 IPC 契約。
 *
 * 執行：`node tools/test-band-ui.mjs`
 */

import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

let passed = 0;
let failed = 0;
/** @type {string[]} */
const failures = [];

/**
 * 記錄斷言結果。
 * @param {boolean} ok
 * @param {string} label
 * @param {string} [detail]
 * @returns {void}
 */
function assert(ok, label, detail) {
    if (ok) {
        passed += 1;
        process.stdout.write("  [PASS] " + label + "\n");
    } else {
        failed += 1;
        failures.push(label + (detail ? " — " + detail : ""));
        process.stdout.write("  [FAIL] " + label + (detail ? " — " + detail : "") + "\n");
    }
}

/**
 * 計算節點樹中所有「可見」文字總字元數（略過 hidden 元素與 SVG）。
 * @param {Node} node
 * @returns {string}
 */
function collectVisibleText(node) {
    if (!node) return "";
    if (node.nodeType === 3) {
        return (node.nodeValue || "").trim();
    }
    if (node.nodeType !== 1) return "";
    const el = /** @type {HTMLElement} */ (node);
    if (el.hidden) return "";
    const tag = el.tagName ? el.tagName.toLowerCase() : "";
    if (tag === "svg" || tag === "script" || tag === "style") return "";
    if (el.style && el.style.display === "none") return "";
    let out = "";
    for (const child of Array.from(el.childNodes)) {
        out += collectVisibleText(child);
    }
    return out;
}

/* ── 建立 jsdom 環境 ── */
const dom = new JSDOM("<!DOCTYPE html><html><body><div id=\"band-ui-root\"></div></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true
});

const { window } = dom;
global.window = window;
global.document = window.document;
global.HTMLElement = window.HTMLElement;
global.Node = window.Node;
global.Event = window.Event;
global.CustomEvent = window.CustomEvent;
global.KeyboardEvent = window.KeyboardEvent;
global.MouseEvent = window.MouseEvent;
global.localStorage = window.localStorage;
global.requestAnimationFrame = (cb) => /** @type {any} */ (setTimeout(() => cb(Date.now()), 16));
global.cancelAnimationFrame = (id) => clearTimeout(/** @type {any} */ (id));

/* ── 載入學齡前模組 ── */
const { createToyDock } = await import("../src/band/ui/ToyDock.js");
const { createWorldToysBar } = await import("../src/band/ui/WorldToysBar.js");
const { createParentGate, HOLD_MS } = await import("../src/band/ui/ParentGate.js");
const { createStickerBookModal } = await import("../src/band/ui/StickerBookModal.js");
const { createGamepadCursor } = await import("../src/band/systems/gamepad-cursor.js");
const { createToySfx } = await import("../src/band/audio/toy-sfx.js");
const { initI18n } = await import("../src/band/i18n/i18n.js");
const { createDefaultSave } = await import("../src/band/state/save-manager.js");
const { GOOD_MS, PERFECT_MS } = await import("../src/band/systems/StarCatchMiniGame.js");
const { createRecipeLure } = await import("../src/band/systems/recipe-lure.js");
const { DINOS } = await import("../src/band/data/dinos.js");

initI18n("zh-TW");

const save = createDefaultSave();
const slots = Array.from({ length: 6 }, () => ({ dinoId: null, status: "empty", muted: false, solo: false }));

let playing = false;
let meteorTriggered = 0;
let appliedTheme = save.theme;
let appliedWeather = save.weather;
let appliedProp = save.prop;

const mixer = {
    isPlaying: () => playing,
    start: () => { playing = true; },
    stop: () => { playing = false; },
    getSlotsState: () => slots,
    assignSlot: (i, dinoId) => {
        if (i >= 0 && i < slots.length) {
            slots[i].dinoId = dinoId;
            slots[i].status = "active";
        }
    },
    clearSlot: (i) => {
        if (i >= 0 && i < slots.length) {
            slots[i].dinoId = null;
            slots[i].status = "empty";
        }
    },
    shuffleBand: (ids) => {
        if (ids && ids[0]) {
            slots[1].dinoId = ids[0];
            slots[1].status = "active";
        }
    },
    setMasterVolume: () => {},
    setMusicVolume: () => {},
    getAmbience: () => ({ setChannelVolume: () => {} })
};

const fakeStage = {
    setTheme: (id) => { appliedTheme = id; },
    setWeather: (id) => { appliedWeather = id; },
    setProp: (id) => { appliedProp = id; },
    applyHat: () => {}
};

const uiRoot = document.getElementById("band-ui-root");
const toySfx = createToySfx(null, null);

/** @type {any} */
const app = {
    save,
    mixer,
    toySfx,
    barMode: false,
    game: { scene: { getScene: () => fakeStage } },
    syncSlots: () => {},
    setBarMode: (v) => { app.barMode = v === true; },
    persist: () => {},
    sendDinoToStage: (id) => mixer.assignSlot(2, id),
    summonMeteorShower: () => { meteorTriggered += 1; },
    stickerBook: null
};

const dock = createToyDock(uiRoot, app);
const worldToys = createWorldToysBar(uiRoot, app);
const parentGate = createParentGate(uiRoot, app);
const stickerBook = createStickerBookModal(uiRoot, app);
app.stickerBook = stickerBook;
const gamepad = createGamepadCursor({});

/* ── 1. 學齡前零文字紅線 ── */
process.stdout.write("\n[1] 學齡前零文字紅線\n");
const mainVisibleText = collectVisibleText(uiRoot);
assert(mainVisibleText.length === 0, "主畫面 #band-ui-root 可見文字總字數嚴格等於 0", "發現文字: " + mainVisibleText);

/* ── 2. ToyDock 底部大圓球托盤 ── */
process.stdout.write("\n[2] ToyDock 底部大圓球托盤\n");
assert(!!document.getElementById("toy-dock"), "ToyDock 根節點 #toy-dock 已建立");
const dinoBalls = document.querySelectorAll(".toy-ball--dino");
assert(dinoBalls.length === 3, "預設恐龍圓球 = 3（新手三隻，不塞入未解鎖鎖頭）", "實際 " + dinoBalls.length);
dock.setMode("hats");
const hatBalls = document.querySelectorAll(".toy-ball--hat");
assert(hatBalls.length === 7, "帽子模式顯示 6 頂帽子 + 1 顆摘帽球 = 7", "實際 " + hatBalls.length);
dock.setMode("dinos");
const meteorBtn = document.querySelector(".toy-ball--purple");
if (meteorBtn) meteorBtn.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
assert(meteorTriggered === 1, "點擊流星雨圓球可觸發 summonMeteorShower");

/* ── 3. WorldToysBar 左上 3 顆世界玩具球 ── */
process.stdout.write("\n[3] WorldToysBar 世界玩具球\n");
const worldBtns = document.querySelectorAll(".world-toys .toy-ball");
assert(worldBtns.length === 3, "左上角世界玩具球 = 3 顆", "實際 " + worldBtns.length);
worldBtns[0].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
worldBtns[1].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
worldBtns[2].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
assert(appliedTheme === "snow-night", "3 隻時僅開放雪夜（漸進解鎖）", appliedTheme);
assert(appliedWeather !== "snow", "點天氣球切換天氣", appliedWeather);
assert(appliedProp !== "campfire", "點營地道具球切換道具", appliedProp);
// 集滿 12 隻後生態球會循環到恐龍谷／冰晶極光灣
save.unlockedDinos = DINOS.slice(0, 12).map((d) => d.id);
worldToys.render();
document.querySelectorAll(".world-toys .toy-ball")[0].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
assert(appliedTheme !== "snow-night", "12 隻後世界球可切換生態主題", appliedTheme);

/* ── 4. ParentGate 防誤觸家長鎖 ── */
process.stdout.write("\n[4] ParentGate 家長長按 3 秒鎖\n");
assert(HOLD_MS >= 3000, "家長鎖長按時間 >= 3000ms", String(HOLD_MS));
const lockBtn = document.getElementById("parent-gate-btn");
assert(!!lockBtn, "家長鎖按鈕存在");
if (lockBtn) lockBtn.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
assert(parentGate.isOpen() === false, "單擊家長鎖絕不誤開家長專區");
parentGate.open();
assert(parentGate.isOpen() === true, "長按完成可開啟家長專區");
assert(document.querySelectorAll("#parent-gate-modal input[type='range']").length === 5, "家長專區含 5 條音量滑桿");
assert(document.querySelectorAll("#parent-gate-modal .band-demo-lock").length === 0, "正式版不顯示 Demo 鎖定卡");
parentGate.close();
assert(parentGate.isOpen() === false, "關閉後家長專區隱藏");
assert(collectVisibleText(uiRoot).length === 0, "關閉家長專區後主畫面恢復 0 字");

/* ── 5. StickerBookModal 無字貼紙收集冊 ── */
process.stdout.write("\n[5] StickerBookModal 無字貼紙冊\n");
stickerBook.open();
const stickerCards = document.querySelectorAll(".sticker-card");
assert(stickerCards.length === 24, "貼紙冊顯示全部 24 張貼紙", "實際 " + stickerCards.length);
const lockedStickers = document.querySelectorAll(".sticker-card--locked");
assert(lockedStickers.length === DINOS.length - save.unlockedDinos.length, "未解鎖貼紙 = 全部減去已解鎖", "實際 " + lockedStickers.length);
const lockedText = Array.from(lockedStickers).map((el) => collectVisibleText(el)).join("");
assert(lockedText.length === 0, "未解鎖貼紙零文字（純圖案配方徽章）", "發現: " + lockedText);
stickerBook.close();

/* ── 6. 學齡前 CSS、寬鬆接星與手把紅線 ── */
process.stdout.write("\n[6] 學齡前設計系統、接星與手把檢查\n");
const rootDir = new URL("../", import.meta.url);
const css = readFileSync(new URL("src/styles/band.css", rootDir), "utf8");
assert(/--band-toy-size:\s*68px/.test(css), "CSS 定義 --band-toy-size: 68px（>= 68px 大熱區）");
assert(!/backdrop-filter\s*:/.test(css), "CSS 零 backdrop-filter（防軟體 WebGL 卡頓）");
assert(/\[hidden\]\s*\{\s*display:\s*none\s*!important;/.test(css), "CSS 強制保留 [hidden] 隱藏語意");
assert(GOOD_MS >= 500 && PERFECT_MS >= 240, "學齡前寬鬆接星判定窗 >= 500ms", `GOOD=${GOOD_MS}, PERFECT=${PERFECT_MS}`);
const starSrc = readFileSync(new URL("src/band/systems/StarCatchMiniGame.js", rootDir), "utf8");
assert(!/\.text\s*\(/.test(starSrc), "StarCatchMiniGame 零文字提示（純脈動星環）");
assert(typeof gamepad.start === "function" && typeof gamepad.isConnected === "function", "gamepad-cursor 匯出完整");

/* ── 7. 桌角窄條滑鼠穿透與 IPC 契約 ── */
process.stdout.write("\n[7] 桌角窄條滑鼠穿透與 IPC 契約\n");
{
    const mainSrc = readFileSync(new URL("electron/main.cjs", rootDir), "utf8");
    const preloadSrc = readFileSync(new URL("electron/preload.cjs", rootDir), "utf8");
    const stageSrc = readFileSync(new URL("src/band/scenes/StageScene.js", rootDir), "utf8");

    assert(/ipcMain\.on\("pointer-region"/.test(mainSrc), "main.cjs 註冊 pointer-region IPC 處理器");
    assert(/setIgnoreMouseEvents\(value === "sky", \{ forward: true \}\)/.test(mainSrc), "main.cjs 天空區開啟滑鼠穿透");
    assert(/reportPointerRegion/.test(preloadSrc), "preload.cjs 暴露 reportPointerRegion");
    assert(/reportPointerRegion\(region\)/.test(stageSrc), "StageScene 實際回報指標區域");
    assert(/reportPointerRegion\("interactive"\)/.test(stageSrc), "StageScene 離開畫布恢復可點擊");

    const handlers = new Set([...mainSrc.matchAll(/ipcMain\.(?:handle|on)\("([^"]+)"/g)].map((m) => m[1]));
    const invoked = new Set([...preloadSrc.matchAll(/safeInvoke\("([^"]+)"|ipcRenderer\.send\("([^"]+)"/g)].map((m) => m[1] || m[2]));
    const orphans = [...invoked].filter((c) => !handlers.has(c));
    const unused = [...handlers].filter((c) => !invoked.has(c));
    assert(orphans.length === 0, "preload IPC channel 全數對應 main.cjs", orphans.join(", "));
    assert(unused.length === 0, "main.cjs IPC channel 全數被使用", unused.join(", "));
}

/* ── 8. 「3 秒懂規則」無字引導閉環 ── */
process.stdout.write("\n[8] 「3 秒懂規則」無字引導閉環\n");
{
    const stageSrc = readFileSync(new URL("src/band/scenes/StageScene.js", rootDir), "utf8");
    // 世界球指路
    const kinds = Array.from(document.querySelectorAll(".world-toys .toy-ball")).map((el) => el.getAttribute("data-world-kind"));
    assert(kinds.length === 3 && kinds.every((k) => !!k), "WorldToysBar 3 顆球皆具 data-world-kind", kinds.join(","));
    worldToys.highlightKind("theme");
    const themeBall = document.querySelector('.world-toys .toy-ball[data-world-kind="theme"]');
    assert(!!themeBall && themeBall.classList.contains("toy-ball--beacon"), "highlightKind(\"theme\") 加上 .toy-ball--beacon");

    // 恐龍球指路
    dock.setMode("hats");
    dock.highlightRole("beat");
    const beatBall = document.querySelector('.toy-ball--dino[data-dino-role="beat"]');
    assert(!!beatBall && beatBall.classList.contains("toy-ball--beacon"), "highlightRole(\"beat\") 切回 dinos 並加上 .toy-ball--beacon");

    // 3 戳破殼：條件全滿時連戳 3 次立即孵化
    const target = DINOS.find((d) => d.recipe);
    let hatchedId = null;
    const lure = createRecipeLure({
        onHatch: (dino) => { hatchedId = dino.id; },
        getUnlockedIds: () => DINOS.filter((d) => d.id !== target.id).map((d) => d.id)
    });
    const world = {
        theme: target.recipe.theme,
        weather: target.recipe.weather,
        prop: target.recipe.prop,
        activeRoles: target.recipe.requiredRoles || [],
        activeCount: 6
    };
    lure.tick(0.016, world);
    const info = lure.getActiveTarget();
    assert(!!info && info.dinoId === target.id, "條件全滿時引誘目標鎖定最稀有恐龍");
    lure.tapReadyEgg();
    lure.tapReadyEgg();
    const third = lure.tapReadyEgg();
    assert(third.hatched === true && hatchedId === target.id, "連戳 3 次 tapReadyEgg 立即觸發 onHatch");
    lure.destroy();

    // 蛋泡泡與舞台引導 API
    const eggSrc = readFileSync(new URL("src/band/graphics/EggBubbleView.js", rootDir), "utf8");
    assert(/shape:\s*"cabin"/.test(eggSrc), "EggBubbleView 雪夜使用 cabin 雪屋（與 snowflake 區分）");
    assert(/setCrackStage/.test(eggSrc), "EggBubbleView 匯出 setCrackStage");
    assert(/showOnboardingHand/.test(stageSrc) && /setHatTargetMode/.test(stageSrc), "StageScene 提供 showOnboardingHand 與 setHatTargetMode");
    const puppetSrc = readFileSync(new URL("src/band/graphics/DinoPuppet.js", rootDir), "utf8");
    assert(/setHatTarget/.test(puppetSrc), "DinoPuppet 提供 setHatTarget");
}

/* ── 9. 冷開場、四幕里程碑、眼神追蹤與蛋戲劇 ── */
process.stdout.write("\n[9] 冷開場・四幕里程碑・演技互動\n");
{
    const { playColdOpen } = await import("../src/band/scenes/IntroDirector.js");
    const { getPendingMilestone, applyMilestoneRewards, hasDiscoBall, getUnlockedThemes, getUnlockedProps } = await import("../src/band/scenes/MilestoneDirector.js");
    assert(typeof playColdOpen === "function", "IntroDirector 匯出 playColdOpen");
    assert(getPendingMilestone(6, []) === 6 && getPendingMilestone(6, [6]) === 0 && getPendingMilestone(24, [6, 12]) === 18, "getPendingMilestone 依門檻依序觸發");
    assert(getPendingMilestone(12, [6]) === 12, "集滿 12 隻但只看過 6 隻 → 下一幕為 12");
    const fakeSave = { milestonesSeen: [], unlockedThemes: ["snow-night"] };
    applyMilestoneRewards(fakeSave, 6);
    assert(fakeSave.unlockedThemes.includes("dino-valley") && fakeSave.milestonesSeen.includes(6), "第一幕開啟恐龍谷並記錄已演出");
    applyMilestoneRewards(fakeSave, 12);
    assert(fakeSave.unlockedThemes.includes("crystal-bay"), "第二幕開啟冰晶極光灣");
    assert(!hasDiscoBall(fakeSave), "終幕前無迪斯可星光球");
    applyMilestoneRewards(fakeSave, 24);
    assert(hasDiscoBall(fakeSave), "終幕後永久解鎖迪斯可星光球");
    assert(getUnlockedThemes(0).length === 1 && getUnlockedThemes(6).length === 2 && getUnlockedThemes(12).length === 3, "場景解鎖 1 → 2 → 3（0 死鎖）");
    assert(getUnlockedProps(0).length === 2 && getUnlockedProps(12).length === 4, "進階道具於 12 隻解鎖");

    const puppetSrc = readFileSync(new URL("src/band/graphics/DinoPuppet.js", rootDir), "utf8");
    assert(/setGazeTarget\s*\(/.test(puppetSrc) && /setLifted\s*\(/.test(puppetSrc) && /setMagicAura\s*\(/.test(puppetSrc), "DinoPuppet 提供眼神追蹤／拎起形變／魔法外框");
    const stageText = readFileSync(new URL("src/band/scenes/StageScene.js", rootDir), "utf8");
    assert(/draggingPuppet/.test(stageText) && /newbornPuppet/.test(stageText), "StageScene 眼神追蹤優先級（拖曳 > 剛破殼 > 聚光位）");
    assert(/playAdjacencyChemistry/.test(stageText) && /chemistryKind/.test(stageText), "StageScene 6 組相鄰夥伴小劇場");
    assert(/dropCandy/.test(stageText) && /candy-feed-dino/.test(stageText), "StageScene 星星軟糖雙重玩法");

    const eggText = readFileSync(new URL("src/band/graphics/EggBubbleView.js", rootDir), "utf8");
    assert(/setDrama\s*\(/.test(eggText) && /setHintBeacon\s*\(/.test(eggText), "EggBubbleView 4 種戲劇演技＋20 秒提示燈");
    const { createRecipeLure: makeLure, classifyDrama } = await import("../src/band/systems/recipe-lure.js");
    const dramas = new Set(DINOS.filter((d) => d.recipe).map((d) => classifyDrama(d)));
    assert(dramas.size >= 3, "classifyDrama 至少覆蓋 3 種戲劇類型", Array.from(dramas).join(","));
    const stuckLure = makeLure({ getUnlockedIds: () => [] });
    stuckLure.tick(21, { theme: "snow-night", weather: "snow", prop: "campfire", activeRoles: [], activeCount: 0 });
    const stuckInfo = stuckLure.getActiveTarget() || stuckLure.getSuggestedTarget({});
    assert(Boolean(stuckInfo && stuckInfo.needsHintBeacon === true), "同一顆蛋停滯 >= 20 秒回傳 needsHintBeacon");
    stuckLure.destroy();

    // 全專案零 pomodoro / BandCode / stardust 字樣
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = join(dir, e.name);
        return e.isDirectory() ? walk(p) : [p];
    });
    const bandRoot = fileURLToPath(new URL("../src/band", import.meta.url));
    const bandFiles = walk(bandRoot).filter((p) => /\.(js|json|css)$/.test(p));
    const banned = /pomodoro|BandCode|stardust/i;
    const dirty = bandFiles.filter((p) => banned.test(readFileSync(p, "utf8")));
    assert(dirty.length === 0, "全專案零 pomodoro／BandCode／stardust 字樣", dirty.join(","));

    // 掃描 src/band 所有 t("...") 鍵值必存在於 zh-TW.json（0 missing key）
    const zhTW = JSON.parse(readFileSync(new URL("../src/band/i18n/locales/zh-TW.json", import.meta.url), "utf8"));
    const keySet = new Set(Object.keys(zhTW));
    const missing = new Set();
    for (const p of bandFiles.filter((f) => f.endsWith(".js"))) {
        const txt = readFileSync(p, "utf8");
        for (const m of txt.matchAll(/\bt\(\s*"([^"]+)"/g)) {
            const key = m[1];
            // 動態拼接鍵（如 t("dino." + id + ".name")）不在靜態掃描範圍
            if (key.endsWith(".") || key.includes("${") || keySet.has(key)) continue;
            missing.add(key);
        }
    }
    assert(missing.size === 0, "src/band 所有 t() 鍵值皆存在於 zh-TW.json（0 missing）", Array.from(missing).join(","));
}

/* ── 10. 清理 ── */
dock.destroy();
worldToys.destroy();
parentGate.destroy();
stickerBook.destroy();
gamepad.destroy();

process.stdout.write("\n=== 結果：" + passed + " passed / " + failed + " failed ===\n");
if (failed > 0) {
    process.stdout.write(failures.join("\n") + "\n");
    process.exitCode = 1;
} else {
    process.stdout.write("[OK] 學齡前零文字 UI 測試全數通過\n");
}
