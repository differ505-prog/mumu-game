/**
 * 選項視覺描述（T2：3D 繪本立體卡牌）。
 *
 * 舊實作有兩個獨立且互不知情的來源：
 *   1. 答案鈕（main.js）以**索引**取 OPTION_GLYPHS[i % n] —— 因此
 *      「羊」可能配上雪花、「鳥」可能配上禮物盒，與題意完全無關。
 *   2. 視覺圖卡（a11y.js）另走一套渲染，只顯示序號 + 文字／圖片。
 *
 * 兩者對同一題會畫出不同的東西，幼兒無法把「看到的圖」對到「該按的鈕」。
 *
 * T2（視覺工藝重塑）：本模組為唯一事實來源，並且——
 *   - **24 隻動物自動對應真實 3D 透明去背圖**
 *     （`./assets/items/animals/<id>.webp`，與 content/items.json 的
 *     `animals` 軸 24 個 id 完全一致）
 *   - **嚴禁重複畫兩次幾何圖形**：當選項具有真實圖片時，卡片主體
 *     只渲染一張清晰的 `<img class="option-art">`（高 >= 64px），
 *     **不再**畫中央空心圓／菱形／六角形
 *   - 序號徽章改為**左上角精巧圓形序號徽章**（1／2／3），
 *     色彩與形狀仍由序號唯一決定（維持 1:1 視覺配對）
 *   - 文字以**底部清晰中文大字**呈現
 *
 * 零 Emoji 原則：所有徽章皆為內嵌 SVG（currentColor）。
 */

/**
 * 24 隻動物的本地 3D 透明去背圖路徑。
 *
 * 與 content/items.json → `animals` 軸的 id 一一對應
 * （crab／fish／bird／cat／dog／rabbit／panda／frog／elephant／lion／
 *   tiger／monkey／pig／cow／sheep／horse／duck／chicken／goat／
 *   sheep2／horse2／fox／owl／bear）。
 * @type {ReadonlySet<string>}
 */
export const ANIMAL_IDS = new Set([
    "crab", "fish", "bird", "cat", "dog", "rabbit", "panda", "frog",
    "elephant", "lion", "tiger", "monkey", "pig", "cow", "sheep", "horse",
    "duck", "chicken", "goat", "sheep2", "horse2", "fox", "owl", "bear"
]);

/**
 * 序號徽章的幾何形狀（viewBox 0 0 40 40，中心 20,20）。
 *
 * 每個形狀為單一 path/stroke 指令組合，純幾何、幼兒可辨識。
 * @type {string[]}
 */
export const BADGE_SHAPES = [
    // ① 圓
    '<circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="3"/>',
    // ② 菱形
    '<path d="M20 5 35 20 20 35 5 20Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>',
    // ③ 六角形
    '<path d="M20 5 33 12.5 33 27.5 20 35 7 27.5 7 12.5Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>',
    // ④ 方形
    '<rect x="6" y="6" width="28" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="3"/>',
    // ⑤ 三角形
    '<path d="M20 5 35 32H5Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>',
    // ⑥ 星形（五角）
    '<path d="M20 4 24.6 14.2 35.6 15.4 27.3 22.6 29.7 33.4 20 27.6 10.3 33.4 12.7 22.6 4.4 15.4 15.4 14.2Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>',
    // ⑦ 半圓（上）
    '<path d="M6 22a14 14 0 0 1 28 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    // ⑧ 十字
    '<path d="M20 6v28M6 20h28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
];

/**
 * 序號徽章的配色（高對比色票；皆為亮色以在深藍底上清楚可辨）。
 *
 * 索引與 BADGE_SHAPES 一一對應 —— 第 n 個序號永遠是同一個顏色 ＋ 同一個形狀。
 * @type {string[]}
 */
export const BADGE_COLORS = [
    "#f1c40f", // ① 暖金
    "#4fd1c5", // ② 藍綠
    "#ff8a70", // ③ 珊瑚
    "#a78bfa", // ④ 淡紫
    "#7ee787", // ⑤ 嫩綠
    "#ffd166", // ⑥ 琥珀
    "#67e8f9", // ⑦ 水藍
    "#ff9ff3" // ⑧ 桃粉
];

/**
 * 序號徽章的 SVG 樣式（供 CSS 設定尺寸）。
 * @param {number} index 序號（1 起算）
 * @returns {string} SVG 字串
 */
export function badgeSvg(index) {
    const i = Math.max(0, (Math.floor(index) || 1) - 1);
    const shape = BADGE_SHAPES[i % BADGE_SHAPES.length];
    const color = BADGE_COLORS[i % BADGE_COLORS.length];
    return `<svg class="option-badge__shape" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false">
        <g style="color:${color}">${shape}</g>
    </svg>`;
}

