/**
 * 角色渲染 — 載入去背素材並套用情緒／動作狀態。
 *
 * 情緒回饋（Step 94）：
 * - unlock  → 短促跳躍＋星星散落（圖鑑解鎖）
 * - roar    → 放大再回彈（squash & stretch）
 * - complete→ 上下彈跳（關卡完成）
 * - hatch   → 破殼
 *
 * 所有回饋皆以 class 切換驅動（不使用 setInterval），
 * 且在 prefers-reduced-motion 下退化成靜態狀態變化。
 */

import { burst } from "./particles.js";
import { springBounce } from "./motion.js";
import { escapeHtml } from "../core/sanitize-html.js";

/**
 * T3：繪本肖像映射。
 *
 * 5 位主角具備高品質手繪／3D 肖像（`assets/art/heroes/*.webp`）：
 * - `medallion` → 帶背景的手繪肖像（聖誕老人／雪人／馴鹿）
 *   → 圓形暖金畫框＋柔光陰影＋呼吸浮動。
 * - `cutout` → 透明去背 3D 恐龍（暴龍／腕龍）
 *   → 落地陰影（無畫框），僅加暖光背暈。
 *
 * 其餘角色（圖鑑 24 隻恐龍）維持既有 `assets/characters/*.svg` 契約，
 * 僅套用 `.char__art--glow` 暖光背暈。
 *
 * @typedef {{ src: string, variant: "medallion"|"cutout" }} HeroPortrait
 */

/** @type {Readonly<Record<string, HeroPortrait>>} */
export const HERO_PORTRAITS = Object.freeze({
    santa: { src: "./assets/art/heroes/santa.webp", variant: "medallion" },
    snowman: { src: "./assets/art/heroes/snowman.webp", variant: "medallion" },
    reindeer: { src: "./assets/art/heroes/reindeer.webp", variant: "medallion" },
    "dino-trex": { src: "./assets/art/heroes/dino-trex.webp", variant: "cutout" },
    "dino-brachiosaurus": { src: "./assets/art/heroes/dino-brachiosaurus.webp", variant: "cutout" }
});

/**
 * 取得角色繪本肖像（若該角色具備）。
 *
 * @param {any} character 角色資料
 * @returns {HeroPortrait|null}
 */
export function heroPortrait(character) {
    const id = String(character?.id || "");
    if (!id) return null;
    return HERO_PORTRAITS[id] || null;
}

/**
 * @typedef {"idle"|"listen"|"happy"|"step"|"hint"|"roar"|"walk"|"hatch"} CharacterMood
 */

/**
 * @typedef {"unlock"|"roar"|"complete"|"hatch"} CharacterEmotion
 */

/**
 * 判斷使用者是否要求減少動態效果。
 * @returns {boolean}
 */
function prefersReducedMotion() {
    if (typeof window === "undefined") return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
    return document.documentElement.dataset.reducedMotion === "on";
}

/**
 * 角色繪製後依素材比例微調接地陰影（角色越高，影子越寬越淡）。
 * @param {HTMLImageElement} img
 * @param {HTMLElement} shadow
 */
function syncShadowScale(img, shadow) {
    if (!img || !shadow) return;
    const apply = () => {
        const w = img.naturalWidth || 0;
        const h = img.naturalHeight || 0;
        if (!w || !h) return;
        // 影子寬度依角色實際高度線性放大（200px 為基準）
        const scale = Math.max(0.72, Math.min(1.35, 0.62 + (h / 512) * 0.95));
        shadow.style.setProperty("--shadow-scale", scale.toFixed(3));
        shadow.style.setProperty("--shadow-opacity", (0.34 - (h / 512) * 0.12).toFixed(3));
    };
    if (img.complete && img.naturalWidth) apply();
    else img.addEventListener("load", apply, { once: true });
}

