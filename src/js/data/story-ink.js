/**
 * 章節互動敘事封裝（inkjs）。
 *
 * 職責：
 * - 完全隔離 inkjs 的細節（Story 實例、變數設定、JSON 載入）
 * - 提供 `startChapterBeat()` / `nextBeat()` / `choose(idx)` 三個穩定 API
 * - JSON 讀取失敗或 inkjs 不可用時，提供**靜態 fallback**（不讓過場卡死）
 *
 * 使用方式：
 * ```js
 * const story = await createStoryInk();
 * story.startChapterBeat(1, 12);
 * story.choose(0);
 * ```
 */

import { Story } from "../../vendor/ink.mjs";

/**
 * 互動節點。
 * @typedef {object} InkBeat
 * @property {string} text 目前顯示的敘事文字
 * @property {Array<{ text: string, index: number }>} choices 可選項（空陣列表示結束）
 * @property {boolean} done 是否已結束
 */

/**
 * 靜態 fallback（inkjs 不可用或資料載入失敗時使用）。
 *
 * 每章提供一組固定二選一與回應，語意與正式版本一致，
 * 確保在離線舊快取或載入失敗時過場仍可完整走完。
 * @type {Record<number, { intro: string, options: Array<{ label: string, reply: string }> }>}
 */
const FALLBACK_BEATS = {
    1: {
        intro: "木木在雪地裡遇到一隻小恐龍。",
        options: [
            { label: "摸摸三角龍的角", reply: "三角龍開心地蹭了蹭你的手。" },
            { label: "聽暴龍吼一聲", reply: "暴龍低下頭，發出溫柔的低吼。" }
        ]
    },
    2: {
        intro: "恐龍谷的風很輕，樹林在唱歌。",
        options: [
            { label: "跟著腕龍走", reply: "腕龍帶著你走過長長的脖子。" },
            { label: "和迅猛龍比賽跑", reply: "迅猛龍跑得又快又穩。" }
        ]
    },
    3: {
        intro: "森林深處有恐龍的語言，你聽得懂了。",
        options: [
            { label: "學恐龍打招呼", reply: "恐龍也對你說了聲你好。" },
            { label: "數一數腳印", reply: "地上有一串有趣的大腳印。" }
        ]
    },
    4: {
        intro: "冰原很安靜，星星落在冰晶上。",
        options: [
            { label: "和冰龍一起滑冰", reply: "冰龍轉了三個圈。" },
            { label: "捧起一片雪花", reply: "雪花在你手心不會融化。" }
        ]
    },
    5: {
        intro: "冰河紀的聖誕，恐龍們一起裝飾大雪人。",
        options: [
            { label: "幫雪人戴上帽子", reply: "雪人笑得很開心。" },
            { label: "和恐龍一起唱歌", reply: "大家唱起溫暖的歌。" }
        ]
    },
    6: {
        intro: "北方的一夜，極光在天空跳舞。",
        options: [
            { label: "數一數極光", reply: "極光像一條會發光的大河。" },
            { label: "靠在恐龍身邊", reply: "恐龍的體溫很暖。" }
        ]
    }
};

/**
 * 章節資料（由 content/story-interactive.json 注入）。
 * @type {Map<number, any>}
 */
const chapterInk = new Map();

/**
 * 注入章節互動資料。
 * @param {any} data `content/story-interactive.json` 的內容
 * @returns {void}
 */
export function setStoryInkData(data) {
    chapterInk.clear();
    const list = Array.isArray(data?.chapters) ? data.chapters : [];
    for (const entry of list) {
        const idx = Number(entry?.chapter);
        if (!Number.isFinite(idx) || !entry?.ink) continue;
        chapterInk.set(idx, entry.ink);
    }
}

/**
 * 章節互動敘事控制器。
 */
