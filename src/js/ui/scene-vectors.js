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
 */

/**
 * 以固定亂數序列產生可重現的隨機數（避免每次渲染不一致）。
 * @param {number} seed 種子
 * @returns {() => number} 0~1 亂數函式
 */
function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
        a += 0x6d2b79f5;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * 生成一段折線 path 的 data 屬性（不含 `d=`）。
 * @param {Array<Array<number>>} pts 節點座標
 * @returns {string} path data
 */
function polylineData(pts) {
    return pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`).join(" ");
}

/**
 * 生成遠山層：主稜線 + 副稜 + 雪頂。
 * @param {object} opts 選項
 * @param {number} opts.width  viewBox 寬
 * @param {number} opts.height viewBox 高
 * @param {number} opts.peaks  主峰數量
 * @param {number} opts.seed   亂數種子
 * @param {string} opts.base   山體填色
 * @param {string} opts.snow   雪頂填色
 * @returns {string} SVG group markup
 */
function buildRidge({ width, height, peaks, seed, base, snow }) {
    const rnd = mulberry32(seed);
    const pts = [[0, height]];
    const step = width / peaks;
    for (let i = 0; i <= peaks; i += 1) {
        const x = i * step;
        const peak = height * (0.18 + rnd() * 0.42);
        pts.push([x + step * 0.5, peak]);
        if (i < peaks) pts.push([x + step, height * (0.5 + rnd() * 0.28)]);
    }
    pts.push([width, height]);
    const ridge = polylineData(pts);

    // 雪頂：沿稜線取每個峰頂往下切一小段
    const caps = [];
    for (let i = 1; i < pts.length - 2; i += 1) {
        const pt = pts[i];
        if (pt[1] > height * 0.52) continue;
        const span = step * 0.28 * (0.6 + rnd() * 0.6);
        const drop = height * 0.1 * (0.5 + rnd());
        caps.push(
            `<path d="M${(pt[0] - span).toFixed(1)} ${(pt[1] + drop).toFixed(1)}` +
                ` L${pt[0].toFixed(1)} ${pt[1].toFixed(1)}` +
                ` L${(pt[0] + span).toFixed(1)} ${(pt[1] + drop * 0.8).toFixed(1)} Z"` +
                ` fill="${snow}" opacity="0.85"/>`
        );
    }
    return (
        `<g class="scene-vec scene-vec--ridge">` +
        `<path d="${ridge}" fill="${base}"/>` +
        caps.join("") +
        `</g>`
    );
}

/**
 * 生成針葉樹林層。
 * @param {object} opts 選項
 * @param {number} opts.width  viewBox 寬
 * @param {number} opts.height viewBox 高
 * @param {number} opts.count  樹數量
 * @param {number} opts.seed   亂數種子
 * @param {string} opts.base   樹體填色
 * @param {string} opts.snow   雪枝填色
 * @returns {string} SVG group markup
 */
function buildForest({ width, height, count, seed, base, snow }) {
    const rnd = mulberry32(seed);
    const trees = [];
    for (let i = 0; i < count; i += 1) {
        const x = (width / count) * (i + 0.5) + (rnd() - 0.5) * (width / count) * 0.7;
        const th = height * (0.45 + rnd() * 0.45);
        const ty = height - th;
        const w = th * 0.34;
        const tier = (cy, halfW, hh) =>
            `<path d="M${(x - halfW).toFixed(1)} ${cy.toFixed(1)} L${x.toFixed(1)} ${(cy - hh).toFixed(1)}` +
            ` L${(x + halfW).toFixed(1)} ${cy.toFixed(1)} Z" fill="${base}"/>`;
        trees.push(
            `<g class="scene-vec__tree">` +
            `<rect x="${(x - w * 0.09).toFixed(1)}" y="${ty.toFixed(1)}" width="${(w * 0.18).toFixed(1)}"` +
            ` height="${th.toFixed(1)}" fill="${base}"/>` +
            tier(ty + th * 0.34, w, th * 0.34) +
            tier(ty + th * 0.62, w * 0.78, th * 0.32) +
            tier(ty + th * 0.88, w * 0.56, th * 0.3) +
            `<path d="M${(x - w * 0.34).toFixed(1)} ${(ty + th * 0.34).toFixed(1)}` +
            ` L${x.toFixed(1)} ${(ty + th * 0.34 - th * 0.34).toFixed(1)}` +
            ` L${(x + w * 0.34).toFixed(1)} ${(ty + th * 0.34).toFixed(1)} Z"` +
            ` fill="${snow}" opacity="0.22"/>` +
            `</g>`
        );
    }
    return `<g class="scene-vec scene-vec--forest">${trees.join("")}</g>`;
}

/**
 * 生成冰晶層（六角稜柱群）。
 * @param {object} opts 選項
 * @param {number} opts.width  viewBox 寬
 * @param {number} opts.height viewBox 高
 * @param {number} opts.count  晶體數量
 * @param {number} opts.seed   亂數種子
 * @param {string} opts.base   晶體填色
 * @param {string} opts.glow   晶體描邊 / 高光
 * @returns {string} SVG group markup
 */
