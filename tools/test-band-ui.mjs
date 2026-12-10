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
import { readFileSync } from "node:fs";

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
assert(dinoBalls.length === 6, "預設恐龍圓球 = 6（不塞入未解鎖鎖頭）", "實際 " + dinoBalls.length);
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
assert(appliedTheme !== "snow-night", "點世界球切換生態主題", appliedTheme);
assert(appliedWeather !== "snow", "點天氣球切換天氣", appliedWeather);
assert(appliedProp !== "campfire", "點營地道具球切換道具", appliedProp);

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
assert(lockedStickers.length === 18, "未解鎖貼紙 = 18 張", "實際 " + lockedStickers.length);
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

/* ── 9. 清理 ── */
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
