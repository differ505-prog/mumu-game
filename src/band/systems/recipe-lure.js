/**
 * 「食譜式恐龍引誘引擎」。
 *
 * 匯出：`createRecipeLure(options)` →
 * `{ tick(deltaSeconds, worldState), boostProgress(seconds), getActiveTarget(), getUnlockableMatches(worldState), destroy() }`
 *
 * 邏輯：
 * - 依 `worldState`（theme/weather/prop/activeRoles/activeCount/unlockedDinos）比對未解鎖恐龍的 `recipe`。
 * - 命中時鎖定**最稀有**的匹配恐龍為引誘目標。
 * - 累積秒數達 `recipe.lureSeconds`（或由流星抓拍加速）即解鎖。
 */

import { DINOS, getDinoById } from "../data/dinos.js";
import { RARITY_WEIGHT } from "../data/config.js";

/** 撒星粉加速所需星塵。 */
export const BOOST_COST = 60;

/** 撒星粉的加速秒數。 */
export const BOOST_SECONDS = 30;

/**
 * 判斷食譜是否被滿足。
 *
 * @param {any} recipe
 * @param {any} worldState
 * @returns {boolean}
 */
export function matchesRecipe(recipe, worldState) {
    if (!recipe || !worldState) return false;
    if (recipe.theme && recipe.theme !== worldState.theme) return false;
    if (recipe.weather && recipe.weather !== worldState.weather) return false;
    if (recipe.prop && recipe.prop !== worldState.prop) return false;

    const activeRoles = Array.isArray(worldState.activeRoles) ? worldState.activeRoles : [];
    const required = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
    for (const role of required) {
        if (!activeRoles.includes(role)) return false;
    }
    const activeCount = Number(worldState.activeCount) || 0;
    if (activeCount < (recipe.minSlots || 0)) return false;
    return true;
}

/**
 * 建立引誘引擎。
 *
 * @param {{ onHatch?: (dino: any) => void, onProgress?: (info: { dinoId: string, progress: number, seconds: number }) => void, getUnlockedIds?: () => string[] }} [options]
 * @returns {any}
 */
