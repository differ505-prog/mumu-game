/**
 * 粒子引擎 — 單一 canvas 繪製所有粒子，避免 DOM 過載。
 *
 * A4 強化：
 * 1. **多形狀繪本特效**：`drawStar` / `drawSnowCrystal` / `drawNote`
 *    三種獨立繪圖輔助函式，依 `kind` 自動切換，
 *    取代過往「所有粒子都是圓點」的單調表現。
 * 2. **防卡頓上限**：同畫面活躍粒子上限 120 顆、環境雪花上限 45 顆。
 * 3. **單一 RAF 迴圈**：全應用共用一個 requestAnimationFrame 排程器
 *    （`scheduler`），所有 canvas 註冊進同一張表，單一迴圈統一 tick。
 *    沒有任何存活粒子時迴圈自動停止（省電），有新粒子時自動喚醒。
 * 4. **動態停止**：`stopAmbientWeather()` 會同時移除 canvas 與解除註冊。
 */

/** 目標影格率上限（60 FPS —— 不成為手機效能瓶頸）。 */
const TARGET_FPS = 60;

/** 影格間隔下限（毫秒）。 */
const MIN_FRAME_MS = 1000 / TARGET_FPS;

/** 同畫面活躍粒子總數上限（防卡頓）。 */
const MAX_ACTIVE_PARTICLES = 120;

/** 環境雪花數量上限（防卡頓）。 */
const MAX_AMBIENT_SNOW = 45;

/**
 * @typedef {"sparkle"|"star"|"snow"|"music"|"note"|"firework"|"dust"|"crystal"} ParticleKind
 */

/**
 * 粒子渲染狀態（每個 canvas 一份）。
 * @typedef {object} LayerState
 * @property {HTMLCanvasElement} canvas
 * @property {any} ctx 2D context
 * @property {any[]} bursts 一次性爆發粒子
 * @property {any[]} ambient 環境粒子（雪 / 霧 / 極光）
 * @property {"snow"|"mist"|"aurora"} ambientKind 環境粒子類型
 * @property {boolean} ambientAlive 環境粒子是否持續
 * @property {number} lastFrame 上次繪製時間戳
 */

/**
 * 已註冊的 canvas 狀態表。
 * @type {Set<LayerState>}
 */
const registered = new Set();

/**
 * canvas → 狀態對照（避免在 DOM 節點上掛自訂屬性）。
 * @type {WeakMap<HTMLCanvasElement, LayerState>}
 */
const canvasStates = new WeakMap();

/**
 * 全域唯一的 RAF 迴圈 handle（0 表示未運行）。
 * @type {number}
 */
let rafId = 0;

/**
 * 上次繪製時間戳。
 * @type {number}
 */
let lastFrame = 0;

/**
 * 取得或建立 canvas（含 DPR 尺寸同步）。
 * @param {HTMLElement} layer
 * @returns {HTMLCanvasElement|null}
 */
function ensureCanvas(layer) {
    if (!layer) return null;
    let canvas = /** @type {HTMLCanvasElement} */ (layer.querySelector("canvas"));
    if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
        layer.appendChild(canvas);
    }
    const resize = () => {
        const rect = layer.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener("resize", resize, { once: true });
    return canvas;
}

/**
 * 註冊 canvas 狀態並確保排程器運行。
 * @param {HTMLCanvasElement} canvas
 * @param {any} ctx
 * @returns {LayerState}
 */
function stateFor(canvas, ctx) {
    let state = canvasStates.get(canvas);
    if (!state) {
        state = {
            canvas,
            ctx,
            bursts: [],
            ambient: [],
            ambientKind: "snow",
            ambientAlive: false,
            lastFrame: 0
        };
        canvasStates.set(canvas, state);
        registered.add(state);
    }
    state.ctx = ctx;
    wake();
    return state;
}

/**
 * 喚醒全域排程器（若尚未運行）。
 * @returns {void}
 */
function wake() {
    if (rafId) return;
    lastFrame = 0;
    rafId = requestAnimationFrame(tick);
}

/**
 * 全域排程器 —— 單一 RAF 迴圈統一繪製所有已註冊 canvas。
 * @param {number} now
 * @returns {void}
 */
