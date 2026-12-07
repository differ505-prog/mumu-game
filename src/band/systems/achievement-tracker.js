/**
 * 木木的桌角恐龍合奏團 — 成就追蹤器。
 *
 * 匯出契約：`createAchievementTracker(saveManager, steamBridge, onUnlock)`。
 *
 * 職責：
 * - 聚合遊戲統計快照（stats）。
 * - 逐項比對 30 項成就條件，達成即寫入存檔、同步 Steam、觸發通知回呼。
 * - 全部操作皆包在 try/catch 中，任何失敗都不影響遊戲主流程。
 */

import { ACHIEVEMENTS } from "../data/achievements.js";
import { DINOS } from "../data/dinos.js";

/**
 * 建立成就追蹤器。
 *
 * @param {any} saveManager 具備 `state` 與 `persist()` 的存檔管理物件。
 * @param {any} steamBridge 具備 `unlockAchievement(id)` 的 Steam 橋接層（可為 null）。
 * @param {(achievement: any) => void} [onUnlock] 達成回呼（通知卡）。
 * @returns {any}
 */
export function createAchievementTracker(saveManager, steamBridge, onUnlock) {
    /** 統計快照（累積值）。 */
    const stats = {
        notesPlayed: 0,
        maxBandSize: 0,
        soloCount: 0,
        stardust: 0,
        pomodorosDone: 0,
        focusMinutes: 0,
        bestCombo: 0,
        perfectHits: 0,
        themesUsed: 0,
        weathersUsed: 0,
        propsUsed: 0,
        unlockedCount: 0,
        shareCount: 0,
        importCount: 0,
        rareHatches: 0,
        legendaryHatches: 0,
        eggBuilderCount: 0,
        bpmChangeCount: 0,
        nightMinutes: 0,
        shuffleCount: 0,
        campfireMinutes: 0,
        auroraMinutes: 0,
        eggMinutes: 0,
        encoreCount: 0
    };

    /** 已用過的生態／天氣／道具（用於里程碑計數）。 */
    const seenThemes = new Set();
    const seenWeathers = new Set();
    const seenProps = new Set();

    let destroyed = false;

    /**
     * 取得目前已解鎖成就 id 集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const list = saveManager && saveManager.state && Array.isArray(saveManager.state.achievements)
            ? saveManager.state.achievements
            : [];
        return new Set(list);
    }

    /**
     * 寫入存檔並持久化。
     * @param {string} id
     * @returns {void}
     */
    function persistAchievement(id) {
        try {
            if (!saveManager || !saveManager.state) return;
            if (!Array.isArray(saveManager.state.achievements)) saveManager.state.achievements = [];
            if (!saveManager.state.achievements.includes(id)) saveManager.state.achievements.push(id);
            if (typeof saveManager.persist === "function") saveManager.persist();
        } catch {
            // 存檔失敗不影響成就流程
        }
    }

    /**
     * 通知 Steam 解鎖成就（靜默降級）。
     * @param {string} id
     * @returns {void}
     */
    function notifySteam(id) {
        try {
            if (steamBridge && typeof steamBridge.unlockAchievement === "function") {
                steamBridge.unlockAchievement(id);
            }
        } catch {
            // Steam 不可用時靜默忽略
        }
    }

    /**
     * 建立統計快照（含衍生欄位）。
     * @returns {any}
     */
    function snapshot() {
        const state = (saveManager && saveManager.state) || {};
        const unlocked = Array.isArray(state.unlockedDinos) ? state.unlockedDinos : [];
        const unlockedCount = new Set(unlocked).size;
        return {
            ...stats,
            stardust: Math.max(Number(state.stardust) || 0, stats.stardust),
            pomodorosDone: Math.max(Number(state.pomodorosDone) || 0, stats.pomodorosDone),
            focusMinutes: Math.max(Number(state.focusMinutes) || 0, stats.focusMinutes),
            unlockedCount
        };
    }

    /**
     * 檢查並解鎖所有已達成的成就。
     * @returns {any[]} 本次新解鎖的成就
     */
    function evaluate() {
        if (destroyed) return [];
        const already = unlockedSet();
        const current = snapshot();
        const newlyUnlocked = [];

        for (const achievement of ACHIEVEMENTS) {
            if (already.has(achievement.id)) continue;
            let ok = false;
            try {
                ok = achievement.check(current) === true;
            } catch {
                ok = false;
            }
            if (!ok) continue;
            persistAchievement(achievement.id);
            notifySteam(achievement.id);
            newlyUnlocked.push(achievement);
        }

        if (newlyUnlocked.length > 0 && typeof onUnlock === "function") {
            for (const achievement of newlyUnlocked) {
                try {
                    onUnlock(achievement);
                } catch {
                    // 通知失敗不影響流程
                }
            }
        }
        return newlyUnlocked;
    }

    /**
     * 累加某個統計欄位並立即重新評估。
     * @param {string} key
     * @param {number} [amount]
     * @returns {any[]} 本次新解鎖的成就
     */
    function add(key, amount) {
        if (destroyed) return [];
        const delta = Number(amount);
        if (!Number.isFinite(delta) || delta <= 0) return [];
        if (key === "bestCombo") {
            stats.bestCombo = Math.max(stats.bestCombo, delta);
        } else if (key === "maxBandSize") {
            stats.maxBandSize = Math.max(stats.maxBandSize, delta);
        } else if (key === "stardust" || key === "pomodorosDone" || key === "focusMinutes") {
            stats[key] = Math.max(stats[key], delta);
        } else {
            stats[key] = (stats[key] || 0) + delta;
        }
        return evaluate();
    }

    /**
     * 設定（而非累加）某個統計欄位。
     * @param {string} key
     * @param {number} value
     * @returns {any[]}
     */
    function set(key, value) {
        if (destroyed) return [];
        const n = Number(value);
        if (!Number.isFinite(n)) return [];
        stats[key] = n;
        return evaluate();
    }

    /**
     * 記錄一次使用的生態（累積里程碑）。
     * @param {string} themeId
     * @returns {any[]}
     */
    function recordTheme(themeId) {
        if (typeof themeId !== "string" || seenThemes.has(themeId)) return [];
        seenThemes.add(themeId);
        stats.themesUsed = seenThemes.size;
        return evaluate();
    }

    /**
     * 記錄一次使用的天氣。
     * @param {string} weatherId
     * @returns {any[]}
     */
    function recordWeather(weatherId) {
        if (typeof weatherId !== "string" || seenWeathers.has(weatherId)) return [];
        seenWeathers.add(weatherId);
        stats.weathersUsed = seenWeathers.size;
        return evaluate();
    }

    /**
     * 記錄一次使用的道具。
     * @param {string} propId
     * @returns {any[]}
     */
    function recordProp(propId) {
        if (typeof propId !== "string" || seenProps.has(propId)) return [];
        seenProps.add(propId);
        stats.propsUsed = seenProps.size;
        return evaluate();
    }

    /**
     * 記錄一次恐龍孵化（依稀有度累計）。
     * @param {string} dinoId
     * @returns {any[]}
     */
    function recordHatch(dinoId) {
        const dino = DINOS.find((d) => d.id === dinoId);
        if (!dino) return [];
        if (dino.rarity === "legendary") stats.legendaryHatches += 1;
        else if (dino.rarity === "rare") stats.rareHatches += 1;
        return evaluate();
    }

    return {
        /**
         * 目前的統計快照（唯讀拷貝）。
         * @returns {any}
         */
        getStats: () => ({ ...snapshot() }),
        /**
         * 已解鎖的成就 id 清單。
         * @returns {string[]}
         */
        getUnlockedIds: () => Array.from(unlockedSet()),
        /**
         * 重新評估所有成就條件。
         * @returns {any[]}
         */
        evaluate,
        /**
         * 累加統計。
         * @param {string} key
         * @param {number} [amount]
         * @returns {any[]}
         */
        add,
        /**
         * 設定統計。
         * @param {string} key
         * @param {number} value
         * @returns {any[]}
         */
        set,
        /**
         * 記錄生態使用。
         * @param {string} themeId
         * @returns {any[]}
         */
        recordTheme,
        /**
         * 記錄天氣使用。
         * @param {string} weatherId
         * @returns {any[]}
         */
        recordWeather,
        /**
         * 記錄道具使用。
         * @param {string} propId
         * @returns {any[]}
         */
        recordProp,
        /**
         * 記錄孵化。
         * @param {string} dinoId
         * @returns {any[]}
         */
        recordHatch,
        /**
         * 銷毀追蹤器。
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            seenThemes.clear();
            seenWeathers.clear();
            seenProps.clear();
        }
    };
}