/**
 * 渲染角色。
 *
 * F5：`mount.className = ...` 會清掉承載版面定位的 class，
 * 改為 `classList` 增量操作（只更新 mood class）。
 *
 * @param {HTMLElement} mount
 * @param {any} character
 * @param {CharacterMood} mood
 */
export function renderCharacter(mount, character, mood = "idle") {
    if (!mount || !character) return;

    // T3：優先使用繪本肖像（assets/art/heroes/*.webp），沒有則沿用原始 SVG。
    const portrait = heroPortrait(character);
    const art = portrait ? portrait.src : (character.art?.file || "");
    const alt = character.name?.["zh-TW"] || character.id || "";
    mount.classList.add("char");
    // 只移除既有的 mood class（保留版面定位用的 class）
    for (const cls of Array.from(mount.classList)) {
        if (cls.startsWith("char--")) mount.classList.remove(cls);
    }
    mount.classList.add(`char--${mood}`);
    mount.innerHTML = `
        <img class="char__art${portrait ? ` char__art--${portrait.variant}` : " char__art--glow"}" src="${escapeHtml(art)}" alt="${escapeHtml(alt)}" />
        <div class="char__shadow"></div>
    `;

    const img = /** @type {HTMLImageElement} */ (mount.querySelector(".char__art"));
    const shadow = /** @type {HTMLElement} */ (mount.querySelector(".char__shadow"));
    syncShadowScale(img, shadow);
}

/**
 * 各角色的 mood 還原計時器。
 *
 * 避免舊的還原計時器覆蓋較新的 mood（例如序列進行中的 happy 被
 * 900ms 後的 listen 蓋掉，而此時回合已正確完成）。
 * @type {WeakMap<HTMLElement, number>}
 */
const moodTimers = new WeakMap();

/**
 * 切換角色 mood（Step 126）。
 *
 * `renderCharacter()` 只在初次渲染時設定 mood；之後的回饋（答對／答錯／
 * 序列進行中）都靠 `setMood()` **連續切換**，不得重繪整個角色。
 *
 * @param {HTMLElement} mount
 * @param {CharacterMood} mood
 * @param {{ revertAfter?: number, revertTo?: CharacterMood }} [opts]
 */
export function setMood(mount, mood, opts) {
    if (!mount) return;

    // 取消尚未觸發的還原計時器（新的 mood 優先）
    const pending = moodTimers.get(mount);
    if (pending !== undefined) {
        window.clearTimeout(pending);
        moodTimers.delete(mount);
    }

    for (const cls of Array.from(mount.classList)) {
        if (cls.startsWith("char--")) mount.classList.remove(cls);
    }
    mount.classList.add(`char--${mood}`);

    // 需要自動還原時（例如序列進行中的小反應）
    const revertAfter = opts?.revertAfter;
    if (typeof revertAfter === "number" && revertAfter > 0) {
        const timer = window.setTimeout(() => {
            moodTimers.delete(mount);
            setMood(mount, opts?.revertTo || "listen");
        }, revertAfter);
        moodTimers.set(mount, timer);
    }
}

/**
 * 視線追隨游標。
 * @param {HTMLElement} mount
 * @param {number} x
 * @param {number} y
 */
export function lookAt(mount, x, y) {
    if (!mount) return;
    const art = /** @type {HTMLElement} */ (mount.querySelector(".char__art"));
    if (!art) return;
    const rect = mount.getBoundingClientRect();
    const dx = (x - rect.left - rect.width / 2) / rect.width;
    const dy = (y - rect.top - rect.height / 2) / rect.height;
    art.style.transform = `translate(${dx * 8}px, ${dy * 4}px)`;
}

/**
 * 隨機眨眼（僅閒置時）。
 * @param {HTMLElement} mount
 */
export function blink(mount) {
    if (!mount) return;
    const art = /** @type {HTMLElement} */ (mount.querySelector(".char__art"));
    if (!art) return;
    art.classList.remove("anim-blink");
    void art.offsetWidth;
    art.classList.add("anim-blink");
}

