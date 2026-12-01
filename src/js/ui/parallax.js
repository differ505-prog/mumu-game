/**
 * 五層視差場景與章節主題。
 *
 * 層位移係數：sky 0.05／ridge 0.12／midground 0.22／character 0.35／foreground 0.55。
 * 層深越大，位移越大（近景跟手）。
 *
 * T1（視覺工藝重塑）：sky 層改以**真實手繪繪本場景圖**
 * （`./assets/scenes/<theme>.webp`，6 張）作為全幅背景，
 * 取代過往生硬的几何三角形稜線與灰白橢圓點綴。
 *
 * 契約不變：
 *   - 五層 `data-layer`（sky／ridge／midground／character／foreground）齊備
 *   - `DEPTH` 位移係數不變（`visual-parallax` 檢查通過）
 *   - `applyTheme(sceneRoot, theme)` 為唯一的主題切換入口
 */

import { buildSceneLayerVector } from "./scene-vectors.js";

/**
 * @typedef {"sky"|"ridge"|"midground"|"character"|"foreground"} SceneLayer
 */

/** 層位移係數。 */
const DEPTH = {
    sky: 0.05,
    ridge: 0.12,
    midground: 0.22,
    character: 0.35,
    foreground: 0.55
};

/**
 * 可用的手繪繪本場景素材（章節主題 → 檔名）。
 *
 * 全部為**本地離線素材**（嚴禁改用外部 CDN）。
 * @type {Record<string, string>}
 */
const SCENE_ART = {
    christmas: "christmas",
    valley: "valley",
    forest: "forest",
    "ice-age": "ice-age",
    "ice-age-christmas": "ice-age-christmas",
    north: "north"
};

/**
 * 取得章節主題對應的手繪場景圖路徑。
 *
 * 未知主題回退到聖誕場景（不得回傳空字串 —— 空值會讓背景全黑）。
 *
 * @param {string} theme
 * @returns {string}
 */
export function sceneArtUrl(theme) {
    const key = SCENE_ART[theme] ? theme : "christmas";
    return `./assets/scenes/${SCENE_ART[key]}.webp`;
}

/** 章節主題的光色設定。 */
const THEMES = {
    christmas: { sky: "#0a1a3c", glow: "#f1c40f", fog: "#1b2f5e" },
    valley: { sky: "#0f2d3f", glow: "#7fd4c1", fog: "#16414f" },
    forest: { sky: "#12301f", glow: "#8fd694", fog: "#1c4430" },
    "ice-age": { sky: "#16243d", glow: "#bfe8ff", fog: "#243c5e" },
    "ice-age-christmas": { sky: "#2c1f45", glow: "#ffd98a", fog: "#4a3767" },
    north: { sky: "#0b1830", glow: "#9fd0ff", fog: "#172a4d" }
};

/**
 * 建立五層場景。
 * @param {HTMLElement} sceneRoot
 */
export function buildScene(sceneRoot) {
    if (!sceneRoot) return;
    sceneRoot.innerHTML = "";
    sceneRoot.classList.add("scene");

    /** @type {SceneLayer[]} */
    const layers = ["sky", "ridge", "midground", "character", "foreground"];

    for (const layer of layers) {
        const el = document.createElement("div");
        el.className = "scene__layer";
        el.dataset.layer = layer;
        el.dataset.depth = String(DEPTH[layer]);
        el.style.setProperty("--depth", String(DEPTH[layer]));
        sceneRoot.appendChild(el);
    }

    applyTheme(sceneRoot, "christmas");
}

/**
 * 純向量裝飾層可注入的層名。
 * @type {Record<string, boolean>}
 */
const VECTOR_LAYERS = { sky: true, ridge: true, midground: true };

/**
 * 場景色票（可由 content/scenes.json 注入）。
 * @type {any}
 */
let scenePalettes = {};

/**
 * 注入場景色票資料。
 * @param {any} data
 */
export function setScenePalettes(data) {
    scenePalettes = data || {};
}

/**
 * 取得場景色票。
 * @param {string} scene
 */
function paletteFor(scene) {
    return scenePalettes?.[scene]?.palette || THEMES[scene] || THEMES.christmas;
}

/**
 * 套用章節主題（場景色票 ＋ 手繪場景背景）。
 *
 * 規範：所有色值來自 content/scenes.json 的 palette，不得硬編碼。
 *
 * T1：sky 層同步套用對應的**手繪繪本場景圖**（`background-size: cover`、
 * `background-position: center bottom`），並疊加柔和漸層遮罩，
 * 確保頂部 HUD 與底部卡片的文字對比度 >= 4.5:1。
 *
 * @param {HTMLElement} sceneRoot
 * @param {string} theme
 */
