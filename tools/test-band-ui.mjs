/**
 * 木木的桌角恐龍合奏團 — UI 層煙霧測試（jsdom）。
 *
 * 目的：在無瀏覽器環境下驗證 DOM 疊層（BandDock / EnvironmentPanel /
 * CodexModal / PomodoroWidget / AchievementToast）確實能建立、渲染、
 * 回應互動，且所有按鈕皆符合 44px 觸控熱區與鍵盤可及性要求。
 *
 * 執行：`node tools/test-band-ui.mjs`
 */

import { JSDOM } from "jsdom";

/** @type {any} */
let passed = 0;
/** @type {any} */
let failed = 0;
/** @type {string[]} */
const failures = [];

/**
 * 記錄一項斷言結果。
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

/* ── 載入模組（在 jsdom 全域下執行）── */
const { createBandDock } = await import("../src/band/ui/BandDock.js");
const { createEnvironmentPanel } = await import("../src/band/ui/EnvironmentPanel.js");
const { createCodexModal } = await import("../src/band/ui/CodexModal.js");
const { createPomodoroWidget } = await import("../src/band/ui/PomodoroWidget.js");
const { createAchievementToast } = await import("../src/band/ui/AchievementToast.js");
const { initI18n, setLocale } = await import("../src/band/i18n/i18n.js");
const { createDefaultSave } = await import("../src/band/state/save-manager.js");

initI18n("zh-TW");

/* ── 建立假的 mixer / app 脈絡 ── */
const save = createDefaultSave();

/** @type {any[]} */
const slots = [];
for (let i = 0; i < 6; i++) slots.push({ dinoId: null, status: "empty", muted: false, solo: false });

const mixer = {
    isPlaying: () => false,
    start: () => {},
    stop: () => {},
    getSlotsState: () => slots,
    assignSlot: (index, dinoId) => {
        if (index >= 0 && index < slots.length) {
            slots[index].dinoId = dinoId;
            slots[index].status = "active";
        }
    },
    clearSlot: (index) => {
        if (index >= 0 && index < slots.length) {
            slots[index].dinoId = null;
            slots[index].status = "empty";
        }
    },
    toggleMuteSlot: () => {},
    toggleSoloSlot: () => {},
    shuffleBand: () => {},
    setBpm: () => {}
};

/** @type {any[]} */
const trackCalls = [];
const tracker = {
    add: (key, amount) => {
        trackCalls.push([key, amount]);
        return [];
    },
    set: () => [],
    recordTheme: () => [],
    recordWeather: () => [],
    recordProp: () => [],
    recordHatch: () => []
};

const app = {
    save,
    mixer,
    tracker,
    barMode: false,
    game: { scene: { getScene: () => null } },
    syncSlots: () => {},
    setBarMode: () => {},
    persist: () => {},
    applyBandSnapshot: () => {},
    sendDinoToStage: () => {},
    soloDino: () => {}
};

const uiRoot = document.getElementById("band-ui-root");

/* ── 1. BandDock ── */
process.stdout.write("\n[1] BandDock 底部樂手列\n");
const dock = createBandDock(uiRoot, app);
dock.render();

assert(!!document.querySelector(".band-dock"), "BandDock 根節點已建立");
const dockButtons = Array.from(document.querySelectorAll(".band-dock button"));
assert(dockButtons.length >= 8, "工具列按鈕數量 >= 8", "實際 " + dockButtons.length);
assert(
    dockButtons.every((b) => b.classList.contains("band-btn")),
    "所有工具列按鈕皆使用 band-btn 樣式"
);
assert(
    dockButtons.every((b) => b.getAttribute("aria-label") || b.textContent.trim().length > 0),
    "所有工具列按鈕皆具 aria-label 或可讀文字"
);
const dockCards = Array.from(document.querySelectorAll(".band-card"));
assert(dockCards.length === 24, "樂手卡片總數 = 24", "實際 " + dockCards.length);
assert(
    dockCards.filter((c) => c.classList.contains("band-card--locked")).length === 18,
    "未解鎖卡片 = 18（6 隻預設解鎖）",
    "實際 " + dockCards.filter((c) => c.classList.contains("band-card--locked")).length
);
const filters = Array.from(document.querySelectorAll(".band-dock__filters button"));
assert(filters.length === 6, "聲部篩選膠囊 = 6（全部 + 5 聲部）", "實際 " + filters.length);

/* 點擊卡片 → 送上舞台 */
const unlockedCard = dockCards.find((c) => !c.classList.contains("band-card--locked"));
if (unlockedCard) {
    unlockedCard.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
}
assert(slots.some((s) => s.dinoId !== null), "點擊樂手卡片可送上舞台");