export function createRecipeLure(options) {
    let destroyed = false;
    /** @type {string|null} */
    let targetId = null;
    let progress = 0;
    /** 連戳破殼次數（0–3）。 */
    let crackTaps = 0;

    /**
     * 取得已解鎖 id 集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const ids = typeof options?.getUnlockedIds === "function" ? options.getUnlockedIds() : [];
        return new Set(Array.isArray(ids) ? ids : []);
    }

    /**
     * 取得所有符合條件的未解鎖恐龍（依稀有度由高至低排序）。
     * @param {any} worldState
     * @returns {any[]}
     */
    function getUnlockableMatches(worldState) {
        const unlocked = unlockedSet();
        const matches = DINOS.filter((d) => {
            if (unlocked.has(d.id)) return false;
            if (!d.recipe) return false;
            return matchesRecipe(d.recipe, worldState);
        });
        matches.sort((a, b) => {
            const ra = RARITY_WEIGHT[a.rarity] || 0;
            const rb = RARITY_WEIGHT[b.rarity] || 0;
            if (ra !== rb) return rb - ra;
            return b.recipe.lureSeconds - a.recipe.lureSeconds;
        });
        return matches;
    }

    /**
     * 解鎖目標恐龍。
     * @param {string} id
     * @returns {void}
     */
    function hatch(id) {
        const dino = getDinoById(id);
        if (!dino) return;
        targetId = null;
        progress = 0;
        crackTaps = 0;
        if (typeof options?.onHatch === "function") {
            try {
                options.onHatch(dino);
            } catch {
                // 忽略
            }
        }
    }

    return {
        /**
         * 每幀推進引誘進度。
         * @param {number} deltaSeconds
         * @param {any} worldState
         * @returns {void}
         */
        tick: (deltaSeconds, worldState) => {
            if (destroyed) return;
            const dt = Number(deltaSeconds);
            const delta = Number.isFinite(dt) && dt > 0 ? dt : 0;

            const matches = getUnlockableMatches(worldState);
            if (matches.length === 0) {
                if (targetId) {
                    targetId = null;
                    progress = 0;
                }
                return;
            }

            // 維持既有目標（若仍符合），否則切換為最稀有的匹配
            const currentStillValid = targetId && matches.some((m) => m.id === targetId);
            if (!currentStillValid) {
                targetId = matches[0].id;
                progress = 0;
                crackTaps = 0;
            }

            const dino = getDinoById(targetId);
            if (!dino || !dino.recipe) return;
            progress += delta;
            const required = dino.recipe.lureSeconds || 60;

            if (typeof options?.onProgress === "function") {
                try {
                    options.onProgress({ dinoId: dino.id, progress: Math.min(1, progress / required), seconds: progress });
                } catch {
                    // 忽略
                }
            }

            if (progress >= required) {
                hatch(dino.id);
            }
        },
        /**
         * 加速孵化進度（由流星抓拍或撒星粉呼叫）。
         * @param {number} seconds
         * @returns {number} 加速後的累計秒數
         */
        boostProgress: (seconds) => {
            const n = Number(seconds);
            if (!Number.isFinite(n) || n <= 0) return progress;
            progress += n;
            const dino = targetId ? getDinoById(targetId) : null;
            if (dino && dino.recipe && progress >= dino.recipe.lureSeconds) {
                hatch(dino.id);
            }
            return progress;
        },
        /**
         * 取得目前引誘目標。
         * @returns {{ dinoId: string, progress: number, required: number, seconds: number, crackStage: number, readyToHatch: boolean }|null}
         */
        getActiveTarget: () => {
            if (!targetId) return null;
            const dino = getDinoById(targetId);
            if (!dino || !dino.recipe) return null;
            const required = dino.recipe.lureSeconds || 60;
            return {
                dinoId: dino.id,
                progress: Math.min(1, progress / required),
                required,
                seconds: progress,
                crackStage: crackTaps,
                readyToHatch: true
            };
        },
        /**
         * 戳一下「已全條件達成」的蛋：累積 1 → 2 → 3，第 3 戳直接孵化。
         * @returns {{ stage: number, hatched: boolean }}
         */
        tapReadyEgg: () => {
            if (destroyed || !targetId) return { stage: 0, hatched: false };
            const dino = getDinoById(targetId);
            if (!dino || !dino.recipe) return { stage: 0, hatched: false };
            crackTaps = Math.min(3, crackTaps + 1);
            if (crackTaps >= 3) {
                const id = targetId;
                hatch(id);
                return { stage: 3, hatched: true };
            }
            return { stage: crackTaps, hatched: false };
        },
        /**
         * 無完全命中目標時，推薦最接近當前世界狀態的未解鎖恐龍（供學齡前看圖孵蛋泡泡顯示）。
         * @param {any} worldState
         * @returns {{ dinoId: string, progress: number, required: number, seconds: number }|null}
         */
        getSuggestedTarget: (worldState) => {
            const unlocked = unlockedSet();
            const state = worldState || {};
            const activeRoles = Array.isArray(state.activeRoles) ? state.activeRoles : [];
            let best = null;
            let bestScore = -1;
            for (const d of DINOS) {
                if (unlocked.has(d.id) || !d.recipe) continue;
                const r = d.recipe;
                let score = 0;
                if (r.theme && r.theme === state.theme) score += 3;
                if (r.weather && r.weather === state.weather) score += 2;
                if (r.prop && r.prop === state.prop) score += 2;
                const roles = Array.isArray(r.requiredRoles) ? r.requiredRoles : [];
                for (const role of roles) {
                    if (activeRoles.includes(role)) score += 1;
                }
                if (score > bestScore || (score === bestScore && best && (r.lureSeconds || 60) < (best.recipe.lureSeconds || 60))) {
                    bestScore = score;
                    best = d;
                }
            }
            if (!best) return null;
            return { dinoId: best.id, progress: 0, required: best.recipe.lureSeconds || 60, seconds: 0 };
        },
        /**
         * 取得所有符合條件的未解鎖恐龍。
         * @param {any} worldState
         * @returns {any[]}
         */
        getUnlockableMatches,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            targetId = null;
            progress = 0;
        }
    };
}