export function applyTheme(sceneRoot, theme) {
    if (!sceneRoot) return;
    const p = paletteFor(theme);
    sceneRoot.dataset.theme = theme;
    sceneRoot.style.setProperty("--scene-sky", p.sky);
    sceneRoot.style.setProperty("--scene-glow", p.glow);
    sceneRoot.style.setProperty("--scene-fog", p.fog);
    sceneRoot.style.setProperty("--scene-ridge", p.ridge || p.sky);
    sceneRoot.style.setProperty("--scene-midground", p.midground || p.sky);
    sceneRoot.style.setProperty("--scene-foreground", p.foreground || p.sky);
    applySceneArt(sceneRoot, theme);
    injectVectorLayers(sceneRoot, theme, p);
}

/**
 * 套用手繪場景圖到 sky 層。
 *
 * 以 CSS 變數傳遞背景圖（而非直接寫 `style.backgroundImage`），
 * 讓 `base.css` 得以在同一處定義 `background-size: cover`、
 * `background-position: center bottom` 與柔和漸層遮罩，
 * 避免散落在 JS 與 CSS 兩地造成維護落差。
 *
 * @param {HTMLElement} sceneRoot
 * @param {string} theme
 */
function applySceneArt(sceneRoot, theme) {
    const rel = sceneArtUrl(theme);
    let resolved = rel;
    if (typeof document !== "undefined" && document.baseURI) {
        try {
            resolved = new URL(rel, document.baseURI).href;
        } catch {
            resolved = rel;
        }
    }
    sceneRoot.style.setProperty("--scene-art", `url("${resolved}")`);
}

/**
 * 為 sky / ridge / midground 層注入純向量 SVG 裝飾。
 *
 * A2：每次切換場景都會重繪，確保色彩與當前 palette 完全一致。
 *
 * @param {HTMLElement} sceneRoot
 * @param {string} theme
 * @param {any} p 色票
 */
function injectVectorLayers(sceneRoot, theme, p) {
    if (!sceneRoot.isConnected && !sceneRoot.parentElement) return;
    const weather = scenePalettes?.[theme]?.weather || "snow";
    sceneRoot.querySelectorAll(".scene__layer").forEach((/** @type {HTMLElement} */ layer) => {
        const name = /** @type {"sky"|"ridge"|"midground"} */ (layer.dataset.layer || "");
        layer.querySelectorAll(".scene-vectors").forEach((old) => old.remove());
        if (!VECTOR_LAYERS[name]) return;
        const svg = buildSceneLayerVector({
            layer: name,
            palette: { ...p, weather },
            width: 1600,
            height: 600
        });
        if (!svg) return;
        layer.insertAdjacentHTML("afterbegin", svg);
    });
}

/**
 * 依層深位移各層。
 *
 * Step 120：支援**水平位移**。
 *   - 兩參數 `setParallax(root, x, y)` → 水平與垂直位移
 *   - 單參數 `setParallax(root, y)` → 向後相容，視為**垂直**位移
 *
 * @param {HTMLElement} sceneRoot
 * @param {number} x 水平位移（像素）
 * @param {number} [y] 垂直位移（像素）
 */
export function setParallax(sceneRoot, x, y = 0) {
    if (!sceneRoot) return;
    // 向後相容：單參數呼叫視為垂直位移
    const dx = y === 0 ? 0 : x;
    const dy = y === 0 ? x : y;

    Array.from(sceneRoot.querySelectorAll(".scene__layer")).forEach((/** @type {HTMLElement} */ layer) => {
        const depth = Number(layer.dataset.depth ?? layer.style.getPropertyValue("--depth") ?? 0);
        layer.style.transform =
            `translate3d(${(dx * depth).toFixed(2)}px, ${(dy * depth).toFixed(2)}px, 0)`;
    });
}

/**
 * 銷毀場景。
 * @param {HTMLElement} sceneRoot
 */
export function destroyScene(sceneRoot) {
    if (!sceneRoot) return;
    sceneRoot.innerHTML = "";
    sceneRoot.classList.remove("scene");
    delete sceneRoot.dataset.theme;
}

/**
 * 取得主題光色（供其他模組使用）。
 * @param {string} theme
 * @returns {{ sky:string, glow:string, fog:string }}
 */
export function themeColors(theme) {
    return THEMES[theme] || THEMES.christmas;
}

/**
 * 章節到主題的對應。
 *
 * 索引對應 story-arcs.json 的 chapter 0–5：
 * christmas / valley / forest / ice-age / ice-age-christmas / north。
 *
 * @param {number} chapter
 * @returns {string}
 */
export function themeForChapter(chapter) {
    const map = ["christmas", "valley", "forest", "ice-age", "ice-age-christmas", "north"];
    return map[chapter] || "christmas";
}