/**
 * `AchievementToast` —— 螢幕頂部暖金成就通知卡。
 *
 * 匯出：`createAchievementToast(rootEl, ctx)` → `{ show(achievement), render(), destroy() }`
 *
 * 多筆通知會自動排隊，不重疊；每張卡停留 3.2 秒後滑出。
 */

import { t } from "../i18n/i18n.js";

/** 單張通知停留毫秒數。 */
const VISIBLE_MS = 3200;

/** 淡出動畫毫秒數。 */
const FADE_MS = 320;

/**
 * 建立成就通知元件。
 *
 * @param {HTMLElement} rootEl
 * @param {any} _ctx
 * @returns {any}
 */
export function createAchievementToast(rootEl, _ctx) {
    let destroyed = false;

    /** @type {HTMLElement} */
    let stack;
    /** @type {any[]} */
    const queue = [];
    let showing = false;

    /**
     * 建立 DOM。
     * @returns {void}
     */
    function build() {
        stack = document.createElement("div");
        stack.className = "band-toast-stack";
        stack.setAttribute("role", "status");
        stack.setAttribute("aria-live", "polite");
        rootEl.append(stack);
    }

    /**
     * 顯示下一張排隊中的通知。
     * @returns {void}
     */
    function pump() {
        if (destroyed || showing || queue.length === 0) return;
        showing = true;
        const achievement = queue.shift();
        showCard(achievement);
    }

    /**
     * 渲染單張通知卡。
     * @param {any} achievement
     * @returns {void}
     */
    function showCard(achievement) {
        if (!achievement) {
            showing = false;
            pump();
            return;
        }
        const card = document.createElement("div");
        card.className = "band-toast";

        const title = document.createElement("p");
        title.className = "band-toast__title";
        title.textContent = t("toast.achievementUnlocked") + "・" + t(achievement.titleKey);

        const desc = document.createElement("p");
        desc.className = "band-toast__desc";
        desc.textContent = t(achievement.descKey);

        card.append(title, desc);
        stack.append(card);

        setTimeout(() => {
            card.style.transition = "opacity " + FADE_MS + "ms ease, transform " + FADE_MS + "ms ease";
            card.style.opacity = "0";
            card.style.transform = "translateY(-14px)";
            setTimeout(() => {
                if (card.parentNode) card.parentNode.removeChild(card);
                showing = false;
                pump();
            }, FADE_MS);
        }, VISIBLE_MS);
    }

    build();

    return {
        /**
         * 顯示一則成就通知。
         * @param {any} achievement
         * @returns {void}
         */
        show: (achievement) => {
            if (destroyed || !achievement) return;
            queue.push(achievement);
            pump();
        },
        render: () => {
            /* 通知卡為一次性渲染，無需重繪 */
        },
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            queue.length = 0;
            if (stack && stack.parentNode) stack.parentNode.removeChild(stack);
        }
    };
}