function buildCrystal({ width, height, count, seed, base, glow }) {
    const rnd = mulberry32(seed);
    const shards = [];
    for (let i = 0; i < count; i += 1) {
        const x = rnd() * width;
        const y = height * (0.2 + rnd() * 0.7);
        const r = height * (0.05 + rnd() * 0.12);
        const sides = 6;
        const rot = rnd() * 60;
        const pts = [];
        for (let s = 0; s < sides; s += 1) {
            const ang = ((rot + (s * 360) / sides) * Math.PI) / 180;
            pts.push(`${(x + Math.cos(ang) * r).toFixed(1)},${(y + Math.sin(ang) * r).toFixed(1)}`);
        }
        shards.push(
            `<polygon points="${pts.join(" ")}" fill="${base}" opacity="0.55"` +
            ` stroke="${glow}" stroke-width="${(r * 0.08).toFixed(2)}" stroke-linejoin="round"/>`
        );
    }
    return `<g class="scene-vec scene-vec--crystal">${shards.join("")}</g>`;
}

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
 * 天空層：呼吸光暈（極光 / 月暈）。
 * @param {object} opts 選項
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.glow
 * @param {string} opts.fog
 * @returns {string} SVG 字串
 */
export function buildAuroraSvg({ width, height, glow, fog }) {
    return wrapSvg(
        `<g class="scene-vec__aurora" aria-hidden="true">` +
        `<ellipse class="scene-vec__aurora-glow" cx="${(width * 0.32).toFixed(0)}" cy="${(height * 0.16).toFixed(0)}"` +
        ` rx="${(width * 0.34).toFixed(0)}" ry="${(height * 0.13).toFixed(0)}" fill="${glow}" opacity="0.16"/>` +
        `<ellipse class="scene-vec__aurora-glow" cx="${(width * 0.66).toFixed(0)}" cy="${(height * 0.1).toFixed(0)}"` +
        ` rx="${(width * 0.26).toFixed(0)}" ry="${(height * 0.1).toFixed(0)}" fill="${fog}" opacity="0.12"/>` +
        `</g>`,
        width,
        height,
        "scene-vectors--sky"
    );
}

/**
 * 遠山層 SVG。
 * @param {object} opts 選項
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.base
 * @param {string} opts.snow
 * @param {number} opts.seed
 * @returns {string} SVG 字串
 */
export function buildRidgeSvg({ width, height, base, snow, seed }) {
    return wrapSvg(
        buildRidge({ width, height, peaks: 5, seed, base, snow }),
        width,
        height,
        "scene-vectors--ridge"
    );
}

/**
 * 樹林層 SVG。
 * @param {object} opts 選項
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.base
 * @param {string} opts.snow
 * @param {number} opts.seed
 * @returns {string} SVG 字串
 */
export function buildForestSvg({ width, height, base, snow, seed }) {
    return wrapSvg(
        buildForest({ width, height, count: 14, seed, base, snow }),
        width,
        height,
        "scene-vectors--forest"
    );
}

/**
 * 冰晶層 SVG。
 * @param {object} opts 選項
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {string} opts.base
 * @param {string} opts.glow
 * @param {number} opts.seed
 * @returns {string} SVG 字串
 */
export function buildCrystalSvg({ width, height, base, glow, seed }) {
    return wrapSvg(
        buildCrystal({ width, height, count: 16, seed, base, glow }),
        width,
        height,
        "scene-vectors--crystal"
    );
}

/**
 * 產生某一層的場景向量 SVG。
 *
 * @param {object} opts 選項
 * @param {"sky"|"ridge"|"midground"} opts.layer 目標層
 * @param {object} opts.palette 場景色票
 * @param {number} opts.width    viewBox 寬
 * @param {number} opts.height   viewBox 高
 * @param {string} opts.sceneId  場景 ID
 * @returns {string} SVG 字串（空字串代表該層不注入）
 */
export function buildSceneLayerVector({ layer, palette, width = 1600, height = 600, sceneId = "scene" }) {
    const ridge = palette.ridge || "#203a43";
    const mid = palette.midground || "#16294f";
    const glow = palette.glow || "#f1c40f";
    const fog = palette.fog || "#cfe4f2";
    const seedBase = [...sceneId].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const weather = String(palette.weather || "");

    if (layer === "sky") {
        return buildAuroraSvg({ width, height, glow, fog });
    }
    if (layer === "ridge") {
        // 極光場景以冰晶取代遠山，避免層次重複
        if (weather === "aurora") {
            return buildCrystalSvg({ width, height, base: glow, glow: fog, seed: seedBase + 37 });
        }
        return buildRidgeSvg({ width, height, base: ridge, snow: fog, seed: seedBase + 11 });
    }
    if (layer === "midground") {
        if (weather === "mist" || weather === "aurora") {
            return buildForestSvg({ width, height, base: mid, snow: fog, seed: seedBase + 23 });
        }
        return buildForestSvg({ width, height, base: mid, snow: fog, seed: seedBase + 29 });
    }
    // foreground 層留給角色與近景，不注入向量裝飾
    return "";
}