function tick(now) {
    rafId = 0;
    // FPS 上限節流
    if (now - lastFrame < MIN_FRAME_MS) {
        rafId = requestAnimationFrame(tick);
        return;
    }
    lastFrame = now;

    let busy = false;
    for (const state of Array.from(registered)) {
        drawFrame(state);
        const alive = state.ambientAlive || state.bursts.some((p) => p.life > 0);
        if (alive) busy = true;
    }
    if (busy) {
        rafId = requestAnimationFrame(tick);
    }
}

/**
 * 解除註冊 canvas 狀態。
 * @param {HTMLCanvasElement} canvas
 * @returns {void}
 */
function unregister(canvas) {
    const state = canvasStates.get(canvas);
    if (!state) return;
    registered.delete(state);
    canvasStates.delete(canvas);
}

/* ------------------------------------------------------------------
 * 繪圖輔助函式（A4）
 * ------------------------------------------------------------------ */

/**
 * 繪製五角星。
 * @param {any} ctx 2D context
 * @param {number} cx 中心 X
 * @param {number} cy 中心 Y
 * @param {number} r 外半徑
 * @param {number} [rInner] 內半徑（預設 r * 0.45）
 * @param {number} [rot] 旋轉角度（rad）
 * @returns {void}
 */
export function drawStar(ctx, cx, cy, r, rInner, rot) {
    const inner = rInner ?? r * 0.45;
    const start = rot ?? 0;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
        const rad = i % 2 === 0 ? r : inner;
        const ang = start + (i * Math.PI) / 5;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
}

/**
 * 繪製雪花（六瓣線段 + 枝椏）。
 * @param {any} ctx 2D context
 * @param {number} cx 中心 X
 * @param {number} cy 中心 Y
 * @param {number} r 半徑
 * @param {number} [rot] 旋轉角度（rad）
 * @returns {void}
 */
export function drawSnowCrystal(ctx, cx, cy, r, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot ?? 0);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i += 1) {
        const ang = (i * Math.PI) / 3;
        const ex = Math.cos(ang) * r;
        const ey = Math.sin(ang) * r;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const bx = Math.cos(ang) * r * 0.55;
        const by = Math.sin(ang) * r * 0.55;
        for (const off of [-0.7, 0.7]) {
            const branchAng = ang + off;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(
                bx + Math.cos(branchAng) * r * 0.3,
                by + Math.sin(branchAng) * r * 0.3
            );
            ctx.stroke();
        }
    }
    ctx.restore();
}

/**
 * 繪製簡易八分音符。
 * @param {any} ctx 2D context
 * @param {number} cx 中心 X
 * @param {number} cy 中心 Y
 * @param {number} r 大小
 * @param {number} [rot] 旋轉角度（rad）
 * @returns {void}
 */