/**
 * 徽章底色（SVG 的 fill，用於整顆徽章的圓角底）。
 * @param {number} index 序號（1 起算）
 * @returns {string} 色碼
 */
export function badgeColor(index) {
    const i = Math.max(0, (Math.floor(index) || 1) - 1);
    return BADGE_COLORS[i % BADGE_COLORS.length];
}

/**
 * 序號徽章的完整 HTML（左上角精巧圓形序號徽章 ＋ 數字）。
 *
 * 序號文字與幾何形狀**同時**出現，色彩與形狀皆由序號唯一決定 ——
 * 因此答案鈕與視覺圖卡必定 1:1 對應，且不會出現內容錯配。
 *
 * @param {number} index 序號（1 起算）
 * @returns {string} HTML 字串（僅含靜態 SVG 與數字，無內容型資料）
 */
export function badgeMarkup(index) {
    const no = Math.max(1, Math.floor(index) || 1);
    return `<span class="option-badge" style="--badge-color:${badgeColor(no)}" aria-hidden="true">
        ${badgeSvg(no)}
        <span class="option-badge__no">${no}</span>
    </span>`;
}

/**
 * 以選項 id 決定穩定的剪影索引（相容層：保留舊 API 以免破壞既有呼叫）。
 *
 * **不得**改用陣列索引 —— 索引會隨選項排序漂移，
 * 造成「同一個選項在不同回合變成不同圖示」的錯亂配對。
 *
 * @param {string} id
 * @returns {number}
 */
export function glyphIndexFor(id) {
    const key = String(id ?? "");
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    return hash % BADGE_SHAPES.length;
}

/**
 * 取得選項的真實 3D 圖片路徑。
 *
 * 優先序：
 *   1. 選項自帶的 `image`（內容資料已指定圖片時）
 *   2. 動物 id 自動對應 `./assets/items/animals/<id>.webp`
 *
 * @param {string} id 選項 id
 * @param {string} [image] 選項自帶的圖片路徑
 * @returns {string} 圖片路徑（空字串代表無圖）
 */
export function optionArtPath(id, image) {
    const explicit = typeof image === "string" ? image.trim() : "";
    if (explicit) return explicit;

    const key = String(id ?? "");
    if (!ANIMAL_IDS.has(key)) return "";
    return `./assets/items/animals/${key}.webp`;
}

/**
 * 選項的統一視覺描述（答案鈕與視覺圖卡共用）。
 *
 * @typedef {{
 *   no: number,
 *   id: string,
 *   image: string,
 *   label: string,
 *   badge: string,
 *   badgeColor: string,
 *   glyph: string,
 *   hasImage: boolean
 * }} OptionView
 */

/**
 * 產生一組選項的統一視覺描述。
 *
 * 答案鈕（main.js）與視覺圖卡（a11y.js）都呼叫本函式，
 * 因此同一題在兩處的序號、圖片與徽章必定**完全一致**。
 *
 * @param {Array<{ id?: unknown, label?: unknown, image?: unknown }>} options
 * @returns {OptionView[]}
 */
export function describeOptions(options) {
    const list = Array.isArray(options) ? options : [];

    return list.map((/** @type {any} */ o, /** @type {number} */ i) => {
        const id = String(o?.id ?? i);
        const label = typeof o?.label === "string" ? o.label : "";
        const no = i + 1;
        // T2：動物 id 自動對應 3D 去背圖（無圖選項才留空）
        const image = optionArtPath(id, typeof o?.image === "string" ? o.image : "");
        return {
            no,
            id,
            image,
            label,
            badge: badgeMarkup(no),
            badgeColor: badgeColor(no),
            // 相容欄位：舊呼叫端讀取 glyph（剪影），改為幾何徽章的形狀
            glyph: badgeSvg(no),
            hasImage: Boolean(image)
        };
    });
}

/**
 * 單一選項的統一視覺描述（相容層）。
 *
 * @param {any} option
 * @param {number} index
 * @returns {OptionView}
 */
export function describeOption(option, index) {
    const [view] = describeOptions([option]);
    if (!view) {
        const id = String(option?.id ?? index);
        return {
            no: index + 1,
            id,
            image: "",
            label: "",
            badge: badgeMarkup(index + 1),
            badgeColor: badgeColor(index + 1),
            glyph: badgeSvg(index + 1),
            hasImage: false
        };
    }
    return view;
}
