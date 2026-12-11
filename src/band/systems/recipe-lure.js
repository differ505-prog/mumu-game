/**
 * 情境戲劇孵蛋引擎（廢除 45–95 秒被動等待）。
 *
 * 匯出：`createRecipeLure(options)` →
 * `{ tick(dt, world), getActiveTarget(), getSuggestedTarget(world),
 *    tapReadyEgg(), feedCandy(), boostProgress(seconds), getUnlockableMatches(world), destroy() }`
 * 並匯出 `classifyDrama(dino)` 與 `matchesRecipe(recipe, world)`。
 *
 * 規則：條件達成（readyToHatch）後，連戳 3 下、或嘴饞蛋餵滿 3 顆星星軟糖才破殼；
 * 停滯同一顆蛋 >= 20 秒回傳 needsHintBeacon（呼吸金光指路）。
 */
import { DINOS, getDinoById } from "../data/dinos.js";
import { RARITY_WEIGHT } from "../data/config.js";

/** @param {any} recipe @param {any} worldState @returns {boolean} */
export function matchesRecipe(recipe, worldState) {
    if (!recipe || !worldState) return false;
    if (recipe.theme && recipe.theme !== worldState.theme) return false;
    if (recipe.weather && recipe.weather !== worldState.weather) return false;
    if (recipe.prop && recipe.prop !== worldState.prop) return false;
    const activeRoles = Array.isArray(worldState.activeRoles) ? worldState.activeRoles : [];
    const required = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
    for (const role of required) if (!activeRoles.includes(role)) return false;
    if ((Number(worldState.activeCount) || 0) < (recipe.minSlots || 0)) return false;
    return true;
}

/**
 * 依食譜判定戲劇類型。
 * @param {any} dino @returns {"cold"|"sleepy"|"shy"|"hungry"}
 */
export function classifyDrama(dino) {
    const r = dino && dino.recipe ? dino.recipe : null;
    if (!r) return "cold";
    if (r.weather === "aurora" || r.weather === "starfall") return "hungry";
    if (r.prop === "campfire" || r.prop === "lantern") return "cold";
    if (r.weather) return "shy";
    if (Array.isArray(r.requiredRoles) && r.requiredRoles.length) return "sleepy";
    return "cold";
}
export const dramaKindFor = classifyDrama;

/** 撒星粉加速秒數（保留相容；不再直接孵化，僅嘴饞蛋計一顆軟糖）。 */
export const BOOST_SECONDS = 30;
export const BOOST_COST = 60;

/**
 * @param {{ onHatch?: (dino: any) => void, onProgress?: (info: any) => void, getUnlockedIds?: () => string[] }} [options]
 * @returns {any}
 */