export function drawNote(ctx, cx, cy, r, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot ?? 0);
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, r * 0.5, r * 0.5, r * 0.36, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.08, r * 0.45);
    ctx.lineTo(r * 0.08, -r * 0.85);
    ctx.lineTo(r * 0.72, -r * 0.6);
    ctx.lineTo(r * 0.72, -r * 0.3);
    ctx.lineTo(r * 0.34, -r * 0.45);
    ctx.lineTo(r * 0.34, r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

/**
 * 依粒子類型決定繪製形狀。
 * @param {ParticleKind} kind
 * @returns {"star"|"crystal"|"note"|"circle"}
 */
function shapeForKind(kind) {
    switch (kind) {
        case "star":
        case "sparkle":
            return "star";
        case "snow":
        case "crystal":
            return "crystal";
        case "music":
        case "note":
            return "note";
        default:
            return "circle";
    }
}

/**
 * 依粒子類型決定色相。
 * @param {ParticleKind} kind
 * @param {number} jitter 0~1 隨機量
 * @returns {number} 色相
 */
function hueForKind(kind, jitter) {
    switch (kind) {
        case "firework":
            return Math.floor(jitter * 60) + 10;
        case "snow":
        case "crystal":
            return 195;
        case "music":
        case "note":
            return 280;
        case "dust":
            return 30;
        default:
            return 45;
    }
}

/**
 * 繪製單一粒子。
 * @param {any} p 粒子
 * @param {any} ctx 2D context
 * @returns {void}
 */
function drawParticle(p, ctx) {
    const r = p.size * Math.max(0, p.life);
    if (r <= 0) return;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = `hsl(${p.hue}, 88%, ${58 + p.life * 22}%)`;
    ctx.strokeStyle = ctx.fillStyle;

    switch (p.shape) {
        case "star":
            drawStar(ctx, p.x, p.y, r, r * 0.45, p.rot);
            break;
        case "crystal":
            drawSnowCrystal(ctx, p.x, p.y, r * 0.9, p.rot);
            break;
        case "note":
            drawNote(ctx, p.x, p.y, r * 0.8, p.rot);
            break;
        default:
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            break;
    }
}

/* ------------------------------------------------------------------
 * 公開 API
 * ------------------------------------------------------------------ */

/**
 * 爆發粒子特效。
 *
 * @param {HTMLElement} layer 粒子層
 * @param {object} [opts] 選項
 * @param {ParticleKind} [opts.kind] 粒子類型
 * @param {number} [opts.count] 數量
 * @param {{x:number,y:number}} [opts.origin] 爆發中心
 * @param {number} [opts.gravity] 重力
 * @param {number} [opts.drag] 阻尼
 * @param {number} [opts.seed] 亂數種子（可重現）
 * @returns {void}
 */
export function burst(layer, opts = {}) {
    const canvas = ensureCanvas(layer);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const kind = opts.kind || "sparkle";
    const count = opts.count || 12;
    const gravity = opts.gravity ?? 0.05;
    const drag = opts.drag ?? 0.99;
    const seed = opts.seed ?? Math.floor(Math.random() * 10000);
    const shape = shapeForKind(kind);

    const w = canvas.width;
    const h = canvas.height;
    const ox = opts.origin?.x ?? w / 2;
    const oy = opts.origin?.y ?? h / 2;

    // 確定性亂數（同一 seed 結果一致，便於重現）
    let s = seed;
    const rand = () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };

    const state = stateFor(canvas, ctx);
    // 活躍粒子總數上限（防卡頓）
    const room = Math.max(0, MAX_ACTIVE_PARTICLES - state.bursts.length);
    const actual = Math.min(count, room);

    for (let i = 0; i < actual; i += 1) {
        const angle = (Math.PI * 2 * i) / actual + rand() * 0.5;
        const speed = kind === "firework" ? 2 + rand() * 3 : 0.5 + rand() * 1.5;
        state.bursts.push({
            x: ox,
            y: oy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.012 + rand() * 0.02,
            size: kind === "snow" ? 2 + rand() * 3 : 3 + rand() * 4,
            hue: hueForKind(kind, rand()),
            shape,
            rot: rand() * Math.PI * 2,
            spin: (rand() - 0.5) * 0.16,
            gravity,
            drag
        });
    }
    wake();
}

/**
 * 三層視差環境雪花（六角晶體）。
 * @param {HTMLElement} layer
 * @returns {void}
 */
export function startAmbientSnow(layer) {
    const canvas = ensureCanvas(layer);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const flakes = [];
    for (let i = 0; i < MAX_AMBIENT_SNOW; i += 1) {
        const depth = Math.random();
        flakes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + depth * 3,
            speed: 0.2 + depth * 1.2,
            drift: (Math.random() - 0.5) * 0.4,
            depth,
            rot: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.02
        });
    }
    const state = stateFor(canvas, ctx);
    state.ambient = flakes;
    state.ambientKind = "snow";
    state.ambientAlive = true;
    wake();
}

/**
 * 停止環境雪花。
 * @param {HTMLElement} layer
 * @returns {void}
 */
export function stopAmbientSnow(layer) {
    stopAmbientWeather(layer);
}

/**
 * 依天氣啟動環境粒子（Step 120）。
 *
 * 支援的 `weather`：
 * - `snow`  → 三層視差雪花（六角晶體）
 * - `mist`  → 緩慢上升的霧帶
 * - `aurora`→ 極光帶（半透明漸層橫帶）
 * - 其他    → 不啟動任何粒子（不得留下死欄位）
 *
 * @param {HTMLElement} layer
 * @param {string} weather
 * @returns {void}
 */