/* 分享碼彈窗 */
const shareBtn = document.getElementById("band-share");
if (shareBtn) shareBtn.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
const codeInput = /** @type {any} */ (document.querySelector(".band-code-input"));
assert(!!codeInput, "分享碼彈窗可開啟並產生 MUMU1- 碼");
assert(
    !!codeInput && String(codeInput.value).startsWith("MUMU1-"),
    "分享碼前綴正確",
    codeInput ? String(codeInput.value).slice(0, 12) : "n/a"
);
const importBtn = Array.from(document.querySelectorAll(".band-modal button")).find((b) => b.textContent === "匯入");
if (importBtn) {
    const inputs = document.querySelectorAll(".band-code-input");
    if (inputs[1]) /** @type {any} */ (inputs[1]).value = "MUMU1-INVALID";
    importBtn.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
}
const statusEl = document.querySelector(".band-modal [role='status']");
assert(!!statusEl && statusEl.textContent.length > 0, "非法分享碼顯示錯誤訊息");
assert(trackCalls.some((c) => c[0] === "shareCount"), "開啟分享碼計入 shareCount 成就統計");

/* ── 2. EnvironmentPanel ── */
process.stdout.write("\n[2] EnvironmentPanel 環境抽屜\n");
const panel = createEnvironmentPanel(uiRoot, app);
panel.open();
assert(panel.isOpen() === true, "抽屜可開啟");
const themeBtns = Array.from(document.querySelectorAll(".band-grid .band-btn"));
assert(themeBtns.length === 3, "生態主題卡 = 3", "實際 " + themeBtns.length);
assert(
    document.querySelectorAll("input[type='range']").length >= 6,
    "音量滑桿 + BPM 滑桿 >= 6",
    "實際 " + document.querySelectorAll("input[type='range']").length
);
const localeBtns = Array.from(document.querySelectorAll(".band-panel button")).filter((b) =>
    ["繁中", "簡中", "EN", "日本語"].includes(b.textContent.trim())
);
assert(localeBtns.length === 4, "語系切換鈕 = 4", "實際 " + localeBtns.length);
if (localeBtns[2]) localeBtns[2].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
assert(app.save.locale === "en", "切換至 EN 語系並寫入存檔", app.save.locale);
setLocale("zh-TW");
app.save.locale = "zh-TW";

/* ── 3. CodexModal ── */
process.stdout.write("\n[3] CodexModal 圖鑑\n");
const codex = createCodexModal(uiRoot, app);
codex.open();
const codexCards = Array.from(document.querySelectorAll(".band-codex__card, .band-codex-card"));
assert(codexCards.length === 24, "圖鑑卡片 = 24", "實際 " + codexCards.length);
const codexBox = document.querySelector(".band-codex, .band-codex__box, .band-modal--codex") || document.querySelectorAll(".band-modal")[1];
const codexText = codexBox ? codexBox.textContent : "";
assert(/\d\s*\/\s*24/.test(codexText), "圖鑑顯示收集進度 X / 24", codexText.slice(0, 60));

/* ── 4. PomodoroWidget ── */
process.stdout.write("\n[4] PomodoroWidget 番茄鐘\n");
const pomo = createPomodoroWidget(uiRoot, app);
assert(!!document.querySelector(".band-pomo"), "番茄鐘迷你膠囊已建立");
assert(
    !!document.querySelector(".band-pomo__time"),
    "番茄鐘顯示 MM:SS"
);
assert(
    !!document.querySelector(".band-pomo__stardust"),
    "番茄鐘顯示星塵數量"
);

/* ── 5. AchievementToast ── */
process.stdout.write("\n[5] AchievementToast 成就通知\n");
const toasts = createAchievementToast(uiRoot, app);
toasts.show({ titleKey: "ach.first-note.title", descKey: "ach.first-note.desc" });
assert(document.querySelectorAll(".band-toast").length === 1, "成就通知卡可顯示");
toasts.show({ titleKey: "ach.full-band.title", descKey: "ach.full-band.desc" });
assert(document.querySelectorAll(".band-toast").length === 1, "多筆成就排隊不重疊（同時僅 1 張）");

/* ── 6. 無障礙與觸控熱區（靜態 CSS 檢查） ── */
process.stdout.write("\n[6] 設計系統 / 無障礙靜態檢查\n");
const { readFileSync } = await import("node:fs");
const css = readFileSync(new URL("../src/styles/band.css", import.meta.url), "utf8");
assert(/--band-touch:\s*44px/.test(css), "CSS 定義 44px 最小觸控熱區");
assert(/:focus-visible/.test(css), "CSS 含 focus-visible 焦點樣式");
assert(/prefers-reduced-motion/.test(css), "CSS 含 prefers-reduced-motion 降動態");
assert(/@media \(max-width: 768px\)/.test(css), "CSS 含 768px RWD 斷點");
assert(/@media \(max-width: 480px\)/.test(css), "CSS 含 480px RWD 斷點");
assert(/body\.bar-mode/.test(css), "CSS 含底部窄條模式樣式");
assert(/band-demo-lock/.test(css), "CSS 含 Demo 願望清單引導卡樣式");