export class StoryInk {
    /**
     * @param {number} chapter 目前章節（1 起算）
     * @param {number} unlockedCount 已解鎖恐龍數
     */
    constructor(chapter, unlockedCount) {
        this.chapter = chapter;
        this.unlockedCount = unlockedCount;
        /** @type {any} */
        this.story = null;
        /** @type {boolean} */
        this.usedFallback = false;
        /** @type {number} */
        this.fallbackChoice = -1;
        this.start();
    }

    /**
     * 啟動章節敘事（優先 inkjs，失敗則靜默 fallback）。
     * @returns {void}
     */
    start() {
        // 章節編號容錯：資料集為 1..6，而呼叫端可能傳入 0..5
        const ink = chapterInk.get(this.chapter) ?? chapterInk.get(this.chapter + 1);
        if (ink) {
            try {
                this.story = new Story(ink);
                this.story.variablesState["unlocked_count"] = this.unlockedCount;
                // inkjs 必須先 ContinueMaximally() 才會產出 currentChoices
                this.story.ContinueMaximally();
                return;
            } catch {
                // inkjs 解析失敗 → 靜默降級
                this.story = null;
            }
        }
        this.usedFallback = true;
    }

    /**
     * 取得目前節點。
     * @returns {InkBeat}
     */
    current() {
        if (this.story) {
            try {
                const choices = this.story.currentChoices.map((/** @type {any} */ c, /** @type {number} */ index) => ({
                    text: String(c.text ?? ""),
                    index
                }));
                return {
                    text: String(this.story.currentText ?? ""),
                    choices,
                    done: this.story.state.hasError === false && choices.length === 0
                };
            } catch {
                // 讀取失敗 → 退回 fallback
                this.usedFallback = true;
            }
        }
        return this.fallbackCurrent();
    }

    /**
     * 靜態 fallback 的目前節點。
     * @returns {InkBeat}
     */
    fallbackCurrent() {
        const fb = FALLBACK_BEATS[this.chapter] || FALLBACK_BEATS[1];
        if (this.fallbackChoice >= 0) {
            const picked = fb.options[this.fallbackChoice];
            return { text: picked?.reply || fb.intro, choices: [], done: true };
        }
        return {
            text: fb.intro,
            choices: fb.options.map((o, index) => ({ text: o.label, index })),
            done: false
        };
    }

    /**
     * 選擇一個選項。
     * @param {number} idx 選項索引
     * @returns {InkBeat} 選擇後的節點
     */
    choose(idx) {
        if (this.story) {
            try {
                // inkjs 選項 API 為 PascalCase：ChooseChoiceIndex
                this.story.ChooseChoiceIndex(idx);
                // 選完後必須再推進一次才會拿到回應文字
                this.story.ContinueMaximally();
                return this.current();
            } catch {
                // 選擇失敗 → 退回 fallback
                this.usedFallback = true;
            }
        }
        this.fallbackChoice = Math.max(0, Math.min(1, idx));
        return this.fallbackCurrent();
    }

    /**
     * 推進到下一句（若無選項則結束）。
     * @returns {InkBeat}
     */
    next() {
        if (this.story) {
            try {
                if (this.story.canContinue) this.story.Continue();
                return this.current();
            } catch {
                this.usedFallback = true;
            }
        }
        this.fallbackChoice = 0;
        return this.fallbackCurrent();
    }

    /**
     * 是否已結束。
     * @returns {boolean}
     */
    isDone() {
        return this.current().done;
    }
}

/**
 * 建立章節互動敘事控制器。
 *
 * @param {number} chapter 章節（1 起算）
 * @param {number} unlockedCount 已解鎖恐龍數
 * @returns {StoryInk}
 */
export function createStoryInk(chapter, unlockedCount) {
    return new StoryInk(chapter, Number(unlockedCount) || 0);
}

/**
 * 載入章節互動資料（fetch content/story-interactive.json）。
 * @param {string} [url]
 * @returns {Promise<boolean>} 是否載入成功
 */
export async function loadStoryInkData(url = "./content/story-interactive.json") {
    try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) return false;
        setStoryInkData(await res.json());
        return true;
    } catch {
        // 載入失敗 → 保留靜態 fallback
        return false;
    }
}