export function startAmbientWeather(layer, weather) {
    stopAmbientWeather(layer);
    if (!layer || !weather) return;

    if (weather === "mist") {
        startAmbientMist(layer);
    } else if (weather === "aurora") {
        startAmbientAurora(layer);
    } else {
        // `snow` 與既有環境雪花相同
        startAmbientSnow(layer);
    }
}

/**
 * 停止所有環境粒子（解除註冊並移除 canvas）。
 * @param {HTMLElement} layer
 * @returns {void}
 */
export function stopAmbientWeather(layer) {
    const canvas = layer?.querySelector("canvas");
    if (!canvas) return;
    unregister(canvas);
    canvas.remove();
}

/**
 * 緩慢上升的霧帶。
 * @param {HTMLElement} layer
 * @returns {void}
 */
function startAmbientMist(layer) {
    const canvas = ensureCanvas(layer);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const bands = Array.from({ length: 7 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        rx: 90 + Math.random() * 160,
        ry: 26 + Math.random() * 44,
        speed: 0.12 + Math.random() * 0.22,
        alpha: 0.05 + Math.random() * 0.07
    }));
    const state = stateFor(canvas, ctx);
    state.ambient = bands;
    state.ambientKind = "mist";
    state.ambientAlive = true;
    wake();
}

/**
 * 極光帶。
 * @param {HTMLElement} layer
 * @returns {void}
 */
function startAmbientAurora(layer) {
    const canvas = ensureCanvas(layer);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ribbons = Array.from({ length: 3 }, (_, i) => ({
        offset: 0.08 + i * 0.12,
        amp: 26 + i * 14,
        speed: 0.004 + i * 0.002,
        hue: 130 + i * 42,
        alpha: 0.1 + i * 0.045
    }));
    const state = stateFor(canvas, ctx);
    state.ambient = ribbons;
    state.ambientKind = "aurora";
    state.ambientAlive = true;
    wake();
}

/**
 * 繪製一影格。
 * @param {LayerState} state
 * @returns {void}
 */
function drawFrame(state) {
    const ctx = state.ctx;
    const canvas = state.canvas;
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 環境層
    if (state.ambientAlive && state.ambientKind === "snow") {
        for (const f of state.ambient) {
            f.y += f.speed;
            f.x += f.drift;
            f.rot += f.spin;
            if (f.y > h) {
                f.y = -5;
                f.x = Math.random() * w;
            }
            ctx.globalAlpha = 0.3 + f.depth * 0.6;
            ctx.fillStyle = "#f7fbff";
            ctx.strokeStyle = "#f7fbff";
            drawSnowCrystal(ctx, f.x, f.y, f.r * 1.4, f.rot);
        }
    } else if (state.ambientAlive && state.ambientKind === "mist") {
        for (const b of state.ambient) {
            b.y -= b.speed;
            b.x += 0.18;
            if (b.y + b.ry < 0) {
                b.y = h + b.ry;
                b.x = Math.random() * w;
            }
            if (b.x - b.rx > w) b.x = -b.rx;
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.rx);
            g.addColorStop(0, `rgba(220,235,245,${b.alpha})`);
            g.addColorStop(1, "rgba(220,235,245,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (state.ambientAlive && state.ambientKind === "aurora") {
        const t0 = performance.now();
        for (const r of state.ambient) {
            const t = t0 * r.speed;
            ctx.beginPath();
            ctx.moveTo(0, h);
            for (let x = 0; x <= w; x += 12) {
                const y = h * r.offset
                    + Math.sin((x / w) * Math.PI * 2 + t) * r.amp
                    + Math.sin((x / w) * Math.PI * 5 + t * 1.7) * (r.amp * 0.35);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(w, h);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, h * r.offset - r.amp, 0, h * r.offset + r.amp);
            g.addColorStop(0, `hsla(${r.hue}, 80%, 70%, 0)`);
            g.addColorStop(0.5, `hsla(${r.hue}, 80%, 70%, ${r.alpha})`);
            g.addColorStop(1, `hsla(${r.hue}, 80%, 70%, 0)`);
            ctx.fillStyle = g;
            ctx.fill();
        }
    }

    // 爆發粒子層
    for (const p of state.bursts) {
        if (p.life <= 0) continue;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.spin;
        p.life -= p.decay;
        drawParticle(p, ctx);
    }
    state.bursts = state.bursts.filter((p) => p.life > 0);

    ctx.globalAlpha = 1;
}