/* ── 7. 桌角窄條模式的滑鼠穿透接線（主行程 ↔ preload ↔ 場景） ── */
process.stdout.write("\n[7] 桌角窄條滑鼠穿透接線\n");
{
    const { readFileSync: readSync } = await import("node:fs");
    const root = new URL("../", import.meta.url);
    const mainSrc = readSync(new URL("electron/main.cjs", root), "utf8");
    const preloadSrc = readSync(new URL("electron/preload.cjs", root), "utf8");
    const stageSrc = readSync(new URL("src/band/scenes/StageScene.js", root), "utf8");

    // 主行程必須註冊 pointer-region 處理器
    assert(/ipcMain\.on\("pointer-region"/.test(mainSrc), "main.cjs 註冊 pointer-region IPC 處理器");
    // main.cjs 必須依區域切換 setIgnoreMouseEvents
    assert(/setIgnoreMouseEvents\(value === "sky", \{ forward: true \}\)/.test(mainSrc), "main.cjs 天空區以 forward 模式開啟穿透");
    // preload 必須暴露 reportPointerRegion
    assert(/reportPointerRegion/.test(preloadSrc), "preload.cjs 暴露 reportPointerRegion");
    // 場景必須實際回報區域（不可只有 handler 而無呼叫端）
    assert(/reportPointerRegion\(region\)/.test(stageSrc), "StageScene 實際回報指標區域");
    assert(/reportPointerRegion\("interactive"\)/.test(stageSrc), "StageScene 指標離開畫布時恢復可點擊");
    // 純瀏覽器模式必須安全降級（不得拋錯）
    assert(/if \(!bridge \|\| typeof bridge\.reportPointerRegion !== "function"\) return;/.test(stageSrc), "純瀏覽器模式安全降級不拋錯");

    // 所有 preload 呼叫與 main 註冊的 IPC channel 必須完全對齊
    const handlers = new Set(
        [...mainSrc.matchAll(/ipcMain\.(?:handle|on)\("([^"]+)"/g)].map((m) => m[1])
    );
    const invoked = new Set(
        [...preloadSrc.matchAll(/safeInvoke\("([^"]+)"|ipcRenderer\.send\("([^"]+)"/g)]
            .map((m) => m[1] || m[2])
    );
    const orphans = [...invoked].filter((c) => !handlers.has(c));
    const unused = [...handlers].filter((c) => !invoked.has(c));
    assert(orphans.length === 0, "preload 呼叫的 IPC channel 全部在主行程有對應處理器", orphans.join(", "));
    assert(unused.length === 0, "主行程註冊的 IPC channel 全部被 preload 使用", unused.join(", "));

    // steam-bridge 依賴的桌面 API 必須由 preload 提供
    const bridgeSrc = readSync(new URL("src/band/platform/steam-bridge.js", root), "utf8");
    const required = new Set(
        [...bridgeSrc.matchAll(/bridge\.([a-zA-Z]+)/g)].map((m) => m[1])
    );
    const missing = [...required].filter((name) => !new RegExp("\\b" + name + ":").test(preloadSrc));
    assert(missing.length === 0, "steam-bridge 依賴的桌面 API 全部由 preload 提供", missing.join(", "));
}

/* ── 7b. Round 2 回歸斷言（Demo 隔離、語系標題同步、星塵同步、流星抓拍時序） ── */
process.stdout.write("\n[7b] Round 2 回歸斷言\n");
{
    // 正式版環境抽屜不得顯示 Demo 鎖定卡
    assert(document.querySelectorAll(".band-demo-lock").length === 0, "正式版不顯示 Demo 鎖定卡");

    // 切語系後環境抽屜標題同步更新
    setLocale("en");
    panel.render();
    const enTitle = document.querySelector(".band-panel h2")?.textContent || "";
    assert(/Environment|Settings/i.test(enTitle), "切語系同步更新環境抽屜標題", enTitle);
    setLocale("zh-TW");
    panel.render();

    // 星塵顯示同步 app.save.stardust
    app.save.stardust = 185;
    pomo.render();
    const dustText = document.querySelector(".band-pomo__stardust")?.textContent || "";
    assert(dustText.includes("185"), "番茄鐘星塵膠囊同步 save.stardust", dustText);

    // 流星抓拍時序與啟動檢查
    const { readFileSync: readSync2 } = await import("node:fs");
    const root2 = new URL("../", import.meta.url);
    const starSrc = readSync2(new URL("src/band/systems/StarCatchMiniGame.js", root2), "utf8");
    const wiringSrc = readSync2(new URL("src/band/systems/gameplay-wiring.js", root2), "utf8");
    assert(/targetMs - travel - this\.nowMs\(\)/.test(starSrc), "流星抓拍 spawnDelay 扣減飛行時間對齊拍點");
    assert(/if \(starCatch && starCatch\.isActive\(\)\) return;/.test(wiringSrc), "按 C 啟動流星抓拍邏輯正確（未啟動時可開啟）");
    assert(/isStarCatchActive/.test(wiringSrc), "gameplay-wiring 匯出 isStarCatchActive");
}

/* ── 8. 清理 ── */
dock.destroy();
panel.destroy();
codex.destroy();
pomo.destroy();
toasts.destroy();

process.stdout.write("\n=== 結果：" + passed + " passed / " + failed + " failed ===\n");
if (failed > 0) {
    process.stdout.write(failures.join("\n") + "\n");
    process.exitCode = 1;
} else {
    process.stdout.write("[OK] UI 層煙霧測試全數通過\n");
}
