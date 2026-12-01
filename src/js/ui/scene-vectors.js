/**
 * 場景純向量裝飾層生成器。
 *
 * 設計原則：100% 程序化 SVG（零 PNG、零 base64），因此：
 *  - 離線體積不增加（每層 < 1 KB 的 path data）
 *  - 可依 palette 即時著色，任意場景皆適用
 *  - 縮放不失真，手機 / 桌機皆銳利
 *
 * 提供三種層型別：
 *  - ridge   遠山（多峰折線 + 雪頂）
 *  - forest  針葉樹林（三角疊層）
 *  - crystal 冰晶（菱形 / 六角稜柱）
 *
 * T1（視覺工藝重塑）：sky 層**不再**渲染突兀的大灰白橢圓光暈
 * （該橢圓疊在手繪背景上會形成「灰白大橢圓」的生硬亮斑）。
 * 改為極輕量的**柔和星芒／暖光點綴**（小徑徑、極低透明度），
 * 讓精緻的手繪小屋、瀑布與極光保持清晰可見。
 */

/**
 * 包裝成完整 SVG 字串。
 * @param {string} inner 內部 markup
 * @param {number} width  viewBox 寬
 * @param {number} height viewBox 高
 * @param {string} cls    額外 class
 * @returns {string} SVG 字串
 */
function wrapSvg(inner, width, height, cls) {
    return (
        `<svg class="scene-vectors ${cls}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"` +
        ` xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`
    );
}

/**
 * 天空層：柔和星芒點綴（極輕量，絕不遮擋手繪背景主體）。
 *
 * T1：過往此層渲染的是兩個**超大橢圓**（rx 達寬度 34%），在手繪場景圖上
 * 形成明顯的「灰白大橢圓」生硬亮斑，嚴重損害畫面質感。
 * 現改為小徑徑、低透明度的星芒點綴（暖光 ＋ 冷光各數顆），
 * 既保留「夜空有星星」的童話氛圍，又不會蓋住小屋、瀑布與極光。
 *
 * @param {object} opts 選項
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.glow
 * @param {string} opts.fog
 * @returns {string} SVG 字串
 */
export function buildAuroraSvg({ width, height, glow, fog }) {
    // 固定座標（不隨機）→ 每次渲染一致，且刻意避開畫面中央的繪本主體
    /** @type {Array<[number, number, number]>} */
    const warmStars = [
        [0.08, 0.14, 1.5],
        [0.21, 0.08, 1.1],
        [0.35, 0.17, 1.3],
        [0.47, 0.09, 1.0],
        [0.62, 0.19, 1.4],
        [0.74, 0.11, 1.1],
        [0.88, 0.21, 1.5],
        [0.94, 0.07, 1.0]
    ];
    /** @type {Array<[number, number, number]>} */
    const coolStars = [
        [0.14, 0.26, 1.0],
        [0.29, 0.31, 0.9],
        [0.43, 0.24, 1.1],
        [0.58, 0.34, 0.9],
        [0.69, 0.27, 1.0],
        [0.83, 0.38, 0.9],
        [0.05, 0.42, 0.9]
    ];

    /**
     * 產生一顆四芒星（柔和、不刺眼）。
     * @param {number} cx 中心 X（viewBox 座標）
     * @param {number} cy 中心 Y
     * @param {number} r 半徑
     * @param {string} color 顏色
     * @param {number} opacity 透明度
     * @returns {string}
     */
    const star = (cx, cy, r, color, opacity) => {
        const x = cx * width;
        const y = cy * height;
        const arm = r * 3.4;
        return (
            `<path class="scene-vec__star" d="M${x.toFixed(1)} ${(y - arm).toFixed(1)}` +
            ` L${(x + r * 0.7).toFixed(1)} ${(y - r * 0.7).toFixed(1)}` +
            ` L${(x + arm).toFixed(1)} ${y.toFixed(1)}` +
            ` L${(x + r * 0.7).toFixed(1)} ${(y + r * 0.7).toFixed(1)}` +
            ` L${x.toFixed(1)} ${(y + arm).toFixed(1)}` +
            ` L${(x - r * 0.7).toFixed(1)} ${(y + r * 0.7).toFixed(1)}` +
            ` L${(x - arm).toFixed(1)} ${y.toFixed(1)}` +
            ` L${(x - r * 0.7).toFixed(1)} ${(y - r * 0.7).toFixed(1)} Z"` +
            ` fill="${color}" opacity="${opacity}"/>`
        );
    };

    const marks = [
        ...warmStars.map(([sx, sy, sr]) => star(sx, sy, sr, glow, 0.16)),
        ...coolStars.map(([sx, sy, sr]) => star(sx, sy, sr, fog, 0.12))
    ].join("");

    return wrapSvg(
        `<g class="scene-vec__stars" aria-hidden="true">${marks}</g>`,
        width,
        height,
        "scene-vectors--sky"
    );
}

/**
 * 產生某一層的場景向量 SVG。
 *
 * T1（視覺工藝重塑）：手繪場景圖已提供完整的山景與樹林，
 * 因此 ridge / midground 層**不再**注入生硬的大三角形樹林與遠山稜線
 * （實機截圖顯示這些幾何圖會覆蓋手繪精緻細節）。
 * 改為回傳空字串（該層由 CSS 的柔和霧氣漸層負責縱深）。
 *
 * sky 層則保留極輕量的星芒點綴。
 *
 * @param {object} opts 選項
 * @param {"sky"|"ridge"|"midground"} opts.layer 目標層
 * @param {object} opts.palette 場景色票
 * @param {number} opts.width    viewBox 寬
 * @param {number} opts.height   viewBox 高
 * @returns {string} SVG 字串（空字串代表該層不注入）
 */
export function buildSceneLayerVector({ layer, palette, width = 1600, height = 600 }) {
    const glow = palette.glow || "#f1c40f";
    const fog = palette.fog || "#cfe4f2";

    if (layer === "sky") {
        return buildAuroraSvg({ width, height, glow, fog });
    }
    // ridge / midground：交由 CSS 柔和漸層處理，避免幾何樹林覆蓋手繪背景
    return "";
}