export function createRecipeLure(options) {
    let destroyed = false;
    /** @type {string|null} */ let targetId = null;
    let crackTaps = 0;
    let candiesFed = 0;
    let idleSeconds = 0;
    let lastTargetId = null;
    let lastReady = false;
    let lastWorldTheme = "";

    function unlockedSet() {
        const ids = typeof options?.getUnlockedIds === "function" ? options.getUnlockedIds() : [];
        return new Set(Array.isArray(ids) ? ids : []);
    }
    function getUnlockableMatches(worldState) {
        const unlocked = unlockedSet();
        const matches = DINOS.filter((d) => !unlocked.has(d.id) && d.recipe && matchesRecipe(d.recipe, worldState));
        matches.sort((a, b) => {
            const ra = RARITY_WEIGHT[a.rarity] || 0; const rb = RARITY_WEIGHT[b.rarity] || 0;
            if (ra !== rb) return rb - ra;
            return a.id.localeCompare(b.id);
        });
        return matches;
    }
    function suggested(worldState) {
        const unlocked = unlockedSet(); const state = worldState || {};
        const activeRoles = Array.isArray(state.activeRoles) ? state.activeRoles : [];
        let best = null; let bestScore = -1;
        for (const d of DINOS) {
            if (unlocked.has(d.id) || !d.recipe) continue;
            const r = d.recipe; let score = 0;
            if (r.theme && r.theme === state.theme) score += 3;
            if (r.weather && r.weather === state.weather) score += 2;
            if (r.prop && r.prop === state.prop) score += 2;
            for (const role of (Array.isArray(r.requiredRoles) ? r.requiredRoles : [])) if (activeRoles.includes(role)) score += 1;
            if (score > bestScore || (score === bestScore && best && d.id.localeCompare(best.id) < 0)) { best = d; bestScore = score; }
        }
        return best;
    }
    function hatch(id) {
        const dino = getDinoById(id); if (!dino) return;
        targetId = null; lastTargetId = null; crackTaps = 0; candiesFed = 0; idleSeconds = 0;
        if (typeof options?.onHatch === "function") { try { options.onHatch(dino); } catch { /* 忽略 */ } }
    }
    function infoFor(dino, ready) {
        const dramaKind = classifyDrama(dino);
        return {
            dinoId: dino.id, dramaKind,
            progress: ready ? Math.min(1, (dramaKind === "hungry" ? candiesFed : crackTaps) / 3) : 0,
            required: dino.recipe ? Math.max(1, Array.isArray(dino.recipe.requiredRoles) ? dino.recipe.requiredRoles.length : 1) : 1,
            seconds: idleSeconds, idleSeconds,
            crackStage: crackTaps, candiesFed,
            readyToHatch: ready === true,
            needsHintBeacon: idleSeconds >= 20
        };
    }
    return {
        tick: (deltaSeconds, worldState) => {
            if (destroyed) return;
            const dt0 = Number(deltaSeconds); const dt = Number.isFinite(dt0) && dt0 > 0 ? dt0 : 0;
            const matches = getUnlockableMatches(worldState);
            lastWorldTheme = worldState && worldState.theme ? worldState.theme : "";
            const pick = matches.length ? matches[0] : suggested(worldState);
            if (!pick) { targetId = null; lastTargetId = null; idleSeconds = 0; return; }
            if (pick.id !== lastTargetId) { crackTaps = 0; candiesFed = 0; idleSeconds = 0; lastTargetId = pick.id; }
            targetId = pick.id;
            lastReady = matchesRecipe(pick.recipe, worldState);
            idleSeconds += dt;
            const isReady = matchesRecipe(pick.recipe, worldState);
            if (typeof options?.onProgress === "function") {
                try { options.onProgress(infoFor(pick, isReady)); } catch { /* 忽略 */ }
            }
            // 廢除被動倒數孵化：進度再高也不自動 hatch。
        },
        boostProgress: (seconds) => {
            const n = Number(seconds);
            if (!Number.isFinite(n) || n <= 0 || !targetId) return idleSeconds;
            idleSeconds += n;
            return idleSeconds;
        },
        getActiveTarget: () => {
            if (!targetId) return null;
            const dino = getDinoById(targetId); if (!dino || !dino.recipe) return null;
            // ready 由上一次 tick 的命中集合判斷：以 crack/candy 進度以外的最近命中快照
            return infoFor(dino, lastReady);
        },
        getSuggestedTarget: (worldState) => {
            const d = suggested(worldState); if (!d) return null;
            return { ...infoFor(d, false), dinoId: d.id, dramaKind: classifyDrama(d) };
        },
        tapReadyEgg: () => {
            if (destroyed || !targetId || !lastReady) return { stage: crackTaps, hatched: false };
            crackTaps = Math.min(3, crackTaps + 1);
            if (crackTaps >= 3) { const id = targetId; hatch(id); return { stage: 3, hatched: true }; }
            return { stage: crackTaps, hatched: false };
        },
        feedCandy: () => {
            if (destroyed || !targetId) return { fed: candiesFed, stage: crackTaps, hatched: false };
            const dino = getDinoById(targetId); if (!dino) return { fed: candiesFed, stage: crackTaps, hatched: false };
            if (classifyDrama(dino) === "hungry") {
                // 嘴饞蛋只要求「在同場景」：不必先切極光或湊齊配角，餵滿 3 顆星星軟糖也能吃飽孵化。
                const themeOk = !dino.recipe || !dino.recipe.theme || lastWorldTheme === dino.recipe.theme;
                if (!themeOk) return { fed: candiesFed, stage: crackTaps, hatched: false };
                candiesFed = Math.min(3, candiesFed + 1);
                crackTaps = candiesFed;
                if (candiesFed >= 3) { const id = targetId; hatch(id); return { fed: 3, stage: 3, hatched: true }; }
                return { fed: candiesFed, stage: crackTaps, hatched: false };
            }
            // 一般蛋：條件未達成 → 蛋只是饞涎欲滴地看著軟糖，不推進（零挫折、零報錯）。
            if (!lastReady) return { fed: candiesFed, stage: crackTaps, hatched: false };
            // 一般蛋：餵一顆推進一段裂痕
            crackTaps = Math.min(3, crackTaps + 1);
            if (crackTaps >= 3) { const id = targetId; hatch(id); return { fed: candiesFed, stage: 3, hatched: true }; }
            return { fed: candiesFed, stage: crackTaps, hatched: false };
        },
        getUnlockableMatches,
        destroy: () => { destroyed = true; targetId = null; lastTargetId = null; crackTaps = 0; candiesFed = 0; idleSeconds = 0; }
    };
}