/**
 * 以 class 切換播放一次性演出（不做 setInterval）。
 * @param {HTMLElement} mount
 * @param {string} className
 * @param {number} durationMs 演出結束後移除 class 的時間
 */
function playOnce(mount, className, durationMs) {
    if (!mount) return;
    mount.classList.remove(className);
    void mount.offsetWidth;
    mount.classList.add(className);
    window.setTimeout(() => mount.classList.remove(className), durationMs);
}

/**
 * 播放吼叫演出（放大再回彈，squash & stretch）。
 * @param {HTMLElement} mount
 */
export function playRoar(mount) {
    playOnce(mount, "char--roar", 1200);
    // A3：附加彈性物理放大回彈，讓吼叫更有衝擊力
    const art = /** @type {HTMLElement} */ (mount.querySelector(".char__art"));
    if (art) springBounce(art, { from: 0.86, to: 1, stiffness: 140, damping: 8, rotate: -3 });
}

/**
 * 播放步行循環。
 * @param {HTMLElement} mount
 */
export function playWalk(mount) {
    if (!mount) return;
    mount.classList.add("char--walk");
}

/**
 * 停止步行循環。
 * @param {HTMLElement} mount
 */
export function stopWalk(mount) {
    if (!mount) return;
    mount.classList.remove("char--walk");
}

/**
 * 播放破殼演出。
 * @param {HTMLElement} mount
 */
export function playHatch(mount) {
    playOnce(mount, "char--hatch", 900);
}

/**
 * 播放步行循環（4 幀）。
 *
 * C4：圖鑑互動玩具箱 —— 點擊已解鎖的恐龍時，依序切換
 * `assets/characters/<id>-walk-1..4.svg` 四張圖片，
 * 結束後自動還原待機圖。
 *
 * 規範：
 * - **禁止無窮 `setInterval`** —— 使用可取消的 `setTimeout` 鏈
 * - `prefersReducedMotion()` 為 true 時，僅切換靜態 `happy` 狀態
 * - 同一個 mount 同時只允許一個循環（新的會取消舊的）
 *
 * @param {HTMLElement} mount 角色掛載點
 * @param {any} character 角色資料（需含 art.file 與 id）
 * @param {number} [durationMs] 整輪長度
 * @returns {void}
 */
export function playWalkCycle(mount, character, durationMs = 1200) {
    if (!mount || !character) return;

    // 取消先前未完成的循環（避免動畫打架）
    cancelWalkCycle(mount);

    // 掛載點可能是 `.char__art`（遊戲角色）或直接含 `<img>` 的容器（圖鑑條目）
    const art = /** @type {HTMLImageElement} */ (
        mount.querySelector(".char__art") || mount.querySelector("img") || mount
    );
    if (!art || !art.setAttribute) return;

    const id = String(character.id || "");
    const base = String(character.art?.file || "");
    if (!id || !base) return;

    // 由 art.file 推導 walk-1..4 的路徑
    // 例：assets/characters/dino-allosaurus.svg → dino-allosaurus-walk-1.svg
    const dir = base.slice(0, base.lastIndexOf("/") + 1);
    const stem = base.slice(base.lastIndexOf("/") + 1).replace(/\.svg$/, "");
    const walkFiles = [1, 2, 3, 4].map((n) => `${dir}${stem}-walk-${n}.svg`);

    if (prefersReducedMotion()) {
        // 靜態降級：只切換為 happy 狀態
        playOnce(mount, "char--complete", 700);
        return;
    }

    const frameMs = Math.max(60, Math.floor(durationMs / walkFiles.length));
    /** @type {number} */
    let timer = 0;
    /** @type {number} */
    let frame = 0;
    const originalSrc = art.getAttribute("src") || "";

    /**
     * 切換到下一幀。
     * @returns {void}
     */
    const step = () => {
        if (frame >= walkFiles.length) {
            // 結束：還原待機圖
            art.setAttribute("src", originalSrc);
            walkTimers.delete(mount);
            return;
        }
        art.setAttribute("src", walkFiles[frame]);
        frame += 1;
        timer = window.setTimeout(step, frameMs);
    };

    walkTimers.set(mount, timer);
    // 立即切換第一幀
    art.setAttribute("src", walkFiles[0]);
    frame = 1;
    timer = window.setTimeout(step, frameMs);
}

/**
 * 各角色的步行循環計時器（用於取消未完成的循環）。
 * @type {WeakMap<HTMLElement, number>}
 */
const walkTimers = new WeakMap();

/**
 * 取消指定角色的步行循環（若正在進行）。
 * @param {HTMLElement} mount
 * @returns {void}
 */
export function cancelWalkCycle(mount) {
    if (!mount) return;
    const timer = walkTimers.get(mount);
    if (timer !== undefined) {
        window.clearTimeout(timer);
        walkTimers.delete(mount);
        const art = /** @type {HTMLImageElement} */ (
            mount.querySelector(".char__art") || mount.querySelector("img") || mount
        );
        const src = art?.getAttribute?.("src") || "";
        // 若仍在 walk 幀上，還原成待機圖
        if (/-walk-\d+\.svg$/.test(src) && art) {
            const base = src.replace(/-walk-\d+\.svg$/, ".svg");
            art.setAttribute("src", base);
        }
    }
}

/**
 * 圖鑑解鎖回饋：短促跳躍＋星星散落。
 *
 * reduced-motion 下只做靜態狀態變化（短暫高亮），不跳躍。
 * @param {HTMLElement} mount
 * @param {HTMLElement} [particleLayer] 粒子層（通常是 #snow-container）
 */
export function playUnlock(mount, particleLayer) {
    if (!mount) return;

    if (prefersReducedMotion()) {
        playOnce(mount, "char--unlock-static", 700);
        return;
    }

    playOnce(mount, "char--unlock", 900);

    // A3：彈性物理跳躍（spring overshoot → 回彈收斂）
    const art = /** @type {HTMLElement} */ (mount.querySelector(".char__art"));
    if (art) {
        springBounce(art, { from: 0.7, to: 1, stiffness: 150, damping: 9 });
    }

    const layer = particleLayer || mount.closest("#snow-container") || mount.parentElement;
    if (!layer) return;

    // 星星從角色身上散開
    const rect = mount.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    burst(layer, {
        kind: "sparkle",
        count: 14,
        origin: {
            x: rect.left - layerRect.left + rect.width / 2,
            y: rect.top - layerRect.top + rect.height * 0.4
        }
    });
}

/**
 * 關卡完成回饋：上下彈跳。
 * @param {HTMLElement} mount
 */
export function playComplete(mount) {
    if (prefersReducedMotion()) {
        playOnce(mount, "char--complete-static", 700);
        return;
    }
    playOnce(mount, "char--complete", 1000);
    // A3：彈性物理彈跳
    const art = /** @type {HTMLElement} */ (mount.querySelector(".char__art"));
    if (art) springBounce(art, { from: 0.82, to: 1, stiffness: 130, damping: 10 });
}

/**
 * 依事件類型播放對應的角色情緒回饋。
 *
 * 對應 content/timeline.json 的事件：
 * - `dex:unlock`    → unlock
 * - `dino:roar`     → roar
 * - `level:complete`→ complete
 * - `puzzle:complete`→ hatch
 *
 * @param {HTMLElement} mount
 * @param {CharacterEmotion} emotion
 * @param {HTMLElement} [particleLayer]
 */
export function playEmotion(mount, emotion, particleLayer) {
    switch (emotion) {
        case "unlock":
            playUnlock(mount, particleLayer);
            break;
        case "roar":
            playRoar(mount);
            break;
        case "complete":
            playComplete(mount);
            break;
        case "hatch":
            playHatch(mount);
            break;
        default:
            break;
    }
}
